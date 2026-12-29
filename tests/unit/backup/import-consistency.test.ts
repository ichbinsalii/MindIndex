/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';

import { parseExport, type RestoreData } from '@/features/backup/parseExport';
import { generateDemo } from '@/features/demo/generateDemo';
import { getDb } from '@/services/database/db';
import { migrate } from '@/services/database/migrations';
import {
  baselineEventsRepo,
  consentRepo,
  exportAll,
  lifestyleRepo,
  profileRepo,
  questionRepo,
  runChecksRepo,
  sessionsRepo,
} from '@/services/database/repositories';
import { RestoreRejectedError, restoreFromExport } from '@/services/database/restore';

import { consistent } from '../../helpers/consistentSessions';
import { dumpAllTables, wrapSqlite } from '../../helpers/testDb';
import { storedPlans } from '../../helpers/storedPlans';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

const date = '2026-12-14';
const demo = generateDemo(date, 10);
let sql: DatabaseSync;

beforeEach(async () => {
  sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  const db = wrapSqlite(sql);
  jest.mocked(getDb).mockResolvedValue(db);
  await migrate(db, '2026-12-20T10:00:00.000Z');
});
afterEach(() => sql.close());

const sessions = () => demo.sessions.slice(0, 4).map((s, i) => consistent({ ...s, id: `f-${i}`, isDemo: false }));
const fileWith = (list: unknown[]) => JSON.stringify({ format: 'mindindex-export', formatVersion: 1, sessions: list });
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Existing personal data of every kind, plus a demo row and a consent record. */
async function seedExisting() {
  for (const s of sessions()) await sessionsRepo.save({ ...s, id: `own-${s.id}` });
  await sessionsRepo.save({ ...demo.sessions[0]!, isDemo: true });
  for (const l of demo.logs.slice(0, 4)) await lifestyleRepo.upsert({ ...l, isDemo: false });
  await storedPlans.create({
    id: 'exp-1', kind: 'more_reading', durationDays: 14, referenceStart: '2026-12-01', startDate: '2026-12-08',
    endDate: '2026-12-21', status: 'active', createdAtUtc: '2026-12-01T08:00:00Z', endedAtUtc: null,
    ifThenPlan: 'If I finish dinner, then I read.', setupDone: ['a'], isDemo: false,
  });
  await storedPlans.setDay('exp-1', '2026-12-09', 'partly', '2026-12-09T20:00:00Z');
  await baselineEventsRepo.add({ id: 'recal-1', kind: 'recalibration', atUtc: '2026-12-05T10:00:00Z', note: null });
  await runChecksRepo.save({ batteryId: 'b-1', localDate: date, focus: 'some', setting: 'quiet', createdAtUtc: date, isDemo: false });
  await profileRepo.save({ goals: ['focus'], habits: { sleepHours: 7 }, createdAtUtc: '2026-11-30T09:00:00Z' });
  await questionRepo.set('sleep');
  await consentRepo.record('terms', true, '1', 'consent-1', '2026-11-30T09:00:00Z');
}

describe('import consistency (P0-4 §1, §4)', () => {
  it('accepts a file whose sessions follow from their trials, and labels them restored and consistent', () => {
    const r = parseExport(fileWith(sessions()));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.sessions.map((s) => [s.provenance, s.consistency, s.consistencyReason])).toEqual(Array(4).fill(['restored', 'consistent', null]));
    expect(r.summary.notVerifiable).toBe(0);
  });

  it('rejects a file with one session whose stored metric was altered', () => {
    const list = clone(sessions());
    list[2]!.metrics = Object.fromEntries(Object.entries(list[2]!.metrics).map(([k, v]) => [k, k === 'scored_trial_count' ? v : (v as number) + 0.5]));
    expect(parseExport(fileWith(list))).toMatchObject({ ok: false, error: 'inconsistent_records', detail: expect.stringMatching(/^sessions\[2\]/) });
  });

  it.each([
    ['a status upgraded from invalid to completed', (s: Record<string, unknown>) => ({ ...s, status: 'completed', quality: 'usable', invalidReasons: [] }), 'att-invalid-omissions'],
    ['a quality upgraded from limited to usable', (s: Record<string, unknown>) => ({ ...s, quality: 'usable' }), 'rt-limited-fair-timing'],
  ])('rejects %s', (_, mutate, run) => {
    const base = consistent({ ...demo.sessions.find((x) => x.assessmentId === (run.startsWith('att') ? 'sustained_attention' : 'reaction_time'))!, id: 'x', isDemo: false }, run);
    expect(parseExport(fileWith([mutate(clone(base) as unknown as Record<string, unknown>)]))).toMatchObject({ ok: false, error: 'inconsistent_records' });
  });

  it('rejects structurally invalid sessions rather than keeping them as not verifiable', () => {
    const noTrials = { ...clone(sessions()[0]!), trials: [] };
    const nullMetric = { ...clone(sessions()[1]!), metrics: { ...sessions()[1]!.metrics, dprime: null } };
    const symNoLimit = { ...clone(consistent({ ...demo.sessions.find((x) => x.assessmentId === 'symbol_match')!, id: 'y', isDemo: false })), timeLimitMs: null };
    for (const bad of [noTrials, nullMetric, symNoLimit]) expect(parseExport(fileWith([bad]))).toMatchObject({ ok: false, error: 'invalid_records' });
  });

  it('accepts a structurally valid session of an unknown version as not verifiable, and says so in the summary', async () => {
    const list = clone(sessions());
    list[1]!.scoringVersion = 'score-0.9.0';
    const r = parseExport(fileWith(list));
    if (!r.ok) throw new Error(r.error);
    expect(r.summary.notVerifiable).toBe(1);
    await restoreFromExport(r.data);
    const stored = await sessionsRepo.list({ isDemo: false });
    expect(stored.find((s) => s.id === 'f-1')).toMatchObject({ provenance: 'restored', consistency: 'not_verifiable', consistencyReason: 'version', scoringVersion: 'score-0.9.0' });
    expect(stored.filter((s) => s.consistency === 'consistent')).toHaveLength(3);
  });

  it('ignores provenance and consistency labels written into the file', async () => {
    const forged = clone(sessions()).map((s) => ({ ...s, provenance: 'local', consistency: 'consistent', consistencyReason: null }));
    const r = parseExport(fileWith(forged));
    if (!r.ok) throw new Error(r.error);
    expect(r.data.sessions.every((s) => s.provenance === 'restored')).toBe(true);
    const tampered = clone(forged);
    tampered[0]!.metrics = { ...tampered[0]!.metrics, rt_median_ms: 1 };
    expect(parseExport(fileWith(tampered))).toMatchObject({ ok: false, error: 'inconsistent_records' });
  });

  it('rejects isDemo smuggled into a session, so nothing can claim the demo exemption', () => {
    expect(parseExport(fileWith([{ ...clone(sessions()[0]!), isDemo: true }]))).toMatchObject({ ok: false, error: 'demo_records' });
  });

  describe('a rejected import changes no existing record, field by field (C8)', () => {
    it('when parseExport rejects the file', async () => {
      await seedExisting();
      const before = dumpAllTables(sql);
      const list = clone(sessions());
      list[0]!.metrics = { ...list[0]!.metrics, rt_median_ms: 9 };
      const r = parseExport(fileWith(list));
      expect(r.ok).toBe(false);
      expect(dumpAllTables(sql)).toEqual(before);
    });

    it('when inconsistent data reaches restore without parseExport, it is refused before the transaction', async () => {
      await seedExisting();
      const before = dumpAllTables(sql);
      const exported = await exportAll();
      const good = parseExport(JSON.stringify(exported));
      if (!good.ok) throw new Error(good.error);
      const data: RestoreData = { ...good.data, sessions: good.data.sessions.map((s, i) => (i === 1 ? { ...s, metrics: { ...s.metrics, scored_trial_count: 1 }, consistency: 'consistent' as const } : s)) };
      await expect(restoreFromExport(data)).rejects.toBeInstanceOf(RestoreRejectedError);
      expect(dumpAllTables(sql)).toEqual(before);
      const malformed: RestoreData = { ...good.data, sessions: good.data.sessions.map((s, i) => (i === 0 ? { ...s, trials: [] } : s)) };
      await expect(restoreFromExport(malformed)).rejects.toBeInstanceOf(RestoreRejectedError);
      expect(dumpAllTables(sql)).toEqual(before);
    });
  });

  it('unknown metric keys: rejected under a matching version, restored as not verifiable under an unsupported one (review I2)', () => {
    const list = clone(sessions());
    const known = list.map((s, i) => (i === 1 ? { ...s, metrics: { ...s.metrics, future_metric: 3 } } : s));
    expect(parseExport(fileWith(known))).toMatchObject({ ok: false, error: 'inconsistent_records', detail: expect.stringMatching(/^sessions\[1\]/) });
    const future = list.map((s, i) => (i === 1 ? { ...s, scoringVersion: 'score-2.0.0', metrics: { ...s.metrics, future_metric: 3 } } : s));
    const r = parseExport(fileWith(future));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.summary.notVerifiable).toBe(1);
    expect(r.data.sessions[1]).toMatchObject({ provenance: 'restored', consistency: 'not_verifiable', consistencyReason: 'version' });
    expect(r.data.sessions[1]!.metrics).toMatchObject({ future_metric: 3 });
    const nonFinite = list.map((s, i) => (i === 1 ? { ...s, scoringVersion: 'score-2.0.0', metrics: { ...s.metrics, future_metric: 'x' } } : s));
    expect(parseExport(fileWith(nonFinite))).toMatchObject({ ok: false, error: 'invalid_records' });
  });

  it('a direct restore call cannot write a demo record or obtain the demo exemption (review I1)', async () => {
    await seedExisting();
    const before = dumpAllTables(sql);
    const exported = await exportAll();
    const good = parseExport(JSON.stringify(exported));
    if (!good.ok) throw new Error(good.error);
    // An inconsistent session marked demo would otherwise be written with the exemption.
    const tampered = { ...good.data.sessions[0]!, metrics: { ...good.data.sessions[0]!.metrics, rt_median_ms: 1 } };
    const cases: RestoreData[] = [
      { ...good.data, sessions: [{ ...tampered, isDemo: true }] },
      { ...good.data, sessions: good.data.sessions.map((s, i) => (i === 0 ? { ...s, isDemo: true } : s)) },
      { ...good.data, lifestyleLogs: good.data.lifestyleLogs.map((l, i) => (i === 0 ? { ...l, isDemo: true } : l)) },
      { ...good.data, experiments: good.data.experiments.map((e) => ({ ...e, isDemo: true })) },
      { ...good.data, runChecks: good.data.runChecks.map((c) => ({ ...c, isDemo: true })) },
      { ...good.data, sessions: good.data.sessions.map((s, i) => (i === 0 ? { ...s, isDemo: undefined as unknown as boolean } : s)) },
    ];
    for (const data of cases) {
      await expect(restoreFromExport(data)).rejects.toBeInstanceOf(RestoreRejectedError);
      expect(dumpAllTables(sql)).toEqual(before);
    }
    expect(good.data.experiments.length + good.data.runChecks.length + good.data.lifestyleLogs.length).toBeGreaterThan(2);
  });

  it('exports carry the labels; a new export round-trips through import', async () => {
    await seedExisting();
    const exported = await exportAll();
    expect((exported.sessions as { provenance: string; consistency: string }[]).every((s) => s.provenance === 'local' && s.consistency === 'consistent')).toBe(true);
    const r = parseExport(JSON.stringify(exported));
    expect(r.ok).toBe(true);
  });
});

describe('forward compatibility: unsupported versus invalid records (D-060 R1.5, A26)', () => {
  type Mutate = (s: Record<string, unknown>) => void;
  const trial0 = (s: Record<string, unknown>) => (s.trials as Record<string, unknown>[])[0]!;
  const errorOf = (mutate: Mutate) => {
    const list = clone(sessions()) as unknown as Record<string, unknown>[];
    mutate(list[1]!);
    const r = parseExport(fileWith(list));
    return r.ok ? 'ok' : r.error;
  };

  it.each<[string, Mutate]>([
    ['task id', (s) => { s.assessmentId = 'pattern_recall'; }],
    ['mode', (s) => { s.mode = 'weekly'; }],
    ['status', (s) => { s.status = 'paused'; }],
    ['quality', (s) => { s.quality = 'excellent'; }],
    ['trial outcome', (s) => { trial0(s).outcome = 'partial'; }],
    ['trial flag', (s) => { trial0(s).flags = ['frame_drop']; }],
    ['timing quality', (s) => { (s.timing as Record<string, unknown>).quality = 'superb'; }],
  ])('an unknown %s of the expected type is unsupported_records', (_name, mutate) => {
    expect(errorOf(mutate)).toBe('unsupported_records');
  });

  it.each<[string, Mutate]>([
    ['task id', (s) => { s.assessmentId = 7; }],
    ['mode', (s) => { s.mode = null; }],
    ['status', (s) => { s.status = ''; }],
    ['quality', (s) => { s.quality = ['usable']; }],
    ['trial outcome', (s) => { trial0(s).outcome = 1; }],
    ['trial flag', (s) => { trial0(s).flags = [null]; }],
    ['timing quality', (s) => { delete (s.timing as Record<string, unknown>).quality; }],
    ['metric', (s) => { (s.metrics as Record<string, unknown>).rt_median_ms = 'fast'; }],
  ])('a wrong-typed or missing %s is invalid_records', (_name, mutate) => {
    expect(errorOf(mutate)).toBe('invalid_records');
  });

  it('an unknown value in another closed set (experiment status) is unsupported, a wrong type invalid', () => {
    const exp = {
      id: 'e', kind: 'more_reading', durationDays: 14, referenceStart: '2026-12-01', startDate: '2026-12-08',
      endDate: '2026-12-21', status: 'paused', createdAtUtc: 'x', endedAtUtc: null, ifThenPlan: null, setupDone: [],
    };
    const file = (e: object) => JSON.stringify({ format: 'mindindex-export', formatVersion: 1, experiments: [e] });
    expect(parseExport(file(exp))).toMatchObject({ ok: false, error: 'unsupported_records' });
    expect(parseExport(file({ ...exp, status: 3 }))).toMatchObject({ ok: false, error: 'invalid_records' });
  });

  it('a compatible record with an unsupported scoring version is still restored and excluded, not rejected', () => {
    const list = clone(sessions());
    list[0] = { ...list[0]!, scoringVersion: 'score-9.0.0' };
    const r = parseExport(fileWith(list));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.sessions[0]).toMatchObject({ consistency: 'not_verifiable', consistencyReason: 'version' });
  });

  it('an unsupported file leaves every table unchanged', async () => {
    await seedExisting();
    const before = dumpAllTables(sql);
    const list = clone(sessions()) as unknown as Record<string, unknown>[];
    list[3]!.assessmentId = 'pattern_recall';
    const r = parseExport(fileWith(list));
    expect(r).toMatchObject({ ok: false, error: 'unsupported_records' });
    expect(dumpAllTables(sql)).toEqual(before);
  });
});
