/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { MAX_IMPORT_BYTES, parseExport, type RestoreData } from '@/features/backup/parseExport';
import { generateDemo } from '@/features/demo/generateDemo';
import { buildChanges, everydayAround } from '@/features/changes/buildChanges';
import { getDb } from '@/services/database/db';
import { MIGRATIONS, SCHEMA_VERSION, migrate } from '@/services/database/migrations';
import {
  ACTIVE_ANALYSIS_KEYS,
  DAILY_LOG_KEYS,
  LIFESTYLE_VARIABLES,
  RATING_KEYS,
  RATING_SCALES,
  emptyLegacyRatings,
  emptyLog,
  type LifestyleLog,
} from '@/types/lifestyle';
import {
  baselineEventsRepo,
  consentRepo,
  experimentsRepo,
  exportAll,
  lifestyleRepo,
  profileRepo,
  questionRepo,
  runChecksRepo,
  sessionsRepo,
} from '@/services/database/repositories';
import { RestoreConflictError, RestoreRejectedError, currentDataSummary, restoreFromExport } from '@/services/database/restore';

import { consistent } from '../../helpers/consistentSessions';
import { storedPlans } from '../../helpers/storedPlans';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

const date = '2026-12-14';
let sql: DatabaseSync;

async function openTestDatabase(version?: number) {
  sql = new DatabaseSync(':memory:');
  const db = {
    execAsync: async (statement: string) => sql.exec(statement),
    getFirstAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).get(...params) ?? null,
    getAllAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).all(...params),
    runAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).run(...params),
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
    prepareAsync: async (statement: string) => {
      const stmt = sql.prepare(statement);
      return { executeAsync: async (...p: SQLInputValue[]) => stmt.run(...p), finalizeAsync: async () => {} };
    },
  } as unknown as SQLiteDatabase;
  jest.mocked(getDb).mockResolvedValue(db);
  sql.exec('PRAGMA foreign_keys = ON');
  if (version === undefined) {
    await migrate(db);
  } else {
    for (const statement of MIGRATIONS.slice(0, version)) sql.exec(statement);
    sql.exec(`PRAGMA user_version = ${version}`);
  }
  return db;
}

beforeEach(async () => {
  await openTestDatabase();
});
afterEach(() => sql.close());

/** Personal records of every kind, plus one demo session and a consent record. */
async function seed() {
  const demo = generateDemo(date, 14);
  for (const s of demo.sessions.slice(0, 8)) await sessionsRepo.save(consistent({ ...s, id: `p-${s.id}`, isDemo: false }));
  await sessionsRepo.save({ ...demo.sessions[0]!, isDemo: true });
  for (const l of demo.logs.slice(0, 5)) await lifestyleRepo.upsert({ ...l, isDemo: false });
  await lifestyleRepo.upsert({ ...demo.logs[0]!, isDemo: true, sleepHours: 3 });
  await storedPlans.create({
    id: 'exp-1', kind: 'more_reading', durationDays: 14, referenceStart: '2026-12-01', startDate: '2026-12-08',
    endDate: '2026-12-21', status: 'active', createdAtUtc: '2026-12-01T08:00:00Z', endedAtUtc: null,
    ifThenPlan: 'If I finish dinner, then I read.', setupDone: ['a', 'c'], isDemo: false,
  });
  await storedPlans.setDay('exp-1', '2026-12-09', 'partly', '2026-12-09T20:00:00Z');
  await baselineEventsRepo.add({ id: 'recal-1', kind: 'recalibration', atUtc: '2026-12-05T10:00:00Z', note: null });
  await runChecksRepo.save({ batteryId: 'p-battery', localDate: date, focus: 'some', setting: 'quiet', createdAtUtc: date, isDemo: false });
  await profileRepo.save({ goals: ['focus'], habits: { sleepHours: 7 }, createdAtUtc: '2026-11-30T09:00:00Z' });
  await questionRepo.set('sleep');
  await consentRepo.record('terms', true, '1', 'consent-1', '2026-11-30T09:00:00Z');
}

const fileFrom = async () => JSON.stringify({ exportedAtUtc: '2026-12-14T20:00:00Z', ...(await exportAll()) });

function parsed(text: string): RestoreData {
  const r = parseExport(text);
  if (!r.ok) throw new Error(`${r.error} ${r.detail ?? ''}`);
  return r.data;
}

describe('lifestyle schema and field ownership', () => {
  it('keeps metadata outside numeric key sets and retired fields outside active analysis', () => {
    expect(DAILY_LOG_KEYS).toEqual([
      'sleepQuality', 'stress', 'fatigue', 'focus',
      'sleepHours', 'screenTimeMin', 'shortVideoMin', 'workHours',
    ]);
    expect(ACTIVE_ANALYSIS_KEYS).toEqual([...DAILY_LOG_KEYS, 'energy', 'mood']);
    expect(new Set(LIFESTYLE_VARIABLES).size).toBe(13);
    expect(LIFESTYLE_VARIABLES).not.toContain('legacyRatings');
    for (const key of ['activityMin', 'caffeineCups', 'longVideoMin']) {
      expect(LIFESTYLE_VARIABLES).toContain(key);
      expect(ACTIVE_ANALYSIS_KEYS).not.toContain(key);
    }
    const a = emptyLog(date, date);
    const b = emptyLog(date, date);
    a.legacyRatings.mood = 5;
    expect(b.legacyRatings).toEqual(emptyLegacyRatings());
    for (const key of LIFESTYLE_VARIABLES) expect(b[key]).toBeNull();
  });

  it('upgrades actual v6 rows without backfill or data loss and enforces integer 0–10 ratings', async () => {
    sql.close();
    const db = await openTestDatabase(6);
    expect(SCHEMA_VERSION).toBe(9);
    expect(sql.prepare('PRAGMA user_version').get()).toMatchObject({ user_version: 6 });
    sql.exec(`
      INSERT INTO lifestyle_logs
        (local_date, sleep_hours, sleep_quality, stress, fatigue, focus, energy, mood,
         long_video_min, activity_min, caffeine_cups, updated_at_utc, is_demo)
      VALUES
        ('2026-12-14', 7.5, 1, 2.5, 3, 4, 5, 2, 50, 40, 1.5, 'old', 0),
        ('2026-12-14', NULL, NULL, NULL, NULL, NULL, 3, NULL, NULL, NULL, NULL, 'demo', 1);
    `);
    await migrate(db);
    await migrate(db);
    expect(sql.prepare('PRAGMA user_version').get()).toMatchObject({ user_version: SCHEMA_VERSION });
    const log = await lifestyleRepo.get(date);
    expect(log).toEqual({
      ...emptyLog(date, 'old'),
      sleepHours: 7.5,
      longVideoMin: 50,
      activityMin: 40,
      caffeineCups: 1.5,
      legacyRatings: { sleepQuality: 1, stress: 2.5, fatigue: 3, focus: 4, energy: 5, mood: 2 },
    });
    expect(await lifestyleRepo.list({ isDemo: true })).toEqual([
      { ...emptyLog(date, 'demo'), isDemo: true, legacyRatings: { ...emptyLegacyRatings(), energy: 3 } },
    ]);

    const columns = ['sleep_quality_10', 'stress_10', 'fatigue_10', 'focus_10', 'energy_10', 'mood_10'];
    for (const column of columns) {
      const update = sql.prepare(`UPDATE lifestyle_logs SET ${column} = ? WHERE is_demo = 0`);
      for (const invalid of [-1, 11, 1.5, 'invalid']) {
        expect(() => update.run(invalid)).toThrow();
      }
      for (const valid of [0, 10, null]) expect(() => update.run(valid)).not.toThrow();
    }
    expect(() => sql.exec('UPDATE lifestyle_logs SET focus = 0')).toThrow();
    expect(await lifestyleRepo.get(date)).toEqual(log);
  });

  it('merges independent same-day edits, preserves historical fields and isolates demo rows', async () => {
    const historical = {
      localDate: date, updatedAtUtc: 'old', isDemo: false,
      focus: 4, energy: 2, sleepQuality: 3,
      activityMin: 45, caffeineCups: 2.5, longVideoMin: 70,
    };
    await restoreFromExport(parsed(JSON.stringify({
      format: 'mindindex-export', formatVersion: 1, lifestyleLogs: [historical],
    })));
    const base = { localDate: date, updatedAtUtc: 'now', isDemo: false };
    await Promise.all([
      lifestyleRepo.upsert({ ...base, energy: 0 }),
      lifestyleRepo.upsert({ ...base, mood: 10 }),
      lifestyleRepo.upsert({ ...base, focus: 3, sleepHours: 0 }),
    ]);
    await lifestyleRepo.upsert({ ...base, isDemo: true, energy: 9 });
    await lifestyleRepo.upsert({ ...base, stress: 7 });
    expect(await lifestyleRepo.get(date)).toEqual({
      ...emptyLog(date, 'now'),
      energy: 0, mood: 10, focus: 3, sleepHours: 0, stress: 7,
      activityMin: 45, caffeineCups: 2.5, longVideoMin: 70,
      legacyRatings: { ...emptyLegacyRatings(), focus: 4, energy: 2, sleepQuality: 3 },
    });
    await lifestyleRepo.upsert({ ...base, focus: null });
    expect(await lifestyleRepo.get(date)).toMatchObject({
      focus: null, energy: 0, mood: 10, stress: 7, legacyRatings: { focus: 4 },
    });
    expect(await lifestyleRepo.list({ isDemo: true })).toEqual([
      { ...emptyLog(date, 'now'), isDemo: true, energy: 9 },
    ]);
    await lifestyleRepo.upsert({ ...base, localDate: '2026-12-15' });
    expect(await lifestyleRepo.get('2026-12-15')).toBeNull();
  });

  it('never fills retired or legacy fields through the live write path', async () => {
    const stale = {
      ...emptyLog(date, 'now'), energy: 0, longVideoMin: 30, activityMin: 80, caffeineCups: 3,
      legacyRatings: { ...emptyLegacyRatings(), mood: 5 },
    };
    await lifestyleRepo.upsert(stale);
    expect(await lifestyleRepo.get(date)).toEqual({ ...emptyLog(date, 'now'), energy: 0 });
    for (const stress of [-1, 10.5, 11, NaN, Infinity]) {
      await expect(lifestyleRepo.upsert({
        localDate: date, updatedAtUtc: 'bad', isDemo: false, stress, energy: 5,
      })).rejects.toThrow();
    }
    expect(await lifestyleRepo.get(date)).toEqual({ ...emptyLog(date, 'now'), energy: 0 });
  });
});

describe('backup rating scales', () => {
  it('round-trips mixed scales, overlapping numbers, zero, legacy-only dates and retired values', async () => {
    const older = '2026-12-13';
    const old = {
      localDate: older, updatedAtUtc: 'old', isDemo: false,
      sleepQuality: 1, stress: 2.5, fatigue: 3, focus: 4, energy: 5, mood: 2,
      longVideoMin: 25, activityMin: 90, caffeineCups: 1.5,
    };
    const v1 = {
      format: 'mindindex-export', formatVersion: 1,
      lifestyleLogs: [old, { ...old, localDate: date, focus: 3 }],
    };
    await restoreFromExport(parsed(JSON.stringify(v1)));
    await lifestyleRepo.upsert({
      localDate: date, updatedAtUtc: 'new', isDemo: false,
      sleepQuality: 10, stress: 0, fatigue: 1, focus: 3, energy: 8, mood: null, shortVideoMin: 0,
    });
    const first = await exportAll();
    expect(first).toMatchObject({
      formatVersion: 2, schemaVersion: 9,
      ratingScales: { current: '0-10', legacy: '1-5' },
    });
    const [legacyOnly, mixed] = first.lifestyleLogs as LifestyleLog[];
    for (const key of RATING_KEYS) expect(legacyOnly?.[key]).toBeNull();
    expect(legacyOnly?.legacyRatings).toEqual({
      sleepQuality: 1, stress: 2.5, fatigue: 3, focus: 4, energy: 5, mood: 2,
    });
    expect(mixed).toMatchObject({
      sleepQuality: 10, stress: 0, fatigue: 1, focus: 3, energy: 8, mood: null, shortVideoMin: 0,
      legacyRatings: { sleepQuality: 1, stress: 2.5, fatigue: 3, focus: 3, energy: 5, mood: 2 },
      longVideoMin: 25, activityMin: 90, caffeineCups: 1.5,
    });
    const restored = parsed(JSON.stringify(first));
    expect(restored.lifestyleLogs).toEqual(first.lifestyleLogs);
    await lifestyleRepo.upsert({ localDate: date, updatedAtUtc: 'later', isDemo: false, stress: 9 });
    await restoreFromExport(restored);
    expect(await exportAll()).toEqual(first);
  });

  it('rejects malformed scale metadata and records before replacing any data', async () => {
    await lifestyleRepo.upsert({ localDate: date, updatedAtUtc: date, isDemo: false, energy: 0 });
    const before = await exportAll();
    const log = (before.lifestyleLogs as LifestyleLog[])[0]!;
    const bad = (input: unknown) => {
      const result = parseExport(JSON.stringify(input));
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe('invalid_records');
    };
    for (const ratingScales of [
      undefined, null, [], '0-10', {},
      { current: '0-10' },
      { ...RATING_SCALES, current: '1-5' },
      { ...RATING_SCALES, legacy: '0-10' },
      { ...RATING_SCALES, extra: true },
    ]) {
      bad({ ...before, ratingScales });
    }
    for (const lifestyleLogs of [undefined, null, {}]) bad({ ...before, lifestyleLogs });
    for (const legacyRatings of [undefined, null, [], {}, '1-5']) {
      bad({ ...before, lifestyleLogs: [{ ...log, legacyRatings }] });
    }
    for (const key of RATING_KEYS) {
      for (const value of [-1, 11, 0.5, '3', false, undefined]) {
        bad({ ...before, lifestyleLogs: [{ ...log, [key]: value }] });
      }
      for (const value of [0, 6, '4', false, undefined]) {
        bad({
          ...before,
          lifestyleLogs: [{ ...log, legacyRatings: { ...log.legacyRatings, [key]: value } }],
        });
      }
    }
    for (const patch of [{ activityMin: 1441 }, { caffeineCups: 21 }, { longVideoMin: -1 }]) {
      bad({ ...before, lifestyleLogs: [{ ...log, ...patch }] });
    }
    bad({ ...before, formatVersion: 1 });
    bad({ ...before, formatVersion: 1, ratingScales: undefined });
    expect(await exportAll()).toEqual(before);
  });
});

describe('restore from file', () => {
  it('restores every personal record exactly, keeps demo data and consent records', async () => {
    await seed();
    const before = await exportAll();
    const file = await fileFrom();

    // The device has moved on: different personal data, and the original is gone.
    await sessionsRepo.save(consistent({ ...generateDemo(date, 3).sessions[0]!, id: 'later', isDemo: false }));
    await lifestyleRepo.upsert({ ...generateDemo(date, 3).logs[0]!, localDate: '2026-12-15', isDemo: false });
    await questionRepo.set(null);

    await restoreFromExport(parsed(file));
    const after = await exportAll();
    // Every field comes back exactly; only the provenance is decided locally (P0-4 §4).
    expect(after).toEqual({
      ...before,
      sessions: (before.sessions as { provenance: string }[]).map((s) => ({ ...s, provenance: 'restored' })),
    });
    expect((before.sessions as { provenance: string }[]).every((s) => s.provenance === 'local')).toBe(true);
    expect(await sessionsRepo.countDemo()).toBe(1);
    expect((await lifestyleRepo.list({ isDemo: true }))[0]?.sleepHours).toBe(3);
    expect(after.consentRecords).toHaveLength(1);
    expect(await currentDataSummary()).toEqual({ sessions: 8, logDays: 5, experiments: 1 });
  });

  it('changes nothing when a write fails part-way', async () => {
    await seed();
    const before = await exportAll();
    const data = parsed(await fileFrom());
    // A value the database refuses, after many rows were already written in the transaction.
    data.experimentDays = [{ ...data.experimentDays[0]!, adherence: 'often' as never }];
    await expect(restoreFromExport(data)).rejects.toThrow();
    expect(await exportAll()).toEqual(before);
  });

  it('refuses an id that a demo record already uses, without changing anything', async () => {
    await seed();
    const before = await exportAll();
    const data = parsed(await fileFrom());
    data.sessions[0] = { ...data.sessions[0]!, id: generateDemo(date, 14).sessions[0]!.id };
    await expect(restoreFromExport(data)).rejects.toBeInstanceOf(RestoreConflictError);
    expect(await exportAll()).toEqual(before);
  });
});

/**
 * SEC-1 (F-05, F-06): restoreFromExport is exported, so it re-checks the fields that consistency
 * does not cover, with the same rules as parseExport. A caller that skips parseExport cannot write them.
 */
describe('direct restore calls re-check imported context fields (SEC-1)', () => {
  const cases: [string, (d: RestoreData) => void][] = [
    ['a free-text research question', (d) => { d.researchQuestion = 'written by someone else'; }],
    ['a non-ISO session timestamp', (d) => { d.sessions[0] = { ...d.sessions[0]!, startedAtUtc: 'yesterday-ish' }; }],
    ['a session timestamp with an offset instead of UTC', (d) => { d.sessions[0] = { ...d.sessions[0]!, startedAtUtc: '2026-12-14T10:00:00+01:00' }; }],
    ['an out-of-range local hour', (d) => { d.sessions[0] = { ...d.sessions[0]!, localHour: 1e9 }; }],
    ['an out-of-range UTC offset', (d) => { d.sessions[0] = { ...d.sessions[0]!, utcOffsetMin: -1e9 }; }],
    ['an impossible local date', (d) => { d.sessions[0] = { ...d.sessions[0]!, localDate: '2026-02-30' }; }],
    ['a malformed device object', (d) => { d.sessions[0] = { ...d.sessions[0]!, device: { installId: { nested: true } } as never }; }],
    ['a recalibration without a valid instant', (d) => { d.baselineEvents = [{ ...d.baselineEvents[0]!, atUtc: 'soon' }]; }],
  ];
  it.each(cases)('rejects %s without changing anything', async (_name, corrupt) => {
    await seed();
    const before = await exportAll();
    const data = parsed(await fileFrom());
    corrupt(data);
    await expect(restoreFromExport(data)).rejects.toBeInstanceOf(RestoreRejectedError);
    expect(await exportAll()).toEqual(before);
  });

  it('still restores a valid file that uses the retired question id', async () => {
    await seed();
    const data = parsed(await fileFrom());
    data.researchQuestion = 'activity';
    await restoreFromExport(data);
    expect(await questionRepo.get()).toBe('activity');
    expect(await sessionsRepo.list({ isDemo: false })).toHaveLength(data.sessions.length);
  });
});

describe('export snapshot (INT-1)', () => {
  it('an export started while a restore runs reads either all of the old data or all of the new', async () => {
    await seed();
    const before = await exportAll();
    const data = parsed(await fileFrom());
    data.sessions = data.sessions.slice(0, 2);
    data.lifestyleLogs = [];
    // Without the queue, these reads interleave with the restore transaction and see half of it.
    const restoring = restoreFromExport(data);
    const during = exportAll();
    await restoring;
    const after = await exportAll();
    expect(await during).toEqual(after);
    expect(after).not.toEqual(before);
  });

  it('an export queued before a write does not see it; one queued after does', async () => {
    await seed();
    const first = exportAll();
    const write = questionRepo.set('stress');
    const second = exportAll();
    await write;
    expect((await first).researchQuestion).toBe('sleep');
    expect((await second).researchQuestion).toBe('stress');
  });
});

describe('plans of earlier versions', () => {
  it('keeps the plan sentence and the set-up steps', async () => {
    await seed();
    expect(await storedPlans.get('exp-1', false)).toMatchObject({ ifThenPlan: 'If I finish dinner, then I read.', setupDone: ['a', 'c'] });
  });

  it('shows finished, stopped and running plans of an older backup as markers and keeps their records (D-073)', async () => {
    const old = (id: string, status: 'active' | 'completed' | 'cancelled', endedAtUtc: string | null) => ({
      id, kind: 'less_short_video', durationDays: 14, referenceStart: '2026-11-17', startDate: '2026-12-01',
      endDate: '2026-12-14', status, createdAtUtc: '2026-12-01T08:00:00Z', endedAtUtc, isDemo: false,
    });
    const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;
    const lifestyleLogs = Array.from({ length: 16 }, (_, i) => ({ localDate: day(i + 1), shortVideoMin: 30, updatedAtUtc: 'x' }));
    const file = parsed(JSON.stringify({
      format: 'mindindex-export', formatVersion: 1, exportedAtUtc: '2026-12-16T08:00:00Z', lifestyleLogs,
      experiments: [old('done', 'completed', '2026-12-15T09:00:00Z'), old('stopped', 'cancelled', '2026-12-04T12:00:00Z'), old('open', 'active', null)],
      experimentDays: [2, 9].map((n) => ({ experimentId: 'stopped', date: day(n), adherence: 'yes', updatedAtUtc: '2026-12-09T20:00:00Z' })),
    }));
    await restoreFromExport(file);

    const logs = await lifestyleRepo.list({ isDemo: false });
    const shown = async (id: string, today: string) => {
      const change = buildChanges(await experimentsRepo.list({ isDemo: false }), today).find((c) => c.id === id)!;
      const { metric, outcome } = everydayAround(change, logs)[0]!;
      return { date: change.date, before: change.before, last: change.after?.to, metric, days: outcome.afterN };
    };
    const before = { from: '2026-11-17', to: '2026-11-30' };
    const same = { date: '2026-12-01', before, metric: 'shortVideoMin' };
    // The marked day counts on neither side, and a plan keeps its own last day.
    expect(await shown('done', '2026-12-16')).toEqual({ ...same, last: '2026-12-14', days: 13 });
    expect(await shown('stopped', '2026-12-16')).toEqual({ ...same, last: '2026-12-04', days: 3 });
    expect(await shown('open', '2026-12-10')).toEqual({ ...same, last: '2026-12-10', days: 9 });
    expect(await storedPlans.days('stopped', false)).toHaveLength(2);
    expect((await exportAll()).experimentDays).toHaveLength(2);
  });

  it('reads experiments from files made before plans existed', () => {
    const exp = {
      id: 'e', kind: 'more_reading', durationDays: 7, referenceStart: '2026-12-01', startDate: '2026-12-02', endDate: '2026-12-08',
      status: 'active', createdAtUtc: 'x', endedAtUtc: null, isDemo: false,
    };
    const r = parseExport(JSON.stringify({ format: 'mindindex-export', formatVersion: 1, experiments: [exp] }));
    expect(r.ok && r.data.experiments[0]).toMatchObject({ ifThenPlan: null, setupDone: [] });
    const bad = parseExport(JSON.stringify({ format: 'mindindex-export', formatVersion: 1, experiments: [{ ...exp, setupDone: 'a' }] }));
    expect(bad.ok ? 'ok' : bad.error).toBe('invalid_records');
  });
});

describe('parseExport', () => {
  it('summarises a file and skips consent records', async () => {
    await seed();
    const r = parseExport(await fileFrom());
    expect(r.ok && r.summary).toEqual({
      exportedAtUtc: '2026-12-14T20:00:00Z',
      sessions: 8,
      testDays: 2,
      logDays: 5,
      experiments: 1,
      firstDate: expect.stringMatching(/^2026-12-0\d$/),
      lastDate: expect.stringMatching(/^2026-12-\d\d$/),
      consentSkipped: 1,
      notVerifiable: 0,
    });
  });

  it('reads an older file without schemaVersion or check-in ratings', () => {
    const log: Record<string, unknown> = {
      localDate: date, updatedAtUtc: date, isDemo: false,
      sleepQuality: 4, stress: 2.5, fatigue: 1,
    };
    delete log.mood;
    delete log.energy;
    delete log.focus;
    const r = parseExport(JSON.stringify({ format: 'mindindex-export', formatVersion: 1, lifestyleLogs: [log] }));
    expect(r.ok && r.data.lifestyleLogs[0]).toMatchObject({
      mood: null, energy: null, focus: null, sleepQuality: null, stress: null, fatigue: null,
      legacyRatings: { ...emptyLegacyRatings(), sleepQuality: 4, stress: 2.5, fatigue: 1 },
    });
  });

  it('rejects files that are not a valid personal export', () => {
    const base = { format: 'mindindex-export', formatVersion: 1 };
    const log = { localDate: date, updatedAtUtc: date, isDemo: false, stress: 3 };
    const exp = {
      id: 'e', kind: 'k', durationDays: 7, referenceStart: '2026-12-01', startDate: '2026-12-02', endDate: '2026-12-08',
      status: 'active', createdAtUtc: 'x', endedAtUtc: null, isDemo: false,
    };
    const err = (v: unknown) => {
      const r = parseExport(typeof v === 'string' ? v : JSON.stringify(v));
      return r.ok ? 'ok' : r.error;
    };
    expect(err('{nope')).toBe('not_json');
    expect(err({ format: 'other', formatVersion: 1 })).toBe('wrong_format');
    expect(err({ ...base, formatVersion: 3 })).toBe('newer_version');
    expect(err({ ...base, formatVersion: 2 })).toBe('invalid_records');
    expect(err({ ...base, formatVersion: 1.5 })).toBe('wrong_format');
    expect(err(base)).toBe('empty');
    expect(err({ ...base, lifestyleLogs: [{ ...log, isDemo: true }] })).toBe('demo_records');
    expect(err({ ...base, lifestyleLogs: [log, log] })).toBe('invalid_records');
    expect(err({ ...base, lifestyleLogs: [{ ...log, stress: 9 }] })).toBe('invalid_records');
    expect(err({ ...base, lifestyleLogs: [{ ...log, localDate: '14.12.2026' }] })).toBe('invalid_records');
    expect(err({ ...base, experiments: [{ ...exp, startDate: '2026-11-01' }] })).toBe('invalid_records');
    expect(
      err({ ...base, experiments: [exp], experimentDays: [{ experiment_id: 'other', local_date: date, adherence: 'yes', updated_at_utc: 'x' }] }),
    ).toBe('invalid_records');
    expect(err('x'.repeat(MAX_IMPORT_BYTES + 1))).toBe('too_large');
  });
});
