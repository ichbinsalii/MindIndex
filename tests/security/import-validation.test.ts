/// <reference types="node" />
/**
 * Negative security tests for the backup import path (docs/SECURITY_AUDIT.md, F-05, F-06).
 * An export file is untrusted input: the user can be handed a crafted "backup".
 * Synthetic data only. `it.failing` marks a confirmed gap: it passes while the gap exists and
 * starts failing once production code is fixed, so the marker must then be removed.
 */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { MAX_IMPORT_BYTES, parseExport } from '@/features/backup/parseExport';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import { getDb } from '@/services/database/db';
import { migrate } from '@/services/database/migrations';
import { questionRepo, sessionsRepo } from '@/services/database/repositories';
import { restoreFromExport } from '@/services/database/restore';

import { consistent } from '../helpers/consistentSessions';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

const today = '2026-12-14';
const demo = generateDemo(today, 10);
const trial = {
  index: 0, practice: false, stimulus: 'go', expectsResponse: true, response: 'tap',
  onsetMs: 1000, responseMs: 1300, rtMs: 300, outcome: 'hit', flags: [],
};
// A session whose stored outcome follows from its trials, so only the patched field can reject it (P0-4).
const baseSession = () => JSON.parse(JSON.stringify(consistent({ ...demo.sessions[0]!, id: 'sec-1', isDemo: false })));
const file = (extra: Record<string, unknown>) =>
  JSON.stringify({ format: 'mindindex-export', formatVersion: 1, sessions: [baseSession()], ...extra });
const withSession = (patch: Record<string, unknown>) =>
  JSON.stringify({ format: 'mindindex-export', formatVersion: 1, sessions: [{ ...baseSession(), ...patch }] });
const verdict = (text: string) => {
  const r = parseExport(text);
  return r.ok ? 'ok' : r.error;
};

let sql: DatabaseSync;
beforeEach(async () => {
  sql = new DatabaseSync(':memory:');
  const db = {
    execAsync: async (s: string) => sql.exec(s),
    getFirstAsync: async (s: string, ...p: SQLInputValue[]) => sql.prepare(s).get(...p) ?? null,
    getAllAsync: async (s: string, ...p: SQLInputValue[]) => sql.prepare(s).all(...p),
    runAsync: async (s: string, ...p: SQLInputValue[]) => sql.prepare(s).run(...p),
    withTransactionAsync: async (fn: () => Promise<void>) => {
      sql.exec('BEGIN');
      try {
        await fn();
        sql.exec('COMMIT');
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      }
    },
    prepareAsync: async (s: string) => {
      const stmt = sql.prepare(s);
      return { executeAsync: async (...p: SQLInputValue[]) => stmt.run(...p), finalizeAsync: async () => {} };
    },
  } as unknown as SQLiteDatabase;
  jest.mocked(getDb).mockResolvedValue(db);
  sql.exec('PRAGMA foreign_keys = ON');
  await migrate(db);
});
afterEach(() => sql.close());

describe('import rejects malformed or hostile files before any write', () => {
  it('accepts the synthetic baseline file (control)', () => {
    expect(verdict(file({}))).toBe('ok');
  });

  it.each([
    ['empty string', ''],
    ['JSON null', 'null'],
    ['JSON array', '[]'],
    ['number', '42'],
    ['truncated JSON', file({}).slice(0, -5)],
  ])('rejects %s', (_label, text) => {
    expect(verdict(text)).not.toBe('ok');
  });

  it('rejects an oversized file without parsing it', () => {
    const spy = jest.spyOn(JSON, 'parse');
    expect(verdict(' '.repeat(MAX_IMPORT_BYTES + 1))).toBe('too_large');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it.each([
    ['formatVersion as string', { formatVersion: '1' }],
    ['formatVersion NaN-like', { formatVersion: null }],
    ['formatVersion huge', { formatVersion: Number.MAX_SAFE_INTEGER + 2 }],
    ['negative formatVersion', { formatVersion: -1 }],
  ])('rejects %s', (_label, patch) => {
    expect(verdict(file(patch))).not.toBe('ok');
  });

  it('rejects too many records in one list', () => {
    const many = Array.from({ length: 50_001 }, () => null);
    expect(verdict(file({ lifestyleLogs: many }))).toBe('invalid_records');
  });

  it.each([
    ['demo flag', { isDemo: true }],
    ['raw demo column', { is_demo: 1 }],
  ])('rejects demo records smuggled in as personal data (%s)', (_label, patch) => {
    expect(verdict(withSession(patch))).toBe('demo_records');
  });

  // D-060 R1.5: a string outside a closed set is still rejected before any write, but as
  // `unsupported_records` (this version cannot read it), not as `invalid_records` (wrong shape).
  it.each([
    ['unknown task id', { assessmentId: 'shell_exec' }],
    ['unknown status', { status: 'admin' }],
    ['unknown quality', { quality: 'perfect' }],
  ])('rejects a session with %s as unsupported', (_label, patch) => {
    expect(verdict(withSession(patch))).toBe('unsupported_records');
  });

  it.each([
    ['non-finite metric', { metrics: { median_rt_ms: 'Infinity' } }],
    ['metric as object', { metrics: { median_rt_ms: { $gt: 0 } } }],
    ['bad local date', { localDate: "2026-12-14'; DROP TABLE assessment_sessions; --" }],
    ['id too long', { id: 'x'.repeat(10_001) }],
    ['device as array', { device: [] }],
    ['negative time limit', { timeLimitMs: -1 }],
    ['duplicate trial index', { trials: [trial, trial] }],
    ['negative trial index', { trials: [{ ...trial, index: -1 }] }],
    ['flags not an array', { trials: [{ ...trial, flags: 'interrupted' }] }],
  ])('rejects a session with %s', (_label, patch) => {
    expect(verdict(withSession(patch))).toBe('invalid_records');
  });

  it('rejects duplicate session ids (would otherwise overwrite rows)', () => {
    const s = baseSession();
    expect(verdict(JSON.stringify({ format: 'mindindex-export', formatVersion: 1, sessions: [s, s] }))).toBe('invalid_records');
  });

  it('does not let __proto__ keys pollute Object.prototype', () => {
    const text = withSession({}).replace('"metrics":{', '"metrics":{"__proto__":{"polluted":1},');
    parseExport(text);
    parseExport('{"__proto__":{"polluted":1},"format":"mindindex-export","formatVersion":1}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('restore keeps hostile strings as data', () => {
  it('stores SQL metacharacters literally and leaves the schema intact', async () => {
    const hostile = "x'); DROP TABLE assessment_sessions; --";
    const r = parseExport(withSession({ id: hostile, variant: hostile, assessmentVersion: hostile }));
    if (!r.ok) throw new Error(r.error);
    await restoreFromExport(r.data);
    const rows = await sessionsRepo.list({ isDemo: false });
    expect(rows.map((s) => s.id)).toEqual([hostile]);
    expect(sql.prepare("SELECT name FROM sqlite_master WHERE name = 'assessment_sessions'").get()).toBeDefined();
  });

  it('rejects crafted timing, outcomes and flags before any write (P0-4 structural check)', () => {
    expect(verdict(withSession({ timing: {} }))).toBe('invalid_records');
    expect(verdict(withSession({ trials: [{ ...trial, outcome: 'not-an-outcome', flags: [1, null, {}] }] }))).toBe('invalid_records');
  });

  it('a crafted but schema-valid file does not crash analytics on read', async () => {
    const r = parseExport(withSession({ device: {}, localHour: 1e9, utcOffsetMin: -1e9 }));
    if (!r.ok) throw new Error(r.error);
    await restoreFromExport(r.data);
    const sessions = await sessionsRepo.list({ isDemo: false });
    expect(() => buildAnalytics(sessions, today)).not.toThrow();
  });
});

describe('confirmed validation gaps (F-05, F-06) — remove `.failing` when fixed', () => {
  // PRIVACY.md: the personal question is "one optional preset id, no free text".
  it.failing('F-05: rejects a free-text research question from an import file', () => {
    expect(verdict(file({ researchQuestion: 'Free text written by someone else' }))).not.toBe('ok');
  });

  it.failing('F-05: rejects an oversized research question (5 MB string)', async () => {
    const r = parseExport(file({ researchQuestion: 'q'.repeat(5 * 1024 * 1024) }));
    if (r.ok) {
      await restoreFromExport(r.data);
      expect((await questionRepo.get())?.length ?? 0).toBeLessThan(100);
    }
  });

  // Fixed by the P0-4 structural check (protocol revision 1 §2.2); classified as
  // `unsupported_records` since D-060 R1.5 (still rejected before any write).
  it('F-06: rejects a trial outcome outside the known set', () => {
    expect(verdict(withSession({ trials: [{ ...trial, outcome: 'not-an-outcome' }] }))).toBe('unsupported_records');
  });

  it('F-06: rejects non-string trial flags', () => {
    expect(verdict(withSession({ trials: [{ ...trial, flags: [1, null, {}] }] }))).toBe('invalid_records');
  });

  it.failing('F-06: rejects an out-of-range local hour', () => {
    expect(verdict(withSession({ localHour: 1e9 }))).toBe('invalid_records');
  });

  it.failing('F-06: rejects timestamps that are not ISO-8601', () => {
    expect(verdict(withSession({ startedAtUtc: 'yesterday-ish' }))).toBe('invalid_records');
  });

  it('F-06: rejects timing objects without the expected shape', () => {
    expect(verdict(withSession({ timing: { quality: 42 } }))).toBe('invalid_records');
  });

  it.failing('F-06: rejects device objects without the expected shape', () => {
    expect(verdict(withSession({ device: { installId: { nested: true } } }))).toBe('invalid_records');
  });
});

/**
 * Downstream consequences of the open F-06 gaps (review round 2, I4). These pin current behaviour,
 * so a future fix shows up as a deliberate test change. Consistency does not cover these fields.
 */
describe('F-06 open gaps: downstream consequences (characterisation, not endorsement)', () => {
  const restoredOne = (patch: Record<string, unknown>) => {
    const r = parseExport(withSession({ mode: 'daily', ...patch }));
    if (!r.ok) throw new Error(r.error);
    return r.data.sessions[0]!;
  };

  it('a non-ISO timestamp passes as consistent, is never scored, and is not listed as excluded', () => {
    const s = restoredOne({ startedAtUtc: 'yesterday-ish' });
    expect(s.consistency).toBe('consistent');
    const a = buildAnalytics([s], s.localDate);
    expect(a.tasks[s.assessmentId].points).toEqual([]);
    expect(a.unverified).toEqual([]);
  });

  it('an out-of-range local hour reaches the time-of-day context only, never a score', () => {
    const good = restoredOne({});
    const odd = restoredOne({ localHour: 1e9 });
    const strip = (a: ReturnType<typeof buildAnalytics>) => a.tasks[good.assessmentId].points;
    expect(strip(buildAnalytics([odd], odd.localDate))).toEqual(strip(buildAnalytics([good], good.localDate)));
  });

  it('a malformed device object changes no score and does not throw', () => {
    const good = restoredOne({});
    const odd = restoredOne({ device: { installId: { nested: true } } });
    const pts = (a: ReturnType<typeof buildAnalytics>) => a.tasks[good.assessmentId].points.map((p) => p.value);
    expect(() => buildAnalytics([odd], odd.localDate)).not.toThrow();
    expect(pts(buildAnalytics([odd], odd.localDate))).toEqual(pts(buildAnalytics([good], good.localDate)));
  });
});
