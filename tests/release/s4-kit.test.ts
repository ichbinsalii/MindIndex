/// <reference types="node" />
/**
 * S4 device-validation kit (docs/release/DEVICE_VALIDATION_MATRIX.md). Synthetic backup files to
 * restore on a physical device, so the disclosure, its computation cost and native database
 * behaviour can be checked reproducibly. Synthetic data only; no personal or research data.
 *
 * The committed small files must equal what this test generates. `WRITE_S4_KIT=1 npx jest
 * tests/release/s4-kit.test.ts` writes them, and also the large file (about 6 MB, 360 days), which
 * is git-ignored: generate it locally before a device run.
 */
import fs from 'node:fs';
import path from 'node:path';

import { measureConsistencyImpact } from '@/features/analytics/consistencyImpact';
import { parseExport } from '@/features/backup/parseExport';
import { RATING_SCALES } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

import { FIXTURE_DAYS, FIXTURE_TODAY, personalLogs, personalSessions, type FixtureSession } from '../helpers/personalFixture';

const DIR = path.join(__dirname, '..', '..', 'docs', 'release', 's4-kit');
const EXPORTED_AT = '2026-12-14T21:00:00.000Z';
/** A scoring version this app cannot check: restored, labelled not_verifiable / version, excluded. */
const UNCHECKABLE = 'score-0.0.0-s4-kit';

const shiftIso = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString();

/** The 40-day fixture moved `days` back, with distinct ids. */
function block(days: number, tag: string) {
  const sessions = personalSessions().map((s): FixtureSession => ({
    ...s,
    id: `${s.id}-${tag}`,
    batteryId: s.batteryId ? `${s.batteryId}-${tag}` : null,
    localDate: addDays(s.localDate, -days) as string,
    startedAtUtc: shiftIso(s.startedAtUtc, -days),
    endedAtUtc: s.endedAtUtc ? shiftIso(s.endedAtUtc, -days) : null,
  }));
  const logs = personalLogs().map((l) => ({ ...l, localDate: addDays(l.localDate, -days) as string, updatedAtUtc: shiftIso(l.updatedAtUtc, -days) }));
  return { sessions, logs };
}

/** Marks the first `n` daily reaction-time sessions as uncheckable, so the reference is recalculated. */
function withUncheckable(sessions: FixtureSession[], n: number): FixtureSession[] {
  let left = n;
  return sessions.map((s) => {
    if (left > 0 && s.mode === 'daily' && s.assessmentId === 'reaction_time' && s.status === 'completed') {
      left -= 1;
      return { ...s, scoringVersion: UNCHECKABLE };
    }
    return s;
  });
}

function backup(blocks: number, uncheckable: number) {
  const parts = Array.from({ length: blocks }, (_, b) => block(b * FIXTURE_DAYS, `b${b}`)).reverse();
  const sessions = withUncheckable(parts.flatMap((p) => p.sessions), uncheckable);
  const lifestyleLogs = parts.flatMap((p) => p.logs);
  return {
    format: 'mindindex-export',
    formatVersion: 2,
    ratingScales: RATING_SCALES,
    exportedAtUtc: EXPORTED_AT,
    note: 'MindIndex S4 device-validation kit. Synthetic data only.',
    sessions: sessions.map(({ provenance: _p, consistency: _c, consistencyReason: _r, ...rest }) => rest),
    lifestyleLogs,
  };
}

/** The clean kit with one trial outcome this version cannot read: must be refused, nothing changed. */
function unsupportedOutcome() {
  const kit = backup(1, 0);
  const first = kit.sessions.find((s) => s.trials.length > 0)!;
  first.trials[0] = { ...first.trials[0]!, outcome: 'partial' as never };
  return kit;
}

const KITS = {
  'disclosure-small.json': backup(1, 4),
  'no-exclusion.json': backup(1, 0),
  'unsupported-outcome.json': unsupportedOutcome(),
} as const;
const LARGE = 'disclosure-large.json';

const text = (v: unknown) => `${JSON.stringify(v)}\n`;

describe('S4 device-validation kit', () => {
  if (process.env.WRITE_S4_KIT === '1') {
    fs.mkdirSync(DIR, { recursive: true });
    for (const [name, kit] of Object.entries(KITS)) fs.writeFileSync(path.join(DIR, name), text(kit));
    fs.writeFileSync(path.join(DIR, LARGE), text(backup(9, 4)));
  }

  it.each(Object.keys(KITS))('%s is committed and up to date', (name) => {
    expect(fs.readFileSync(path.join(DIR, name), 'utf8')).toBe(text(KITS[name as keyof typeof KITS]));
  });

  it.each([
    ['disclosure-small.json', 4],
    ['no-exclusion.json', 0],
    [LARGE, 4],
  ] as const)('%s restores, with %i records excluded as uncheckable versions', (name, excluded) => {
    const r = parseExport(name === LARGE ? text(backup(9, 4)) : fs.readFileSync(path.join(DIR, name), 'utf8'));
    if (!r.ok) throw new Error(`${r.error}: ${r.detail}`);
    const notVerifiable = r.data.sessions.filter((s) => s.consistency !== 'consistent');
    expect(notVerifiable).toHaveLength(excluded);
    expect(notVerifiable.every((s) => s.consistencyReason === 'version')).toBe(true);
  });

  it('the small kit produces a disclosure with a recalculated reference; the clean kit none', () => {
    const measure = (name: string) => {
      const r = parseExport(fs.readFileSync(path.join(DIR, name), 'utf8'));
      if (!r.ok) throw new Error(r.error);
      return measureConsistencyImpact({ sessions: r.data.sessions, logs: r.data.lifestyleLogs, recalibrations: [], eventDate: FIXTURE_TODAY });
    };
    const small = measure('disclosure-small.json');
    expect(small).toMatchObject({ status: 'determined', event: { excluded: 4, version: 4 }, referenceChanged: ['reaction_time'] });
    expect(measure('no-exclusion.json')).toMatchObject({ status: 'determined', event: { excluded: 0 }, referenceChanged: [] });
  });

  it('unsupported-outcome.json is refused as unsupported_records', () => {
    expect(parseExport(fs.readFileSync(path.join(DIR, 'unsupported-outcome.json'), 'utf8'))).toMatchObject({ ok: false, error: 'unsupported_records' });
  });

  it('the large kit stays well inside the import limit', () => {
    expect(Buffer.byteLength(text(backup(9, 4)))).toBeLessThan(25 * 1024 * 1024);
  });
});
