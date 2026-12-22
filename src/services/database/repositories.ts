import type {
  DeviceInfo,
  MetricValues,
  SessionRecord,
  TimingReport,
  TrialRecord,
} from '@/core/assessment-engine/types';
import type { Adherence, ExperimentRecord, ExperimentStatus } from '@/core/experiments';
import { checkConsistency, type ConsistencyReason, type ConsistencyState, type Provenance } from '@/core/scoring-engine';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  ACTIVE_ANALYSIS_KEYS,
  RATING_KEYS,
  RATING_SCALES,
  type ActiveLifestyleVariable,
  type LifestyleLog,
  type LifestylePatch,
  type UserProfile,
} from '@/types/lifestyle';

import { toLocalDate } from '@/utils/time';

import { getDb } from './db';
import { SCHEMA_VERSION } from './migrations';
import type { EventCounts } from './integrity';
import { PROVENANCE_MIGRATION_KIND } from './provenance';
import { serializeWrite } from './writeQueue';

type SessionQuality = 'usable' | 'limited' | 'invalid';

/** A session as stored, with scoring outputs. Trials are loaded on demand. */
export interface StoredSession extends Omit<SessionRecord, 'trials'> {
  quality: SessionQuality;
  timeLimitMs: number | null;
  trials?: TrialRecord[];
  /**
   * P0-4 labels, set locally and never taken from an imported file. `null` for demo rows, which
   * are outside the provenance policy. Optional on input: `sessionsRepo.save` labels a local run.
   */
  provenance?: Provenance | null;
  consistency?: ConsistencyState | null;
  consistencyReason?: ConsistencyReason;
}

interface SessionRow {
  id: string;
  assessment_id: string;
  assessment_version: string;
  variant: string;
  mode: string;
  battery_id: string | null;
  seed: number;
  started_at_utc: string;
  ended_at_utc: string | null;
  local_date: string;
  utc_offset_min: number;
  local_hour: number;
  device_json: string;
  status: string;
  invalid_reasons_json: string;
  interruption_count: number;
  timing_json: string;
  metrics_json: string;
  quality: string;
  scoring_version: string;
  time_limit_ms: number | null;
  is_demo: number;
  provenance: string | null;
  consistency: string | null;
  consistency_reason: string | null;
}

interface TrialRow {
  session_id: string;
  idx: number;
  practice: number;
  stimulus: string;
  expects_response: number | null;
  response: string | null;
  onset_ms: number;
  response_ms: number | null;
  rt_ms: number | null;
  outcome: string;
  flags_json: string;
}

function parse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

function rowToSession(r: SessionRow): StoredSession {
  return {
    id: r.id,
    assessmentId: r.assessment_id as StoredSession['assessmentId'],
    assessmentVersion: r.assessment_version,
    variant: r.variant,
    mode: r.mode as StoredSession['mode'],
    batteryId: r.battery_id,
    seed: r.seed,
    startedAtUtc: r.started_at_utc,
    endedAtUtc: r.ended_at_utc,
    localDate: r.local_date,
    utcOffsetMin: r.utc_offset_min,
    localHour: r.local_hour,
    device: parse<DeviceInfo>(r.device_json, {
      platform: 'unknown',
      osVersion: null,
      model: null,
      deviceClass: 'unknown',
      installId: 'unknown',
    }),
    status: r.status as StoredSession['status'],
    invalidReasons: parse<string[]>(r.invalid_reasons_json, []),
    interruptionCount: r.interruption_count,
    timing: parse<TimingReport>(r.timing_json, {
      clock: 'unknown',
      frameIntervalMedianMs: null,
      frameIntervalP95Ms: null,
      longFrameRatio: null,
      quality: 'fair',
    }),
    metrics: parse<MetricValues>(r.metrics_json, {}),
    quality: r.quality as SessionQuality,
    scoringVersion: r.scoring_version,
    timeLimitMs: r.time_limit_ms,
    isDemo: r.is_demo === 1,
    provenance: (r.provenance as Provenance | null) ?? null,
    consistency: (r.consistency as ConsistencyState | null) ?? null,
    consistencyReason: (r.consistency_reason as ConsistencyReason) ?? null,
  };
}

/** Consistency of an in-memory session (its own trials and stored outcome). */
export function consistencyLabel(s: StoredSession & { trials: TrialRecord[] }): { consistency: ConsistencyState; consistencyReason: ConsistencyReason } {
  const r = checkConsistency({ ...s, trials: s.trials });
  return { consistency: r.state, consistencyReason: r.reason };
}

function rowToTrial(r: TrialRow): TrialRecord {
  return {
    index: r.idx,
    practice: r.practice === 1,
    stimulus: r.stimulus,
    expectsResponse: r.expects_response === null ? null : r.expects_response === 1,
    response: r.response,
    onsetMs: r.onset_ms,
    responseMs: r.response_ms,
    rtMs: r.rt_ms,
    outcome: r.outcome as TrialRecord['outcome'],
    flags: parse<TrialRecord['flags']>(r.flags_json, []),
  };
}

/** Write helpers take the database so a caller can run several inside one transaction (restore). */
type Writer = Pick<SQLiteDatabase, 'runAsync' | 'prepareAsync'>;

/**
 * Replaces a session and its trials. Run inside a transaction. A personal row must carry its
 * provenance and consistency labels (P0-4); a demo row carries none.
 */
export async function writeSession(db: Writer, s: StoredSession & { trials: TrialRecord[] }): Promise<void> {
  if (!s.isDemo && (!s.provenance || !s.consistency)) throw new Error('A personal session needs provenance and consistency labels');
  await db.runAsync('DELETE FROM assessment_trials WHERE session_id = ?', s.id);
  await db.runAsync(
    `INSERT OR REPLACE INTO assessment_sessions (
      id, assessment_id, assessment_version, variant, mode, battery_id, seed,
      started_at_utc, ended_at_utc, local_date, utc_offset_min, local_hour, device_json,
      status, invalid_reasons_json, interruption_count, timing_json, metrics_json, quality,
      scoring_version, time_limit_ms, is_demo, provenance, consistency, consistency_reason
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    s.id,
    s.assessmentId,
    s.assessmentVersion,
    s.variant,
    s.mode,
    s.batteryId,
    s.seed,
    s.startedAtUtc,
    s.endedAtUtc,
    s.localDate,
    s.utcOffsetMin,
    s.localHour,
    JSON.stringify(s.device),
    s.status,
    JSON.stringify(s.invalidReasons),
    s.interruptionCount,
    JSON.stringify(s.timing),
    JSON.stringify(s.metrics),
    s.quality,
    s.scoringVersion,
    s.timeLimitMs,
    s.isDemo ? 1 : 0,
    s.isDemo ? null : (s.provenance ?? null),
    s.isDemo ? null : (s.consistency ?? null),
    s.isDemo ? null : (s.consistencyReason ?? null),
  );
  const stmt = await db.prepareAsync(
    `INSERT INTO assessment_trials (session_id, idx, practice, stimulus, expects_response, response,
      onset_ms, response_ms, rt_ms, outcome, flags_json) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  );
  try {
    for (const tr of s.trials) {
      await stmt.executeAsync(
    s.id,
    tr.index,
    tr.practice ? 1 : 0,
    tr.stimulus,
    tr.expectsResponse === null ? null : tr.expectsResponse ? 1 : 0,
    tr.response,
    tr.onsetMs,
    tr.responseMs,
    tr.rtMs,
    tr.outcome,
    JSON.stringify(tr.flags),
      );
    }
  } finally {
    await stmt.finalizeAsync();
  }
}

/** Every demo row, children first. Personal rows (is_demo = 0) are never matched. */
export const DELETE_DEMO_SQL = `
  DELETE FROM assessment_trials WHERE session_id IN (SELECT id FROM assessment_sessions WHERE is_demo = 1);
  DELETE FROM assessment_sessions WHERE is_demo = 1;
  DELETE FROM lifestyle_logs WHERE is_demo = 1;
  DELETE FROM experiment_days WHERE experiment_id IN (SELECT id FROM personal_experiments WHERE is_demo = 1);
  DELETE FROM personal_experiments WHERE is_demo = 1;
  DELETE FROM run_checks WHERE is_demo = 1;
`;

export const sessionsRepo = {
  /**
   * Saves a run recorded on this device. Idempotent: re-saving the same session id replaces it.
   * A personal run is labelled `local`, and its consistency is checked like any other record
   * (protocol §1.1: provenance never admits a record to calibration on its own).
   */
  async save(s: StoredSession & { trials: TrialRecord[] }): Promise<void> {
    const labelled = s.isDemo ? s : { ...s, provenance: 'local' as const, ...consistencyLabel(s) };
    await serializeWrite(async () => {
      const db = await getDb();
      await db.withTransactionAsync(() => writeSession(db, labelled));
    });
  },

  async list(opts: { isDemo: boolean }): Promise<StoredSession[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<SessionRow>(
      'SELECT * FROM assessment_sessions WHERE is_demo = ? ORDER BY started_at_utc ASC',
      opts.isDemo ? 1 : 0,
    );
    return rows.map(rowToSession);
  },

  async get(id: string, withTrials = true): Promise<StoredSession | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<SessionRow>('SELECT * FROM assessment_sessions WHERE id = ? AND is_demo = 0', id);
    if (!row) return null;
    const s = rowToSession(row);
    if (withTrials) s.trials = await this.trials(id);
    return s;
  },

  async byBattery(batteryId: string): Promise<StoredSession[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<SessionRow>(
      'SELECT * FROM assessment_sessions WHERE battery_id = ? AND is_demo = 0 ORDER BY started_at_utc ASC',
      batteryId,
    );
    return rows.map(rowToSession);
  },

  async trials(sessionId: string): Promise<TrialRecord[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<TrialRow>(
      'SELECT * FROM assessment_trials WHERE session_id = ? ORDER BY idx ASC',
      sessionId,
    );
    return rows.map(rowToTrial);
  },

  /** Removes every demo row in one transaction. Personal rows are never matched. */
  async deleteDemo(): Promise<void> {
    await serializeWrite(async () => {
      const db = await getDb();
      await db.withTransactionAsync(() => db.execAsync(DELETE_DEMO_SQL));
    });
  },

  async countDemo(): Promise<number> {
    const db = await getDb();
    const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM assessment_sessions WHERE is_demo = 1');
    return r?.n ?? 0;
  },
};

interface LifestyleRow {
  sleep_quality_10: number | null;
  stress_10: number | null;
  fatigue_10: number | null;
  focus_10: number | null;
  energy_10: number | null;
  mood_10: number | null;
  local_date: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  stress: number | null;
  short_video_min: number | null;
  long_video_min: number | null;
  screen_time_min: number | null;
  work_hours: number | null;
  activity_min: number | null;
  caffeine_cups: number | null;
  fatigue: number | null;
  mood: number | null;
  energy: number | null;
  focus: number | null;
  updated_at_utc: string;
  is_demo: number;
}

const rowToLog = (r: LifestyleRow): LifestyleLog => ({
  localDate: r.local_date,
  sleepHours: r.sleep_hours,
  sleepQuality: r.sleep_quality_10,
  stress: r.stress_10,
  shortVideoMin: r.short_video_min,
  longVideoMin: r.long_video_min,
  screenTimeMin: r.screen_time_min,
  workHours: r.work_hours,
  activityMin: r.activity_min,
  caffeineCups: r.caffeine_cups,
  fatigue: r.fatigue_10,
  mood: r.mood_10,
  energy: r.energy_10,
  focus: r.focus_10,
  legacyRatings: {
    sleepQuality: r.sleep_quality,
    stress: r.stress,
    fatigue: r.fatigue,
    focus: r.focus,
    energy: r.energy,
    mood: r.mood,
  },
  updatedAtUtc: r.updated_at_utc,
  isDemo: r.is_demo === 1,
});

/** Whole-record replacement is reserved for a validated restore transaction. */
export async function writeLog(db: Writer, l: LifestyleLog): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO lifestyle_logs (local_date, sleep_hours, sleep_quality, stress, short_video_min,
      long_video_min, screen_time_min, work_hours, activity_min, caffeine_cups, fatigue, mood, energy, focus,
      sleep_quality_10, stress_10, fatigue_10, focus_10, energy_10, mood_10,
      updated_at_utc, is_demo)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    l.localDate,
    l.sleepHours,
    l.legacyRatings.sleepQuality,
    l.legacyRatings.stress,
    l.shortVideoMin,
    l.longVideoMin,
    l.screenTimeMin,
    l.workHours,
    l.activityMin,
    l.caffeineCups,
    l.legacyRatings.fatigue,
    l.legacyRatings.mood,
    l.legacyRatings.energy,
    l.legacyRatings.focus,
    l.sleepQuality,
    l.stress,
    l.fatigue,
    l.focus,
    l.energy,
    l.mood,
    l.updatedAtUtc,
    l.isDemo ? 1 : 0,
  );
}

const LIVE_COLUMNS = {
  sleepQuality: 'sleep_quality_10',
  stress: 'stress_10',
  fatigue: 'fatigue_10',
  focus: 'focus_10',
  energy: 'energy_10',
  mood: 'mood_10',
  sleepHours: 'sleep_hours',
  screenTimeMin: 'screen_time_min',
  shortVideoMin: 'short_video_min',
  workHours: 'work_hours',
} as const satisfies Record<ActiveLifestyleVariable, string>;

type LifestyleEdit = Pick<LifestyleLog, 'localDate' | 'updatedAtUtc' | 'isDemo'> & LifestylePatch;

export const lifestyleRepo = {
  /**
   * One atomic SQLite statement per edit. The conflict branch updates only supplied
   * fields, so independently submitted edits cannot replace each other's values.
   * Omitted fields are untouched. Explicit null clears a field.
   * Only allowlisted column identifiers enter the SQL.
   */
  async upsert(edit: LifestyleEdit): Promise<void> {
    const keys = ACTIVE_ANALYSIS_KEYS.filter((key) => edit[key] !== undefined);
    if (!keys.length) return;
    for (const key of RATING_KEYS) {
      const value = edit[key];
      if (value != null && (!Number.isInteger(value) || value < 0 || value > 10)) {
        throw new Error(`Invalid lifestyle rating: ${key}`);
      }
    }
    const columns = keys.map((key) => LIVE_COLUMNS[key]);
    const values = keys.map((key) => edit[key] ?? null);
    // SQLite runs each statement in a transaction. No read/modify/write window. The write
    // queue keeps it out of any explicit transaction running on the shared Expo connection.
    await serializeWrite(async () => (await getDb()).runAsync(
      `INSERT INTO lifestyle_logs (local_date, is_demo, updated_at_utc, ${columns.join(', ')})
       VALUES (?, ?, ?, ${columns.map(() => '?').join(', ')})
       ON CONFLICT(local_date, is_demo) DO UPDATE SET
         updated_at_utc = excluded.updated_at_utc,
         ${columns.map((column) => `${column} = excluded.${column}`).join(', ')}`,
      edit.localDate,
      edit.isDemo ? 1 : 0,
      edit.updatedAtUtc,
      ...values,
    ));
  },
  async list(opts: { isDemo: boolean }): Promise<LifestyleLog[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<LifestyleRow>(
      'SELECT * FROM lifestyle_logs WHERE is_demo = ? ORDER BY local_date ASC',
      opts.isDemo ? 1 : 0,
    );
    return rows.map(rowToLog);
  },
  async get(localDate: string): Promise<LifestyleLog | null> {
    const db = await getDb();
    const r = await db.getFirstAsync<LifestyleRow>(
      'SELECT * FROM lifestyle_logs WHERE local_date = ? AND is_demo = 0',
      localDate,
    );
    return r ? rowToLog(r) : null;
  },
};

export interface BaselineEvent {
  id: string;
  kind: 'recalibration';
  atUtc: string;
  note: string | null;
}

export async function writeBaselineEvent(db: Writer, e: BaselineEvent): Promise<void> {
  await db.runAsync('INSERT INTO baseline_events (id, kind, at_utc, note) VALUES (?,?,?,?)', e.id, e.kind, e.atUtc, e.note);
}

export const baselineEventsRepo = {
  async list(): Promise<BaselineEvent[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{ id: string; kind: string; at_utc: string; note: string | null }>(
      'SELECT * FROM baseline_events ORDER BY at_utc ASC',
    );
    return rows.map((r) => ({ id: r.id, kind: 'recalibration', atUtc: r.at_utc, note: r.note }));
  },
  async add(e: BaselineEvent): Promise<void> {
    await serializeWrite(async () => writeBaselineEvent(await getDb(), e));
  },
};

interface ExperimentRow {
  id: string;
  kind: string;
  duration_days: number;
  reference_start: string;
  start_date: string;
  end_date: string;
  status: ExperimentStatus;
  created_at_utc: string;
  ended_at_utc: string | null;
  if_then_plan: string | null;
  setup_done: string | null;
  is_demo: number;
}

/** Set-up step ids are stored as a JSON array; anything unreadable counts as none done. */
function parseSetupDone(raw: string | null): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const rowToExperiment = (r: ExperimentRow): ExperimentRecord => ({
  id: r.id,
  kind: r.kind,
  durationDays: r.duration_days,
  referenceStart: r.reference_start,
  startDate: r.start_date,
  endDate: r.end_date,
  status: r.status,
  createdAtUtc: r.created_at_utc,
  endedAtUtc: r.ended_at_utc,
  ifThenPlan: r.if_then_plan,
  setupDone: parseSetupDone(r.setup_done),
  isDemo: r.is_demo === 1,
});

export interface ExperimentDay {
  experimentId: string;
  date: string;
  adherence: Adherence;
}

export async function writeExperiment(db: Writer, e: ExperimentRecord): Promise<void> {
  await db.runAsync(
    `INSERT INTO personal_experiments
      (id, kind, duration_days, reference_start, start_date, end_date, status, created_at_utc, ended_at_utc,
       if_then_plan, setup_done, is_demo)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    e.id,
    e.kind,
    e.durationDays,
    e.referenceStart,
    e.startDate,
    e.endDate,
    e.status,
    e.createdAtUtc,
    e.endedAtUtc,
    e.ifThenPlan,
    JSON.stringify(e.setupDone),
    e.isDemo ? 1 : 0,
  );
}

export async function writeExperimentDay(
  db: Writer,
  experimentId: string,
  date: string,
  adherence: Adherence,
  atUtc: string,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO experiment_days (experiment_id, local_date, adherence, updated_at_utc) VALUES (?,?,?,?)
     ON CONFLICT (experiment_id, local_date) DO UPDATE SET adherence = excluded.adherence, updated_at_utc = excluded.updated_at_utc`,
    experimentId,
    date,
    adherence,
    atUtc,
  );
}

export const experimentsRepo = {
  async list(opts: { isDemo: boolean }): Promise<ExperimentRecord[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<ExperimentRow>(
      'SELECT * FROM personal_experiments WHERE is_demo = ? ORDER BY created_at_utc DESC',
      opts.isDemo ? 1 : 0,
    );
    return rows.map(rowToExperiment);
  },
  async get(id: string, isDemo: boolean): Promise<ExperimentRecord | null> {
    const db = await getDb();
    const r = await db.getFirstAsync<ExperimentRow>('SELECT * FROM personal_experiments WHERE id = ? AND is_demo = ?', id, isDemo ? 1 : 0);
    return r ? rowToExperiment(r) : null;
  },
  async create(e: ExperimentRecord): Promise<void> {
    await serializeWrite(async () => writeExperiment(await getDb(), e));
  },
  async setStatus(id: string, status: ExperimentStatus, endedAtUtc: string | null): Promise<void> {
    await serializeWrite(async () => {
      const db = await getDb();
      await db.runAsync('UPDATE personal_experiments SET status = ?, ended_at_utc = ? WHERE id = ?', status, endedAtUtc, id);
    });
  },
  async setPlan(id: string, ifThenPlan: string | null, setupDone: readonly string[]): Promise<void> {
    await serializeWrite(async () => {
      const db = await getDb();
      await db.runAsync(
        'UPDATE personal_experiments SET if_then_plan = ?, setup_done = ? WHERE id = ? AND is_demo = 0',
        ifThenPlan,
        JSON.stringify(setupDone),
        id,
      );
    });
  },
  async days(experimentId: string, isDemo: boolean): Promise<ExperimentDay[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{ experiment_id: string; local_date: string; adherence: Adherence }>(
      `SELECT d.experiment_id, d.local_date, d.adherence FROM experiment_days d
       JOIN personal_experiments e ON e.id = d.experiment_id
       WHERE d.experiment_id = ? AND e.is_demo = ? ORDER BY d.local_date`,
      experimentId, isDemo ? 1 : 0,
    );
    return rows.map((r) => ({ experimentId: r.experiment_id, date: r.local_date, adherence: r.adherence }));
  },
  async setDay(experimentId: string, date: string, adherence: Adherence, atUtc: string): Promise<void> {
    await serializeWrite(async () => writeExperimentDay(await getDb(), experimentId, date, adherence, atUtc));
  },
};

export type CheckFocus = 'focused' | 'some' | 'distracted';
export type CheckSetting = 'quiet' | 'some' | 'noisy';
/** Self-reported state before a battery. Context only: scoring never reads it. */
export interface RunCheck {
  batteryId: string;
  localDate: string;
  focus: CheckFocus | null;
  setting: CheckSetting | null;
  createdAtUtc: string;
  isDemo: boolean;
}
interface RunCheckRow {
  battery_id: string;
  local_date: string;
  focus: CheckFocus | null;
  setting: CheckSetting | null;
  created_at_utc: string;
  is_demo: number;
}
const rowToCheck = (r: RunCheckRow): RunCheck => ({
  batteryId: r.battery_id,
  localDate: r.local_date,
  focus: r.focus,
  setting: r.setting,
  createdAtUtc: r.created_at_utc,
  isDemo: r.is_demo === 1,
});

export async function writeRunCheck(db: Writer, c: RunCheck): Promise<void> {
  await db.runAsync(
    `INSERT INTO run_checks (battery_id, local_date, focus, setting, created_at_utc, is_demo) VALUES (?,?,?,?,?,?)
     ON CONFLICT (battery_id) DO UPDATE SET focus = excluded.focus, setting = excluded.setting`,
    c.batteryId,
    c.localDate,
    c.focus,
    c.setting,
    c.createdAtUtc,
    c.isDemo ? 1 : 0,
  );
}

export const runChecksRepo = {
  async get(batteryId: string): Promise<RunCheck | null> {
    const db = await getDb();
    const r = await db.getFirstAsync<RunCheckRow>('SELECT * FROM run_checks WHERE battery_id = ? AND is_demo = 0', batteryId);
    return r ? rowToCheck(r) : null;
  },
  async save(c: RunCheck): Promise<void> {
    await serializeWrite(async () => writeRunCheck(await getDb(), c));
  },
};

export async function writeQuestion(db: Writer, question: string | null): Promise<void> {
  if (question === null) await db.runAsync('DELETE FROM research_question');
  else await db.runAsync('INSERT OR REPLACE INTO research_question (id, question) VALUES (1, ?)', question);
}

export const questionRepo = {
  async get(): Promise<string | null> {
    const db = await getDb();
    const row = await db.getFirstAsync<{ question: string }>('SELECT question FROM research_question WHERE id = 1');
    return row?.question ?? null;
  },
  async set(question: string | null): Promise<void> {
    await serializeWrite(async () => writeQuestion(await getDb(), question));
  },
};

export async function writeProfile(db: Writer, p: UserProfile): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO user_profile (id, goals_json, habits_json, created_at_utc) VALUES (1, ?, ?, ?)',
    JSON.stringify(p.goals),
    JSON.stringify(p.habits),
    p.createdAtUtc,
  );
}

export const profileRepo = {
  async get(): Promise<UserProfile | null> {
    const db = await getDb();
    const r = await db.getFirstAsync<{ goals_json: string; habits_json: string; created_at_utc: string }>(
      'SELECT * FROM user_profile WHERE id = 1',
    );
    if (!r) return null;
    return {
      goals: parse<string[]>(r.goals_json, []),
      habits: parse<UserProfile['habits']>(r.habits_json, {}),
      createdAtUtc: r.created_at_utc,
    };
  },
  async save(p: UserProfile): Promise<void> {
    await serializeWrite(async () => writeProfile(await getDb(), p));
  },
};

export const consentRepo = {
  async record(kind: string, granted: boolean, policyVersion: string, id: string, atUtc: string) {
    await serializeWrite(async () => {
      const db = await getDb();
      await db.runAsync(
        'INSERT INTO consent_records (id, kind, granted, policy_version, at_utc) VALUES (?,?,?,?,?)',
        id,
        kind,
        granted ? 1 : 0,
        policyVersion,
        atUtc,
      );
    });
  },
};

export interface MigrationEvent {
  kind: string;
  schemaVersion: number;
  scoringVersion: string;
  occurredAtUtc: string;
  counts: Record<string, number>;
}

/** Dated schema migrations on this device (P0-4 §4); read-only for the app. */
export const migrationEventsRepo = {
  async list(): Promise<MigrationEvent[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<{ kind: string; schema_version: number; scoring_version: string; occurred_at_utc: string; counts_json: string }>(
      'SELECT * FROM migration_events ORDER BY occurred_at_utc',
    );
    return rows.map((r) => ({
      kind: r.kind,
      schemaVersion: r.schema_version,
      scoringVersion: r.scoring_version,
      occurredAtUtc: r.occurred_at_utc,
      counts: parse<Record<string, number>>(r.counts_json, {}),
    }));
  },
};

export interface IntegrityNotice {
  id: number;
  kind: 'migration' | 'restore';
  occurredAtUtc: string;
  scoringVersion: string;
  attribution: 'established' | 'unknown';
  eventCounts: EventCounts | null;
  /** The computed impact summary (spec R1.3); null while it is still to be computed. */
  summary: unknown;
  computedAtUtc: string | null;
  attempts: number;
  acknowledgedAtUtc: string | null;
}

interface NoticeRow {
  id: number;
  kind: 'migration' | 'restore';
  occurred_at_utc: string;
  scoring_version: string;
  attribution: 'established' | 'unknown';
  event_counts_json: string | null;
  summary_json: string | null;
  computed_at_utc: string | null;
  attempts: number;
  acknowledged_at_utc: string | null;
}

/** Device-local integrity notices (schema 9, D-060). Never exported, wiped by delete-all. */
export const integrityNoticesRepo = {
  /** Newest event first. */
  async list(): Promise<IntegrityNotice[]> {
    const db = await getDb();
    const rows = await db.getAllAsync<NoticeRow>('SELECT * FROM integrity_notices ORDER BY id DESC');
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      occurredAtUtc: r.occurred_at_utc,
      scoringVersion: r.scoring_version,
      attribution: r.attribution,
      eventCounts: r.event_counts_json === null ? null : parse<EventCounts | null>(r.event_counts_json, null),
      summary: r.summary_json === null ? null : parse<unknown>(r.summary_json, null),
      computedAtUtc: r.computed_at_utc,
      attempts: r.attempts,
      acknowledgedAtUtc: r.acknowledged_at_utc,
    }));
  },

  /** Dismisses the banner for one event. An UPDATE only: a removed notice is never recreated. */
  async acknowledge(id: number, nowUtc: string): Promise<void> {
    await serializeWrite(async () =>
      (await getDb()).runAsync(
        'UPDATE integrity_notices SET acknowledged_at_utc = ? WHERE id = ? AND acknowledged_at_utc IS NULL',
        nowUtc,
        id,
      ),
    );
  },
};

/** Local dates of the provenance migration (P0-4 §4), for the Trends and report markers. */
export function consistencyCheckDates(events: readonly Pick<MigrationEvent, 'kind' | 'occurredAtUtc'>[]): string[] {
  return events
    .filter((e) => e.kind === PROVENANCE_MIGRATION_KIND)
    .map((e) => new Date(e.occurredAtUtc))
    .filter((d) => Number.isFinite(d.getTime()))
    .map(toLocalDate);
}

/**
 * Full user export (GDPR-style portability). Includes raw trials.
 *
 * The many reads run as one task in the write queue (INT-1, SECURITY_HARDENING_PLAN H-13): no
 * queued write, and no restore transaction, can interleave with them, so the file is one
 * consistent snapshot. Everything inside reads only; it must not call a queued function.
 */
export function exportAll(): Promise<Record<string, unknown>> {
  return serializeWrite(readExport);
}

async function readExport(): Promise<Record<string, unknown>> {
  const db = await getDb();
  const sessions = (await db.getAllAsync<SessionRow>('SELECT * FROM assessment_sessions WHERE is_demo = 0')).map(
    rowToSession,
  );
  const trials = await db.getAllAsync<TrialRow>(
    `SELECT t.* FROM assessment_trials t JOIN assessment_sessions s ON s.id = t.session_id WHERE s.is_demo = 0
     ORDER BY t.session_id, t.idx`,
  );
  const bySession = new Map<string, TrialRecord[]>();
  for (const tr of trials) {
    const list = bySession.get(tr.session_id) ?? [];
    list.push(rowToTrial(tr));
    bySession.set(tr.session_id, list);
  }
  return {
    format: 'mindindex-export',
    formatVersion: 2,
    ratingScales: { ...RATING_SCALES },
    /** Local schema the file was written from. Older files lack it. */
    schemaVersion: SCHEMA_VERSION,
    profile: await profileRepo.get(),
    researchQuestion: await questionRepo.get(),
    sessions: sessions.map((s) => ({ ...s, trials: bySession.get(s.id) ?? [] })),
    lifestyleLogs: await lifestyleRepo.list({ isDemo: false }),
    baselineEvents: await baselineEventsRepo.list(),
    experiments: await experimentsRepo.list({ isDemo: false }),
    experimentDays: await db.getAllAsync(
      `SELECT d.* FROM experiment_days d JOIN personal_experiments e ON e.id = d.experiment_id WHERE e.is_demo = 0`,
    ),
    runChecks: (await db.getAllAsync<RunCheckRow>('SELECT * FROM run_checks WHERE is_demo = 0')).map(rowToCheck),
    consentRecords: await db.getAllAsync('SELECT * FROM consent_records'),
    /** Dated schema migrations on this device (P0-4 §4). Exported for transparency, never imported. */
    migrationEvents: await db.getAllAsync('SELECT * FROM migration_events ORDER BY occurred_at_utc'),
  };
}
