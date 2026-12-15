/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { MAX_IMPORT_BYTES, parseExport, type RestoreData } from '@/features/backup/parseExport';
import { generateDemo } from '@/features/demo/generateDemo';
import { getDb } from '@/services/database/db';
import { migrate } from '@/services/database/migrations';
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
import { RestoreConflictError, currentDataSummary, restoreFromExport } from '@/services/database/restore';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

const date = '2026-12-14';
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
  await migrate(db);
});
afterEach(() => sql.close());

/** Personal records of every kind, plus one demo session and a consent record. */
async function seed() {
  const demo = generateDemo(date, 14);
  for (const s of demo.sessions.slice(0, 8)) await sessionsRepo.save({ ...s, id: `p-${s.id}`, isDemo: false });
  await sessionsRepo.save({ ...demo.sessions[0]!, isDemo: true });
  for (const l of demo.logs.slice(0, 5)) await lifestyleRepo.upsert({ ...l, isDemo: false });
  await lifestyleRepo.upsert({ ...demo.logs[0]!, isDemo: true, sleepHours: 3 });
  await experimentsRepo.create({
    id: 'exp-1', kind: 'more_reading', durationDays: 14, referenceStart: '2026-12-01', startDate: '2026-12-08',
    endDate: '2026-12-21', status: 'active', createdAtUtc: '2026-12-01T08:00:00Z', endedAtUtc: null,
    ifThenPlan: 'If I finish dinner, then I read.', setupDone: ['a', 'c'], isDemo: false,
  });
  await experimentsRepo.setDay('exp-1', '2026-12-09', 'partly', '2026-12-09T20:00:00Z');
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

describe('restore from file', () => {
  it('restores every personal record exactly, keeps demo data and consent records', async () => {
    await seed();
    const before = await exportAll();
    const file = await fileFrom();

    // The device has moved on: different personal data, and the original is gone.
    await sessionsRepo.save({ ...generateDemo(date, 3).sessions[0]!, id: 'later', isDemo: false });
    await lifestyleRepo.upsert({ ...generateDemo(date, 3).logs[0]!, localDate: '2026-12-15', isDemo: false });
    await questionRepo.set(null);

    await restoreFromExport(parsed(file));
    const after = await exportAll();
    expect(after).toEqual(before);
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

describe('experiment plan', () => {
  it('stores the plan and set-up steps, and lets steps be ticked later', async () => {
    await seed();
    expect(await experimentsRepo.get('exp-1', false)).toMatchObject({ ifThenPlan: 'If I finish dinner, then I read.', setupDone: ['a', 'c'] });
    await experimentsRepo.setPlan('exp-1', 'If I finish dinner, then I read.', ['a', 'b', 'c']);
    expect((await experimentsRepo.get('exp-1', false))?.setupDone).toEqual(['a', 'b', 'c']);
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
    });
  });

  it('reads an older file without schemaVersion or check-in ratings', () => {
    const log = { ...generateDemo(date, 3).logs[0]!, isDemo: false } as Record<string, unknown>;
    delete log.mood;
    delete log.energy;
    delete log.focus;
    const r = parseExport(JSON.stringify({ format: 'mindindex-export', formatVersion: 1, lifestyleLogs: [log] }));
    expect(r.ok && r.data.lifestyleLogs[0]).toMatchObject({ mood: null, energy: null, focus: null });
  });

  it('rejects files that are not a valid personal export', () => {
    const base = { format: 'mindindex-export', formatVersion: 1 };
    const log = { ...generateDemo(date, 3).logs[0]!, isDemo: false };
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
    expect(err({ ...base, formatVersion: 2 })).toBe('newer_version');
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
