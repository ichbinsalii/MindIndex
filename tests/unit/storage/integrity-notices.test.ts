/// <reference types="node" />
/**
 * Schema 9 integrity notices: event identity, attribution, restore, delete-all and stale writes
 * (D-060, docs/PHASE5_MIGRATION_DISCLOSURE.md revision 1, R1.1–R1.2; acceptance A8–A11, A17–A20).
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { SCORING_VERSION } from '@/core/scoring-engine';
import { parseExport, type RestoreData } from '@/features/backup/parseExport';
import { generateDemo } from '@/features/demo/generateDemo';
import { getDb, WIPE_ALL_SQL } from '@/services/database/db';
import { datasetFingerprint, MIGRATION_NOTICE_KEY, recordMigrationNotice, writeNoticeSummary } from '@/services/database/integrity';
import { MIGRATIONS, SCHEMA_VERSION, migrate } from '@/services/database/migrations';
import { labelPreexistingSessions } from '@/services/database/provenance';
import { exportAll, integrityNoticesRepo, lifestyleRepo, sessionsRepo } from '@/services/database/repositories';
import { RestoreRejectedError, restoreFromExport } from '@/services/database/restore';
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
const demo = generateDemo('2026-12-14', 10);
const personal = (prefix: string, n = 4) => demo.sessions.slice(0, n).map((s, i) => consistent({ ...s, id: `${prefix}-${i}`, isDemo: false }));

let sql: DatabaseSync;
let dbFile: string | null = null;
function use(next: DatabaseSync) {
  sql = next;
  sql.exec('PRAGMA foreign_keys = ON');
  const db = wrapSqlite(sql);
  jest.mocked(getDb).mockResolvedValue(db);
  return db;
}
afterEach(() => {
  if (sql?.isOpen) sql.close();
  if (dbFile) fs.rmSync(path.dirname(dbFile), { recursive: true, force: true });
  dbFile = null;
});

function atV7() {
  const db = use(new DatabaseSync(':memory:'));
  for (const statement of MIGRATIONS.slice(0, 7)) sql.exec(statement);
  sql.exec('PRAGMA user_version = 7');
  return db;
}
const notices = () => sql.prepare('SELECT * FROM integrity_notices ORDER BY id').all() as Record<string, unknown>[];
function restoreData(list = personal('f')): RestoreData {
  const r = parseExport(JSON.stringify({ format: 'mindindex-export', formatVersion: 1, sessions: list }));
  if (!r.ok) throw new Error(r.error);
  return r.data;
}

describe('schema 9 migration attribution (M2; A19, A20)', () => {
  it('schema 9 is additive: one new table', () => {
    expect(SCHEMA_VERSION).toBe(9);
    expect(MIGRATIONS[8]).toMatch(/^\s*CREATE TABLE integrity_notices/);
    expect(MIGRATIONS[8]!.match(/CREATE TABLE|ALTER TABLE|DROP|UPDATE|DELETE/g)).toEqual(['CREATE TABLE']);
  });

  it('7 → 8 → 9 in one call: established, with the labelled dataset fingerprint and counts; idempotent (A20)', async () => {
    const db = atV7();
    for (const s of personal('p')) insertV7(sql, s);
    insertV7(sql, { ...personal('x', 1)[0]!, id: 'p-altered', metrics: { ...personal('x', 1)[0]!.metrics, rt_median_ms: 999 } });
    insertV7(sql, { ...demo.sessions[0]!, isDemo: true });
    await migrate(db, NOW);
    const [n, ...rest] = notices();
    expect(rest).toEqual([]);
    expect(n).toMatchObject({ event_key: MIGRATION_NOTICE_KEY, kind: 'migration', occurred_at_utc: NOW, scoring_version: SCORING_VERSION, attribution: 'established', summary_json: null, attempts: 0, acknowledged_at_utc: null });
    expect(n!.event_fingerprint).toBe(await datasetFingerprint(db));
    expect(JSON.parse(n!.event_counts_json as string)).toEqual({ total: 5, qualified: 4, excluded: 1, version: 0, malformed: 0, mismatch: 1 });
    const before = dumpAllTables(sql);
    await migrate(db, '2026-12-21T10:00:00.000Z');
    // Re-running the step-9 data step inserts nothing (fixed event key, INSERT OR IGNORE).
    await recordMigrationNotice(db, 7);
    await recordMigrationNotice(db, 8);
    expect(dumpAllTables(sql)).toEqual(before);
  });

  it('an installation already at schema 8 gets attribution unknown: no fingerprint, no counts', async () => {
    const db = atV7();
    for (const s of personal('p')) insertV7(sql, s);
    sql.exec(MIGRATIONS[7]!);
    await labelPreexistingSessions(db, NOW);
    sql.exec('PRAGMA user_version = 8');
    await migrate(db, '2026-12-22T10:00:00.000Z');
    expect(notices()).toMatchObject([{ event_key: MIGRATION_NOTICE_KEY, attribution: 'unknown', event_fingerprint: null, event_counts_json: null, occurred_at_utc: NOW }]);
  });

  it('a schema-8 history whose data was replaced before schema 9 is never attributed to the new data (A19)', async () => {
    const db = atV7();
    for (const s of personal('p')) insertV7(sql, s);
    sql.exec(MIGRATIONS[7]!);
    await labelPreexistingSessions(db, NOW);
    sql.exec('PRAGMA user_version = 8');
    // A schema-8 restore replaced the personal sessions; migration_events was kept.
    sql.exec("DELETE FROM assessment_trials; DELETE FROM assessment_sessions WHERE is_demo = 0;");
    for (const s of personal('r')) insertV7(sql, s);
    sql.exec("UPDATE assessment_sessions SET provenance = 'restored', consistency = 'consistent' WHERE is_demo = 0");
    await migrate(db, '2026-12-22T10:00:00.000Z');
    expect(notices()).toMatchObject([{ attribution: 'unknown', event_fingerprint: null, event_counts_json: null }]);
  });

  it('a schema-8 history wiped before schema 9 creates no notice; an empty migration creates none', async () => {
    const db = atV7();
    for (const s of personal('p')) insertV7(sql, s);
    sql.exec(MIGRATIONS[7]!);
    await labelPreexistingSessions(db, NOW);
    sql.exec('PRAGMA user_version = 8');
    sql.exec('DELETE FROM assessment_trials; DELETE FROM assessment_sessions; DELETE FROM migration_events;');
    await migrate(db, NOW);
    expect(notices()).toEqual([]);
    sql.close();
    await migrate(use(new DatabaseSync(':memory:')), NOW);
    expect(notices()).toEqual([]);
  });
});

describe('restore notices (A8, A9, A17, A18)', () => {
  beforeEach(async () => {
    await migrate(use(new DatabaseSync(':memory:')), NOW);
  });
  const addMigrationNotice = () =>
    sql.exec(`INSERT INTO integrity_notices (event_key, kind, occurred_at_utc, scoring_version, attribution, event_fingerprint, event_counts_json, acknowledged_at_utc)
      VALUES ('${MIGRATION_NOTICE_KEY}', 'migration', '2026-12-01T09:00:00Z', 'score-1.7.0', 'established', 'fp', '{}', '2026-12-02T09:00:00Z')`);

  it('a successful restore replaces active notices with one established restore notice; migration history stays (A8)', async () => {
    addMigrationNotice();
    const history = sql.prepare('SELECT * FROM migration_events').all();
    await sessionsRepo.save({ ...demo.sessions[0]!, isDemo: true });
    const db = await getDb();
    await restoreFromExport(restoreData(), NOW);
    const [n, ...rest] = notices();
    expect(rest).toEqual([]);
    expect(n).toMatchObject({ event_key: null, kind: 'restore', occurred_at_utc: NOW, attribution: 'established', summary_json: null, acknowledged_at_utc: null });
    expect(n!.event_fingerprint).toBe(await datasetFingerprint(db));
    // Demo rows are never counted.
    expect(JSON.parse(n!.event_counts_json as string)).toEqual({ total: 4, qualified: 4, excluded: 0, version: 0, malformed: 0, mismatch: 0 });
    expect(sql.prepare('SELECT * FROM migration_events').all()).toEqual(history);
  });

  it('consecutive restores with identical timestamps have distinct ids; only the latest remains (A18)', async () => {
    await restoreFromExport(restoreData(personal('a')), NOW);
    const first = notices()[0]!.id as number;
    await restoreFromExport(restoreData(personal('b')), NOW);
    const all = notices();
    expect(all).toHaveLength(1);
    expect(all[0]!.id as number).toBeGreaterThan(first);
  });

  it('a stale summary write for a replaced notice changes nothing (A17)', async () => {
    await restoreFromExport(restoreData(personal('a')), NOW);
    const stale = notices()[0]!.id as number;
    await restoreFromExport(restoreData(personal('b')), NOW);
    const before = notices();
    expect(await writeNoticeSummary(await getDb(), stale, { v: 1, status: 'determined' }, NOW)).toBe(0);
    expect(notices()).toEqual(before);
  });

  it('a rejected restore after acknowledgement keeps every table, the acknowledgement included (A9)', async () => {
    await restoreFromExport(restoreData(personal('a')), NOW);
    await integrityNoticesRepo.acknowledge(notices()[0]!.id as number, '2026-12-20T11:00:00.000Z');
    const before = dumpAllTables(sql);
    const bad = restoreData(personal('b'));
    const altered: RestoreData = { ...bad, sessions: bad.sessions.map((s, i) => (i === 1 ? { ...s, metrics: { ...s.metrics, rt_median_ms: 1 } } : s)) };
    await expect(restoreFromExport(altered, NOW)).rejects.toBeInstanceOf(RestoreRejectedError);
    expect(dumpAllTables(sql)).toEqual(before);
    expect(notices()[0]!.acknowledged_at_utc).toBe('2026-12-20T11:00:00.000Z');
  });

  it('an interrupted restore rolls back: notices and data unchanged (A9)', async () => {
    await restoreFromExport(restoreData(personal('a')), NOW);
    const before = dumpAllTables(sql);
    const data = restoreData(personal('b'));
    // A day of an experiment that does not exist fails on the foreign key inside the transaction.
    const broken: RestoreData = { ...data, experimentDays: [{ experimentId: 'missing', date: '2026-12-10', adherence: 'yes', updatedAtUtc: NOW }] };
    await expect(restoreFromExport(broken, NOW)).rejects.toThrow();
    expect(dumpAllTables(sql)).toEqual(before);
  });

  it('notices are never exported', async () => {
    await restoreFromExport(restoreData(), NOW);
    expect(JSON.stringify(Object.keys(await exportAll()))).not.toMatch(/notice/i);
  });
});

/** Delete-all exactly as the app runs it: its SQL, in one transaction, through the write queue. */
const wipe = () => serializeWrite(async () => {
  const db = await getDb();
  await db.withTransactionAsync(() => db.execAsync(WIPE_ALL_SQL));
});

describe('delete-all and stale writes (A11)', () => {
  it('delete-all removes every notice; a later summary or acknowledgement resurrects nothing', async () => {
    await migrate(use(new DatabaseSync(':memory:')), NOW);
    await restoreFromExport(restoreData(), NOW);
    const id = notices()[0]!.id as number;
    await wipe();
    expect(notices()).toEqual([]);
    expect(await writeNoticeSummary(await getDb(), id, { v: 1, status: 'determined' }, NOW)).toBe(0);
    await integrityNoticesRepo.acknowledge(id, NOW);
    expect(notices()).toEqual([]);
    // A new event after delete-all never reuses the old id.
    await restoreFromExport(restoreData(), NOW);
    expect(notices()[0]!.id as number).toBeGreaterThan(id);
  });
});

describe('acknowledgement persists across a restart (A10)', () => {
  it('survives closing and reopening the database file', async () => {
    dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mi-notices-')), 'db.sqlite');
    await migrate(use(new DatabaseSync(dbFile)), NOW);
    await restoreFromExport(restoreData(), NOW);
    const id = notices()[0]!.id as number;
    await integrityNoticesRepo.acknowledge(id, '2026-12-20T11:00:00.000Z');
    sql.close();
    await migrate(use(new DatabaseSync(dbFile)), '2026-12-21T09:00:00.000Z');
    const [n] = await integrityNoticesRepo.list();
    expect(n).toMatchObject({ id, kind: 'restore', acknowledgedAtUtc: '2026-12-20T11:00:00.000Z' });
    expect(await lifestyleRepo.list({ isDemo: false })).toEqual([]);
  });
});
