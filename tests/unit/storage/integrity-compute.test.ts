/// <reference types="node" />
/**
 * Computing notice summaries: snapshot, delayed computation, concurrency, bounded retries and no
 * side effects (D-060, disclosure spec revision 1, R1.2; acceptance A6–A8, A11, A14–A17, A19,
 * A20, A25).
 */
import { DatabaseSync } from 'node:sqlite';

import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { measureConsistencyImpact, parseImpactSummary } from '@/features/analytics/consistencyImpact';
import { parseExport, type RestoreData } from '@/features/backup/parseExport';
import { computePendingNotices, loadIntegrityNotices } from '@/features/data/integrityNotices';
import { generateDemo } from '@/features/demo/generateDemo';
import { getDb, WIPE_ALL_SQL } from '@/services/database/db';
import { MIGRATIONS, migrate } from '@/services/database/migrations';
import { labelPreexistingSessions } from '@/services/database/provenance';
import { integrityNoticesRepo, lifestyleRepo, sessionsRepo } from '@/services/database/repositories';
import { restoreFromExport } from '@/services/database/restore';
import { serializeWrite } from '@/services/database/writeQueue';

import { consistent } from '../../helpers/consistentSessions';
import { dumpAllTables, wrapSqlite } from '../../helpers/testDb';
import { insertV7 } from '../../helpers/v7';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('@/services/database/db', () => {
  const actual = jest.requireActual<typeof import('@/services/database/db')>('@/services/database/db');
  return { ...actual, getDb: jest.fn() };
});

const NOW = '2026-12-20T10:00:00.000Z';
const LATER = '2026-12-21T10:00:00.000Z';
const demo = generateDemo('2026-12-14', 10);
const personal = (prefix: string, n = 4) => demo.sessions.slice(0, n).map((s, i) => consistent({ ...s, id: `${prefix}-${i}`, isDemo: false }));

let sql: DatabaseSync;
function use(next: DatabaseSync) {
  sql = next;
  sql.exec('PRAGMA foreign_keys = ON');
  const db = wrapSqlite(sql);
  jest.mocked(getDb).mockResolvedValue(db);
  return db;
}
afterEach(() => {
  if (sql?.isOpen) sql.close();
});
const fresh = async () => migrate(use(new DatabaseSync(':memory:')), NOW);
const rows = () => sql.prepare('SELECT * FROM integrity_notices ORDER BY id').all() as Record<string, unknown>[];
const summaryOf = (r: Record<string, unknown>) => parseImpactSummary(JSON.parse(r.summary_json as string));
function restoreData(list: ReturnType<typeof personal>): RestoreData {
  const r = parseExport(JSON.stringify({ format: 'mindindex-export', formatVersion: 1, sessions: list }));
  if (!r.ok) throw new Error(r.error);
  return r.data;
}
/** One record with a scoring version this app cannot check (`not_verifiable`/`version`). */
const withUnknownVersion = (prefix: string) => personal(prefix).map((s, i) => (i === 0 ? { ...s, scoringVersion: 'score-9.0.0' } : s));
const wipe = () => serializeWrite(async () => {
  const db = await getDb();
  await db.withTransactionAsync(() => db.execAsync(WIPE_ALL_SQL));
});

describe('summaries of the event dataset', () => {
  it('A8, A6: a restore is summarised on its own data, unknown-version records counted', async () => {
    await fresh();
    await restoreFromExport(restoreData(withUnknownVersion('a')), NOW);
    await computePendingNotices(LATER);
    const [r] = rows();
    expect(r).toMatchObject({ computed_at_utc: LATER, occurred_at_utc: NOW, attempts: 1 });
    expect(summaryOf(r!)).toMatchObject({ status: 'determined', basis: 'full', eventDate: '2026-12-20', event: { total: 4, qualified: 3, excluded: 1, version: 1 } });
  });

  it('A20, A7: a direct 7 → 8 → 9 upgrade is summarised; inconsistent records are counted', async () => {
    const db = use(new DatabaseSync(':memory:'));
    for (const statement of MIGRATIONS.slice(0, 7)) sql.exec(statement);
    sql.exec('PRAGMA user_version = 7');
    const [first, ...others] = personal('p');
    insertV7(sql, { ...first!, metrics: { ...first!.metrics, rt_median_ms: 999 } });
    for (const s of others) insertV7(sql, s);
    await migrate(db, NOW);
    await computePendingNotices(NOW);
    expect(summaryOf(rows()[0]!)).toMatchObject({ status: 'determined', basis: 'full', event: { total: 4, excluded: 1, mismatch: 1 } });
  });

  it('A19: a migration notice without attribution is undetermined, whatever the current data', async () => {
    const db = use(new DatabaseSync(':memory:'));
    for (const statement of MIGRATIONS.slice(0, 7)) sql.exec(statement);
    sql.exec('PRAGMA user_version = 7');
    for (const s of personal('p')) insertV7(sql, s);
    sql.exec(MIGRATIONS[7]!);
    await labelPreexistingSessions(db, NOW);
    sql.exec('PRAGMA user_version = 8');
    await migrate(db, LATER);
    await computePendingNotices(LATER);
    expect(summaryOf(rows()[0]!)).toEqual({ v: 1, status: 'undetermined', reason: 'attribution', eventDate: '2026-12-20' });
  });
});

describe('delayed computation (A15, A16)', () => {
  it('A15: a new session before the computation makes the event effect undetermined, with the event counts kept', async () => {
    await fresh();
    await restoreFromExport(restoreData(withUnknownVersion('a')), NOW);
    await sessionsRepo.save(personal('new', 1)[0]!);
    await computePendingNotices(LATER);
    expect(summaryOf(rows()[0]!)).toEqual({
      v: 1, status: 'undetermined', reason: 'changed_since_event', eventDate: '2026-12-20',
      event: { total: 4, qualified: 3, excluded: 1, version: 1, malformed: 0, mismatch: 0 },
    });
  });

  it('A16: a lifestyle-log change before the computation has the same effect', async () => {
    await fresh();
    await restoreFromExport(restoreData(withUnknownVersion('a')), NOW);
    await lifestyleRepo.upsert({ ...demo.logs[0]!, isDemo: false });
    await computePendingNotices(LATER);
    expect(summaryOf(rows()[0]!)).toMatchObject({ status: 'undetermined', reason: 'changed_since_event' });
  });

  it('with nothing excluded at the event, a delayed computation still establishes zero effect', async () => {
    await fresh();
    await restoreFromExport(restoreData(personal('a')), NOW);
    await sessionsRepo.save(personal('new', 1)[0]!);
    await computePendingNotices(LATER);
    expect(summaryOf(rows()[0]!)).toMatchObject({ status: 'determined', basis: 'no_excluded_at_event', event: { excluded: 0 }, task: { lost: 0, displayedChanged: 0 } });
  });
});

describe('concurrency (A11, A17)', () => {
  it('A17: computations overlapping consecutive restores bind each summary to its own notice', async () => {
    await fresh();
    // Queued in this order: restore A, compute, restore B, compute.
    await Promise.all([
      restoreFromExport(restoreData(withUnknownVersion('a')), NOW),
      computePendingNotices(NOW),
      restoreFromExport(restoreData(personal('b', 3)), NOW),
      computePendingNotices(LATER),
    ]);
    const all = rows();
    expect(all).toHaveLength(1);
    expect(summaryOf(all[0]!)).toMatchObject({ status: 'determined', basis: 'full', event: { total: 3, excluded: 0 } });
    expect(all[0]!.computed_at_utc).toBe(LATER);
  });

  it('A11: delete-all queued with a pending computation leaves no notice, in either order', async () => {
    for (const order of ['compute-first', 'wipe-first'] as const) {
      await fresh();
      await restoreFromExport(restoreData(withUnknownVersion('a')), NOW);
      await (order === 'compute-first' ? Promise.all([computePendingNotices(NOW), wipe()]) : Promise.all([wipe(), computePendingNotices(NOW)]));
      expect(rows()).toEqual([]);
      sql.close();
    }
  });
});

describe('bounded retries (A25)', () => {
  it('a failing computation is retried at most three times, then recorded as failed', async () => {
    await fresh();
    await restoreFromExport(restoreData(personal('a')), NOW);
    const failing = () => {
      throw new Error('boom');
    };
    for (let i = 1; i <= 3; i++) {
      await computePendingNotices(NOW, failing);
      expect(rows()[0]).toMatchObject({ attempts: i, summary_json: null });
    }
    await computePendingNotices(LATER, failing);
    expect(rows()[0]).toMatchObject({ attempts: 3, computed_at_utc: LATER });
    expect(summaryOf(rows()[0]!)).toEqual({ v: 1, status: 'undetermined', reason: 'failed', eventDate: '2026-12-20' });
    await computePendingNotices(LATER, failing);
    expect(rows()[0]).toMatchObject({ attempts: 3 });
  });
});

describe('no side effects (A14)', () => {
  it('computing and acknowledging change nothing but the notice row', async () => {
    await fresh();
    await restoreFromExport(restoreData(withUnknownVersion('a')), NOW);
    await sessionsRepo.save({ ...demo.sessions[0]!, isDemo: true });
    const others = () => {
      const d = dumpAllTables(sql);
      delete d.integrity_notices;
      return d;
    };
    const before = others();
    const analytics = buildAnalytics(await sessionsRepo.list({ isDemo: false }), '2026-12-20', []);
    await computePendingNotices(LATER);
    await integrityNoticesRepo.acknowledge(rows()[0]!.id as number, LATER);
    expect(others()).toEqual(before);
    expect(buildAnalytics(await sessionsRepo.list({ isDemo: false }), '2026-12-20', [])).toEqual(analytics);
    expect(rows()[0]).toMatchObject({ acknowledged_at_utc: LATER });
  });

  it('the summary equals the pure measurement of the same data', async () => {
    await fresh();
    await restoreFromExport(restoreData(withUnknownVersion('a')), NOW);
    await computePendingNotices(LATER);
    const expected = measureConsistencyImpact({ sessions: await sessionsRepo.list({ isDemo: false }), logs: [], recalibrations: [], eventDate: '2026-12-20' });
    expect(summaryOf(rows()[0]!)).toEqual(expected);
  });
});

describe('loading notices for display', () => {
  it('A12: demo mode reads and computes nothing; personal mode computes pending summaries first', async () => {
    await fresh();
    await restoreFromExport(restoreData(withUnknownVersion('d')), NOW);
    const before = dumpAllTables(sql);
    expect(await loadIntegrityNotices(true, LATER)).toEqual([]);
    expect(dumpAllTables(sql)).toEqual(before);
    expect(rows()[0]).toMatchObject({ summary_json: null, attempts: 0 });

    const shown = await loadIntegrityNotices(false, LATER);
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({ kind: 'restore', computedAtUtc: LATER, summary: { status: 'determined', basis: 'full' } });
  });
});

