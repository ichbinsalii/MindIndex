/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { DEMO_EXPERIMENT_ID, generateDemo } from '@/features/demo/generateDemo';
import { seedDemo } from '@/features/demo/seedDemo';
import { getDb } from '@/services/database/db';
import { DemoIsolationError, replaceDemoData, type DemoRecords } from '@/services/database/demo';
import { migrate } from '@/services/database/migrations';
import { experimentsRepo, exportAll, lifestyleRepo, sessionsRepo } from '@/services/database/repositories';
import { toLocalDate, utcOffsetMinutes } from '@/utils/time';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

/** Real SQL (node:sqlite), ephemeral synthetic records. */
let sql: DatabaseSync;

beforeEach(async () => {
  sql = new DatabaseSync(':memory:');
  const db = {
    execAsync: async (statement: string) => sql.exec(statement),
    getFirstAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).get(...params) ?? null,
    getAllAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).all(...params),
    runAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).run(...params),
    withTransactionAsync: async (fn: () => Promise<void>) => {
      sql.exec('BEGIN');
      try { await fn(); sql.exec('COMMIT'); } catch (e) { sql.exec('ROLLBACK'); throw e; }
    },
    prepareAsync: async (statement: string) => {
      const stmt = sql.prepare(statement);
      return { executeAsync: async (...p: SQLInputValue[]) => stmt.run(...p), finalizeAsync: async () => {} };
    },
  } as unknown as SQLiteDatabase;
  jest.mocked(getDb).mockResolvedValue(db);
  sql.exec('PRAGMA foreign_keys = ON');
  await migrate(db);
});
afterEach(() => sql.close());

const now = new Date('2026-12-18T15:30:00.000Z');
const today = toLocalDate(now);

/** Demo records anchored at `date`; an earlier anchor is generated as if seeded on that day. */
function records(date = today, seed?: number): DemoRecords {
  const nowUtc = date === today ? now.toISOString() : undefined;
  const d = generateDemo(date, undefined, { seed, nowUtc, utcOffsetMin: utcOffsetMinutes(now) });
  return {
    sessions: d.sessions,
    logs: d.logs,
    experiments: d.experiment ? [d.experiment] : [],
    experimentDays: d.experimentDays.map((x) => ({ experimentId: DEMO_EXPERIMENT_ID, ...x })),
  };
}

/** Personal rows of every demo-relevant kind, written through the normal repositories. */
async function addPersonal() {
  const sample = generateDemo(today, 3).sessions[0]!;
  await sessionsRepo.save({ ...sample, id: 'personal-1', batteryId: 'personal-b', isDemo: false });
  await lifestyleRepo.upsert({ localDate: today, updatedAtUtc: now.toISOString(), isDemo: false, sleepHours: 8, stress: 2 });
  await experimentsRepo.create({
    id: 'personal-exp', kind: 'more_reading', durationDays: 7, referenceStart: today, startDate: today,
    endDate: today, status: 'active', createdAtUtc: now.toISOString(), endedAtUtc: null, ifThenPlan: null,
    setupDone: [], isDemo: false,
  });
  await experimentsRepo.setDay('personal-exp', today, 'partly', now.toISOString());
}

const demoCounts = () => ({
  sessions: (sql.prepare('SELECT COUNT(*) AS n FROM assessment_sessions WHERE is_demo = 1').get() as { n: number }).n,
  logs: (sql.prepare('SELECT COUNT(*) AS n FROM lifestyle_logs WHERE is_demo = 1').get() as { n: number }).n,
  experiments: (sql.prepare('SELECT COUNT(*) AS n FROM personal_experiments WHERE is_demo = 1').get() as { n: number }).n,
  days: (sql.prepare(
    'SELECT COUNT(*) AS n FROM experiment_days d JOIN personal_experiments e ON e.id = d.experiment_id WHERE e.is_demo = 1',
  ).get() as { n: number }).n,
});

it('writes the whole generated dataset and reads it back unchanged', async () => {
  const data = records();
  await replaceDemoData(data);
  expect(demoCounts()).toEqual({
    sessions: data.sessions.length, logs: data.logs.length, experiments: 1, days: data.experimentDays.length,
  });
  // Whole-record writes keep retired fields and historical ratings (null) exactly.
  expect(await lifestyleRepo.list({ isDemo: true })).toEqual(data.logs);
  const stored = await sessionsRepo.list({ isDemo: true });
  expect(stored.map(({ trials: _t, ...s }) => s)).toEqual(
    [...data.sessions].sort((a, b) => a.startedAtUtc.localeCompare(b.startedAtUtc)).map(({ trials: _t, ...s }) => s),
  );
  expect(await experimentsRepo.get(DEMO_EXPERIMENT_ID, true)).toEqual(data.experiments[0]);
  expect((await experimentsRepo.days(DEMO_EXPERIMENT_ID, true)).map((d) => [d.date, d.adherence])).toEqual(
    data.experimentDays.map((d) => [d.date, d.adherence]),
  );
});

it('seedDemo uses the device offset and writes nothing after now', async () => {
  await seedDemo(now);
  const sessions = await sessionsRepo.list({ isDemo: true });
  expect(sessions.length).toBeGreaterThan(0);
  for (const s of sessions) {
    expect(s.utcOffsetMin).toBe(utcOffsetMinutes(now) + 0);
    expect(Date.parse(s.endedAtUtc!)).toBeLessThanOrEqual(now.getTime());
    expect(s.localDate <= today).toBe(true);
  }
  for (const l of await lifestyleRepo.list({ isDemo: true })) {
    expect(Date.parse(l.updatedAtUtc)).toBeLessThanOrEqual(now.getTime());
  }
});

it('reseeding replaces the demo set without duplicates and never touches personal rows', async () => {
  await addPersonal();
  const personalBefore = await exportAll();
  await seedDemo(now);
  const first = demoCounts();
  await seedDemo(now);
  expect(demoCounts()).toEqual(first);
  // A different anchor day replaces every demo row (no leftovers from the old dates).
  const older = records('2026-09-01');
  expect(older.sessions.length).toBeGreaterThan(100);
  await replaceDemoData(older);
  const dates = (sql.prepare('SELECT DISTINCT local_date AS d FROM assessment_sessions WHERE is_demo = 1').all() as { d: string }[])
    .map((r) => r.d);
  expect(dates.length).toBeGreaterThan(30);
  expect(dates.every((d) => d <= '2026-09-01')).toBe(true);
  expect(await lifestyleRepo.list({ isDemo: true })).toEqual(older.logs);
  expect(await exportAll()).toEqual(personalBefore);
  await sessionsRepo.deleteDemo();
  expect(demoCounts()).toEqual({ sessions: 0, logs: 0, experiments: 0, days: 0 });
  expect(await exportAll()).toEqual(personalBefore);
});

it('rolls back completely when a write fails part-way', async () => {
  await addPersonal();
  await seedDemo(now);
  const before = demoCounts();
  const personalBefore = await exportAll();
  const broken = records('2026-09-01');
  expect(broken.sessions.length).toBeGreaterThan(100);
  // The last session violates a CHECK constraint, after the delete and most inserts have run.
  const sessions = [...broken.sessions];
  sessions[sessions.length - 1] = { ...sessions[sessions.length - 1]!, status: 'not-a-status' as never };
  await expect(replaceDemoData({ ...broken, sessions })).rejects.toThrow();
  expect(demoCounts()).toEqual(before);
  expect((sql.prepare('SELECT MAX(local_date) AS d FROM assessment_sessions WHERE is_demo = 1').get() as { d: string }).d)
    .toBe(today);
  expect(await exportAll()).toEqual(personalBefore);
});

it('refuses records that are not flagged demo, before changing anything', async () => {
  await seedDemo(now);
  const before = demoCounts();
  const data = records();
  for (const bad of [
    { ...data, sessions: [{ ...data.sessions[0]!, isDemo: false }] },
    { ...data, logs: [{ ...data.logs[0]!, isDemo: false }] },
    { ...data, experiments: [{ ...data.experiments[0]!, isDemo: false }] },
    { ...data, experimentDays: [{ ...data.experimentDays[0]!, experimentId: 'personal-exp' }] },
  ]) {
    await expect(replaceDemoData(bad)).rejects.toBeInstanceOf(DemoIsolationError);
    expect(demoCounts()).toEqual(before);
  }
  expect(await exportAll()).toMatchObject({ sessions: [], lifestyleLogs: [], experiments: [] });
});

it('refuses a demo id that a personal record already uses, instead of replacing it', async () => {
  const data = records();
  const clash = data.sessions[0]!;
  await sessionsRepo.save({ ...clash, isDemo: false });
  await experimentsRepo.create({ ...data.experiments[0]!, id: 'personal-exp', isDemo: false });
  const personalBefore = await exportAll();
  await expect(replaceDemoData(data)).rejects.toBeInstanceOf(DemoIsolationError);
  expect(demoCounts().sessions).toBe(0);
  expect(await exportAll()).toEqual(personalBefore);
  expect(await sessionsRepo.get(clash.id)).toMatchObject({ id: clash.id, isDemo: false });
});
