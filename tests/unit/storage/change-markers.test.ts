/** A marker can be set and taken back only on its own day (D-073), on a real SQLite database. */
import { DatabaseSync } from 'node:sqlite';

import { markerPeriods, type ExperimentRecord } from '@/core/experiments';
import { CHANGE_KINDS } from '@/features/changes/kinds';
import { getDb } from '@/services/database/db';
import { migrate } from '@/services/database/migrations';
import { experimentsRepo } from '@/services/database/repositories';

import { storedPlans } from '../../helpers/storedPlans';
import { wrapSqlite } from '../../helpers/testDb';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

const today = '2026-12-14';
const marker = (id: string, date: string, over: Partial<ExperimentRecord> = {}): ExperimentRecord => ({
  id, kind: 'less_short_video', ...markerPeriods(date), status: 'active', createdAtUtc: `${date}T09:00:00.000Z`,
  endedAtUtc: null, ifThenPlan: null, setupDone: [], isDemo: false, ...over,
});
const mark = (e: ExperimentRecord) => experimentsRepo.mark(e, CHANGE_KINDS.map((x) => x.kind));
const ids = async (isDemo = false) => (await experimentsRepo.list({ isDemo })).map((e) => e.id).sort();

let sql: DatabaseSync;
beforeEach(async () => {
  sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  const db = wrapSqlite(sql);
  jest.mocked(getDb).mockResolvedValue(db);
  await migrate(db);
});
afterEach(() => sql.close());

it('stores a marker unchanged and refuses a second one on the same day, also when pressed twice', async () => {
  const [first, second] = await Promise.all([
    mark(marker('a', today)), mark(marker('b', today, { kind: 'more_reading' })),
  ]);
  expect([first, second]).toEqual([true, false]);
  expect(await experimentsRepo.list({ isDemo: false })).toEqual([marker('a', today)]);
  expect(await mark(marker('c', '2026-12-15'))).toBe(true);
  expect(await ids()).toEqual(['a', 'c']);
});

it('is not blocked by sample data or by a plan that was stopped', async () => {
  await storedPlans.create(marker('demo', today, { isDemo: true }));
  await storedPlans.create(marker('stopped', today, { status: 'cancelled', endedAtUtc: '2026-12-10T09:00:00.000Z' }));
  expect(await mark(marker('a', today))).toBe(true);
});

it('is not blocked by a record whose habit this version cannot show', async () => {
  await storedPlans.create(marker('newer', today, { kind: 'something_newer' }));
  expect(await mark(marker('a', today))).toBe(true);
  expect(await ids()).toEqual(['a', 'newer']);
});

it('takes back only a personal marker whose day has not passed', async () => {
  await storedPlans.create(marker('demo', today, { isDemo: true }));
  await storedPlans.create(marker('yesterday', '2026-12-13'));
  await storedPlans.setDay('yesterday', '2026-12-13', 'yes', '2026-12-13T20:00:00Z');
  await mark(marker('now', today));
  for (const id of ['demo', 'yesterday', 'now', 'missing']) await experimentsRepo.takeBack(id, today);
  expect(await ids()).toEqual(['yesterday']);
  expect(await ids(true)).toEqual(['demo']);
  expect(await storedPlans.days('yesterday', false)).toHaveLength(1);
});
