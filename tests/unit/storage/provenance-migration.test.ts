/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { computeSessionMetrics, SCORING_VERSION } from '@/core/scoring-engine';
import type { SessionStatus, TrialRecord } from '@/core/assessment-engine/types';
import { getDb } from '@/services/database/db';
import { MIGRATIONS, SCHEMA_VERSION, migrate } from '@/services/database/migrations';
import { PROVENANCE_MIGRATION_KIND } from '@/services/database/provenance';
import { sessionsRepo, type StoredSession } from '@/services/database/repositories';

import { RECORDED_RUNS, type RecordedRun } from '../../helpers/recordedRuns';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

let sql: DatabaseSync;
const NOW = '2026-12-20T10:00:00.000Z';

function wrap(): SQLiteDatabase {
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
  return db;
}

/** A database at schema v7, as every installed app has it before P0-4. */
function openV7(): SQLiteDatabase {
  sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  for (const statement of MIGRATIONS.slice(0, 7)) sql.exec(statement);
  sql.exec('PRAGMA user_version = 7');
  return wrap();
}
afterEach(() => sql.close());

const run = (name: string) => RECORDED_RUNS.find((r) => r.name === name) as RecordedRun;

/** Inserts a v7 row exactly as the pre-P0-4 writeSession did (old column set only). */
function insertV7(id: string, r: RecordedRun, over: Partial<{ scoringVersion: string; metricsJson: string; isDemo: number; trials: TrialRecord[] }> = {}) {
  const res = computeSessionMetrics({ assessmentId: r.assessmentId, trials: r.trials, timeLimitMs: r.timeLimitMs, timing: r.timing, interruptionCount: r.interruptionCount, status: r.outcome });
  const status: SessionStatus = r.outcome === 'completed' ? (res.validity.valid ? 'completed' : 'invalid') : r.outcome;
  sql.prepare(
    `INSERT INTO assessment_sessions (id, assessment_id, assessment_version, variant, mode, battery_id, seed, started_at_utc, ended_at_utc,
      local_date, utc_offset_min, local_hour, device_json, status, invalid_reasons_json, interruption_count, timing_json, metrics_json,
      quality, scoring_version, time_limit_ms, is_demo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    id, r.assessmentId, '1.0.0', 'standard', 'daily', null, 7, '2026-12-01T09:00:00.000Z', '2026-12-01T09:01:00.000Z',
    '2026-12-01', 180, 9, JSON.stringify({ platform: 'ios', osVersion: '18', model: null, deviceClass: 'phone', installId: 'x' }),
    status, JSON.stringify(res.validity.reasons), r.interruptionCount, JSON.stringify(r.timing),
    over.metricsJson ?? JSON.stringify(res.metrics), status === 'completed' ? res.quality : 'invalid',
    over.scoringVersion ?? 'score-1.6.0', r.timeLimitMs, over.isDemo ?? 0,
  );
  const ins = sql.prepare(
    'INSERT INTO assessment_trials (session_id, idx, practice, stimulus, expects_response, response, onset_ms, response_ms, rt_ms, outcome, flags_json) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
  );
  for (const t of over.trials ?? r.trials) {
    ins.run(id, t.index, t.practice ? 1 : 0, t.stimulus, t.expectsResponse === null ? null : t.expectsResponse ? 1 : 0, t.response, t.onsetMs, t.responseMs, t.rtMs, t.outcome, JSON.stringify(t.flags));
  }
}

const OLD_COLUMNS = `id, assessment_id, assessment_version, variant, mode, battery_id, seed, started_at_utc, ended_at_utc, local_date,
  utc_offset_min, local_hour, device_json, status, invalid_reasons_json, interruption_count, timing_json, metrics_json, quality,
  scoring_version, time_limit_ms, is_demo`;
const snapshot = () => ({
  sessions: sql.prepare(`SELECT ${OLD_COLUMNS} FROM assessment_sessions ORDER BY id`).all(),
  trials: sql.prepare('SELECT * FROM assessment_trials ORDER BY session_id, idx').all(),
});
const labels = () =>
  Object.fromEntries(
    (sql.prepare('SELECT id, provenance, consistency, consistency_reason FROM assessment_sessions ORDER BY id').all() as { id: string }[]).map(({ id, ...rest }) => [id, rest]),
  );
const events = () => sql.prepare('SELECT * FROM migration_events').all();

function seedMixed() {
  insertV7('a-consistent', run('rt-usable'));
  insertV7('b-old-version-consistent', run('att-usable'), { scoringVersion: 'score-1.2.0' });
  insertV7('c-invalid-consistent', run('sym-invalid-errors'));
  insertV7('d-tampered', run('wm-usable'), { metricsJson: JSON.stringify({ ...computeSessionMetrics({ assessmentId: 'working_memory_nback', trials: run('wm-usable').trials, timeLimitMs: null, timing: run('wm-usable').timing, interruptionCount: 0, status: 'completed' }).metrics, nback_accuracy: 0.99 }) });
  insertV7('e-unknown-version', run('rt-usable'), { scoringVersion: 'score-0.9.0' });
  insertV7('f-malformed-json', run('rt-usable'), { metricsJson: '{"rt_median_ms": 300,' });
  insertV7('g-no-trials', run('rt-usable'), { trials: [] });
  insertV7('h-demo', run('rt-usable'), { isDemo: 1, trials: [] });
}

describe('schema v8: provenance and consistency migration (P0-4)', () => {
  it('labels every pre-existing personal session unknown, with its consistency, and leaves demo rows unlabelled', async () => {
    const db = openV7();
    seedMixed();
    await migrate(db, NOW);
    expect(sql.prepare('PRAGMA user_version').get()).toMatchObject({ user_version: SCHEMA_VERSION });
    expect(labels()).toEqual({
      'a-consistent': { provenance: 'unknown', consistency: 'consistent', consistency_reason: null },
      'b-old-version-consistent': { provenance: 'unknown', consistency: 'consistent', consistency_reason: null },
      'c-invalid-consistent': { provenance: 'unknown', consistency: 'consistent', consistency_reason: null },
      'd-tampered': { provenance: 'unknown', consistency: 'inconsistent', consistency_reason: 'mismatch' },
      'e-unknown-version': { provenance: 'unknown', consistency: 'not_verifiable', consistency_reason: 'version' },
      'f-malformed-json': { provenance: 'unknown', consistency: 'not_verifiable', consistency_reason: 'malformed' },
      'g-no-trials': { provenance: 'unknown', consistency: 'not_verifiable', consistency_reason: 'malformed' },
      'h-demo': { provenance: null, consistency: null, consistency_reason: null },
    });
  });

  it('rewrites no stored value and deletes nothing (C1)', async () => {
    const db = openV7();
    seedMixed();
    const before = snapshot();
    await migrate(db, NOW);
    expect(snapshot()).toEqual(before);
  });

  it('writes one dated migration event with the counts', async () => {
    const db = openV7();
    seedMixed();
    await migrate(db, NOW);
    expect(events()).toEqual([{
      kind: PROVENANCE_MIGRATION_KIND, schema_version: 8, scoring_version: SCORING_VERSION, occurred_at_utc: NOW,
      counts_json: JSON.stringify({ unknown: 7, consistent: 3, not_verifiable: 3, inconsistent: 1 }),
    }]);
  });

  it('is idempotent: a second run changes nothing', async () => {
    const db = openV7();
    seedMixed();
    await migrate(db, NOW);
    const once = { s: snapshot(), l: labels(), e: events() };
    await migrate(db, '2027-01-01T00:00:00.000Z');
    expect({ s: snapshot(), l: labels(), e: events() }).toEqual(once);
  });

  it('is atomic: a failure part-way leaves schema v7 and every row untouched, and a retry succeeds', async () => {
    const db = openV7();
    seedMixed();
    const before = snapshot();
    // Fail while labelling the fifth row, after four rows were already labelled in the transaction.
    const failing = jest.spyOn(db, 'runAsync');
    let calls = 0;
    failing.mockImplementation(async (statement: string, ...params: unknown[]) => {
      if (statement.startsWith('UPDATE assessment_sessions SET provenance') && ++calls === 5) throw new Error('interrupted');
      return sql.prepare(statement).run(...(params as SQLInputValue[])) as never;
    });
    await expect(migrate(db, NOW)).rejects.toThrow('interrupted');
    failing.mockRestore();
    expect(sql.prepare('PRAGMA user_version').get()).toMatchObject({ user_version: 7 });
    expect((sql.prepare('PRAGMA table_info(assessment_sessions)').all() as { name: string }[]).map((c) => c.name)).not.toContain('provenance');
    expect(snapshot()).toEqual(before);
    await migrate(db, NOW);
    expect(Object.values(labels() as Record<string, { provenance: string | null }>).filter((l) => l.provenance === 'unknown')).toHaveLength(7);
  });

  it('migrates an empty database and records zero counts', async () => {
    const db = openV7();
    await migrate(db, NOW);
    expect(events()).toEqual([expect.objectContaining({ counts_json: JSON.stringify({ unknown: 0, consistent: 0, not_verifiable: 0, inconsistent: 0 }) })]);
  });

  it('a fresh install runs every step and labels nothing as unknown afterwards', async () => {
    sql = new DatabaseSync(':memory:');
    const db = wrap();
    await migrate(db, NOW);
    const s = run('sym-usable');
    const res = computeSessionMetrics({ assessmentId: s.assessmentId, trials: s.trials, timeLimitMs: s.timeLimitMs, timing: s.timing, interruptionCount: 0, status: 'completed' });
    const session: StoredSession & { trials: TrialRecord[] } = {
      id: 'new', assessmentId: s.assessmentId, assessmentVersion: '1.0.0', variant: 'standard', mode: 'daily', batteryId: null, seed: 1,
      startedAtUtc: NOW, endedAtUtc: NOW, localDate: '2026-12-20', utcOffsetMin: 180, localHour: 13,
      device: { platform: 'ios', osVersion: null, model: null, deviceClass: 'phone', installId: 'x' },
      status: 'completed', invalidReasons: [], interruptionCount: 0, timing: s.timing, trials: s.trials, metrics: res.metrics,
      quality: res.quality, scoringVersion: SCORING_VERSION, timeLimitMs: s.timeLimitMs, isDemo: false,
    };
    await sessionsRepo.save(session);
    await sessionsRepo.save({ ...session, id: 'demo', isDemo: true });
    // A forged label on the input is ignored: the save decides it.
    await sessionsRepo.save({ ...session, id: 'forged', metrics: { ...res.metrics, correct_per_min: 99 }, provenance: 'restored', consistency: 'consistent' });
    expect(labels()).toEqual({
      new: { provenance: 'local', consistency: 'consistent', consistency_reason: null },
      demo: { provenance: null, consistency: null, consistency_reason: null },
      forged: { provenance: 'local', consistency: 'inconsistent', consistency_reason: 'mismatch' },
    });
  });
});
