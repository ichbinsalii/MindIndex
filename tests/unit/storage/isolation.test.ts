/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { generateDemo } from '@/features/demo/generateDemo';
import { getDb } from '@/services/database/db';
import { migrate } from '@/services/database/migrations';
import { exportAll, lifestyleRepo, questionRepo, runChecksRepo, sessionsRepo } from '@/services/database/repositories';
import { storedPlans } from '../../helpers/storedPlans';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

/** Real SQL, ephemeral synthetic records. Encryption is tested separately against SQLCipher. */
it('scopes direct reads and export to the intended dataset and preserves personal rows when demo is refreshed', async () => {
  const sql = new DatabaseSync(':memory:');
  const db = {
    execAsync: async (statement: string) => sql.exec(statement),
    getFirstAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).get(...params) ?? null,
    getAllAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).all(...params),
    runAsync: async (statement: string, ...params: SQLInputValue[]) => sql.prepare(statement).run(...params),
    withTransactionAsync: async (fn: () => Promise<void>) => {
      sql.exec('BEGIN');
      try { await fn(); sql.exec('COMMIT'); }
      catch (e) { sql.exec('ROLLBACK'); throw e; }
    },
    prepareAsync: async (statement: string) => {
      const stmt = sql.prepare(statement);
      return { executeAsync: async (...p: SQLInputValue[]) => stmt.run(...p), finalizeAsync: async () => {} };
    },
  } as unknown as SQLiteDatabase;
  jest.mocked(getDb).mockResolvedValue(db);
  try {
    sql.exec('PRAGMA foreign_keys = ON');
    await migrate(db);
    await migrate(db);
    const date = '2026-12-14';
    const fixture = generateDemo(date);
    for (const isDemo of [true, false]) {
      const id = isDemo ? 'sample' : 'personal';
      await sessionsRepo.save({ ...fixture.sessions[0]!, id, batteryId: id, isDemo });
      await lifestyleRepo.upsert({ ...fixture.logs[0]!, isDemo, sleepHours: isDemo ? 5 : 8 });
      await runChecksRepo.save({ batteryId: id, localDate: date, focus: 'some', setting: null, createdAtUtc: date, isDemo });
      await storedPlans.create({
        id, kind: 'more_reading', durationDays: 14, referenceStart: date, startDate: date, endDate: '2026-12-27',
        status: 'active', createdAtUtc: date, endedAtUtc: null, ifThenPlan: null, setupDone: [], isDemo,
      });
      await storedPlans.setDay(id, date, 'yes', date);
      expect(await storedPlans.get(id, !isDemo)).toBeNull();
      expect(await storedPlans.days(id, !isDemo)).toEqual([]);
      expect(await storedPlans.get(id, isDemo)).toMatchObject({ id, isDemo });
      expect(await storedPlans.days(id, isDemo)).toHaveLength(1);
    }
    expect(await sessionsRepo.get('sample')).toBeNull();
    expect(await sessionsRepo.byBattery('sample')).toEqual([]);
    expect(await runChecksRepo.get('sample')).toBeNull();
    expect(await sessionsRepo.get('personal')).toMatchObject({ isDemo: false });
    expect(await sessionsRepo.byBattery('personal')).toHaveLength(1);
    expect(await runChecksRepo.get('personal')).toMatchObject({ setting: null, focus: 'some' });
    expect(await questionRepo.get()).toBeNull();
    await questionRepo.set('sleep');
    await questionRepo.set('video');
    expect(await questionRepo.get()).toBe('video');
    const personal = await exportAll();
    expect(personal.researchQuestion).toBe('video');
    expect(personal).toMatchObject({
      sessions: [{ id: 'personal' }], experiments: [{ id: 'personal' }],
      runChecks: [{ batteryId: 'personal' }], lifestyleLogs: [{ sleepHours: 8 }],
    });
    expect(personal.experimentDays).toHaveLength(1);
    await sessionsRepo.deleteDemo();
    expect(await sessionsRepo.countDemo()).toBe(0);
    expect(await exportAll()).toEqual(personal);
    await questionRepo.set(null);
    expect(await questionRepo.get()).toBeNull();
    expect(await sessionsRepo.byBattery('personal')).toHaveLength(1);
  } finally {
    sql.close();
  }
});
