import type { SQLiteDatabase } from 'expo-sqlite';

import { recordMigrationNotice } from './integrity';
import { labelPreexistingSessions } from './provenance';

/**
 * Versioned local schema migrations (PRAGMA user_version).
 * Never edit a released migration — append a new one.
 * Cloud schema lives in supabase/migrations and mirrors these entities.
 */
export const MIGRATIONS: readonly string[] = [
  // v1 — initial local-first schema
  `
  CREATE TABLE user_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    goals_json TEXT NOT NULL DEFAULT '[]',
    habits_json TEXT NOT NULL DEFAULT '{}',
    created_at_utc TEXT NOT NULL
  );

  CREATE TABLE assessment_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    assessment_id TEXT NOT NULL,
    assessment_version TEXT NOT NULL,
    variant TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('daily','full','single')),
    battery_id TEXT,
    seed INTEGER NOT NULL,
    started_at_utc TEXT NOT NULL,
    ended_at_utc TEXT,
    local_date TEXT NOT NULL,
    utc_offset_min INTEGER NOT NULL,
    local_hour INTEGER NOT NULL,
    device_json TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('completed','interrupted','invalid','abandoned')),
    invalid_reasons_json TEXT NOT NULL DEFAULT '[]',
    interruption_count INTEGER NOT NULL DEFAULT 0,
    timing_json TEXT NOT NULL,
    metrics_json TEXT NOT NULL DEFAULT '{}',
    quality TEXT NOT NULL CHECK (quality IN ('usable','limited','invalid')),
    scoring_version TEXT NOT NULL,
    time_limit_ms INTEGER,
    is_demo INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_sessions_task_date ON assessment_sessions (assessment_id, variant, local_date);
  CREATE INDEX idx_sessions_started ON assessment_sessions (started_at_utc);
  CREATE INDEX idx_sessions_battery ON assessment_sessions (battery_id);

  CREATE TABLE assessment_trials (
    session_id TEXT NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
    idx INTEGER NOT NULL,
    practice INTEGER NOT NULL,
    stimulus TEXT NOT NULL,
    expects_response INTEGER,
    response TEXT,
    onset_ms REAL NOT NULL,
    response_ms REAL,
    rt_ms REAL,
    outcome TEXT NOT NULL,
    flags_json TEXT NOT NULL DEFAULT '[]',
    PRIMARY KEY (session_id, idx)
  );

  CREATE TABLE lifestyle_logs (
    local_date TEXT NOT NULL,
    sleep_hours REAL CHECK (sleep_hours IS NULL OR (sleep_hours >= 0 AND sleep_hours <= 24)),
    sleep_quality INTEGER CHECK (sleep_quality IS NULL OR sleep_quality BETWEEN 1 AND 5),
    stress INTEGER CHECK (stress IS NULL OR stress BETWEEN 1 AND 5),
    short_video_min INTEGER CHECK (short_video_min IS NULL OR short_video_min BETWEEN 0 AND 1440),
    long_video_min INTEGER CHECK (long_video_min IS NULL OR long_video_min BETWEEN 0 AND 1440),
    screen_time_min INTEGER CHECK (screen_time_min IS NULL OR screen_time_min BETWEEN 0 AND 1440),
    work_hours REAL CHECK (work_hours IS NULL OR (work_hours >= 0 AND work_hours <= 24)),
    activity_min INTEGER CHECK (activity_min IS NULL OR activity_min BETWEEN 0 AND 1440),
    caffeine_cups REAL CHECK (caffeine_cups IS NULL OR (caffeine_cups >= 0 AND caffeine_cups <= 20)),
    fatigue INTEGER CHECK (fatigue IS NULL OR fatigue BETWEEN 1 AND 5),
    updated_at_utc TEXT NOT NULL,
    is_demo INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (local_date, is_demo)
  );

  CREATE TABLE baseline_events (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('recalibration')),
    at_utc TEXT NOT NULL,
    note TEXT
  );

  CREATE TABLE personal_experiments (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    reference_start TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('active','completed','cancelled')),
    created_at_utc TEXT NOT NULL
  );

  CREATE TABLE consent_records (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    granted INTEGER NOT NULL,
    policy_version TEXT NOT NULL,
    at_utc TEXT NOT NULL
  );
  `,
  // v2 — personal experiments: duration, end time, demo isolation, daily adherence check-ins
  `
  ALTER TABLE personal_experiments ADD COLUMN duration_days INTEGER NOT NULL DEFAULT 14;
  ALTER TABLE personal_experiments ADD COLUMN ended_at_utc TEXT;
  ALTER TABLE personal_experiments ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0,1));

  CREATE TABLE experiment_days (
    experiment_id TEXT NOT NULL REFERENCES personal_experiments(id) ON DELETE CASCADE,
    local_date TEXT NOT NULL,
    adherence TEXT NOT NULL CHECK (adherence IN ('yes','partly','no')),
    updated_at_utc TEXT NOT NULL,
    PRIMARY KEY (experiment_id, local_date)
  );
  `,
  // v3 — pre-run self-check (context only; never read by scoring).
  `
  CREATE TABLE run_checks (
    battery_id TEXT PRIMARY KEY,
    local_date TEXT NOT NULL,
    focus TEXT CHECK (focus IN ('focused','some','distracted')),
    setting TEXT CHECK (setting IN ('quiet','some','noisy')),
    created_at_utc TEXT NOT NULL,
    is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0,1))
  );
  `,
  // v4 — one optional shortcut to a pre-defined exploratory comparison.
  `
  CREATE TABLE research_question (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    question TEXT NOT NULL
  );
  `,
  // v5 — daily check-in ratings (self-report; never read by scoring).
  `
  ALTER TABLE lifestyle_logs ADD COLUMN mood INTEGER CHECK (mood IS NULL OR mood BETWEEN 1 AND 5);
  ALTER TABLE lifestyle_logs ADD COLUMN energy INTEGER CHECK (energy IS NULL OR energy BETWEEN 1 AND 5);
  ALTER TABLE lifestyle_logs ADD COLUMN focus INTEGER CHECK (focus IS NULL OR focus BETWEEN 1 AND 5);
  `,
  // v6 — experiment plan: an optional if–then sentence and the set-up steps already done (JSON array).
  `
  ALTER TABLE personal_experiments ADD COLUMN if_then_plan TEXT;
  ALTER TABLE personal_experiments ADD COLUMN setup_done TEXT NOT NULL DEFAULT '[]';
  `,
  // v7 — independent 0–10 ratings. Existing 1–5 columns remain historical.
  // SQLite INTEGER affinity alone also accepts non-integral REAL values.
  `
  ALTER TABLE lifestyle_logs ADD COLUMN sleep_quality_10 INTEGER
    CHECK (sleep_quality_10 IS NULL OR (typeof(sleep_quality_10) = 'integer' AND sleep_quality_10 BETWEEN 0 AND 10));
  ALTER TABLE lifestyle_logs ADD COLUMN stress_10 INTEGER
    CHECK (stress_10 IS NULL OR (typeof(stress_10) = 'integer' AND stress_10 BETWEEN 0 AND 10));
  ALTER TABLE lifestyle_logs ADD COLUMN fatigue_10 INTEGER
    CHECK (fatigue_10 IS NULL OR (typeof(fatigue_10) = 'integer' AND fatigue_10 BETWEEN 0 AND 10));
  ALTER TABLE lifestyle_logs ADD COLUMN focus_10 INTEGER
    CHECK (focus_10 IS NULL OR (typeof(focus_10) = 'integer' AND focus_10 BETWEEN 0 AND 10));
  ALTER TABLE lifestyle_logs ADD COLUMN energy_10 INTEGER
    CHECK (energy_10 IS NULL OR (typeof(energy_10) = 'integer' AND energy_10 BETWEEN 0 AND 10));
  ALTER TABLE lifestyle_logs ADD COLUMN mood_10 INTEGER
    CHECK (mood_10 IS NULL OR (typeof(mood_10) = 'integer' AND mood_10 BETWEEN 0 AND 10));
  `,
  // v8 — provenance and metric consistency per session, and dated migration events (P0-4,
  // docs/PHASE5_P0-4_PROVENANCE.md). Only new columns: no historical value is rewritten.
  // Pre-existing personal sessions are labelled by POST_STEPS[8] in the same transaction.
  `
  ALTER TABLE assessment_sessions ADD COLUMN provenance TEXT
    CHECK (provenance IS NULL OR provenance IN ('local','restored','unknown'));
  ALTER TABLE assessment_sessions ADD COLUMN consistency TEXT
    CHECK (consistency IS NULL OR consistency IN ('consistent','not_verifiable','inconsistent'));
  ALTER TABLE assessment_sessions ADD COLUMN consistency_reason TEXT
    CHECK (consistency_reason IS NULL OR consistency_reason IN ('malformed','version','mismatch'));
  CREATE TABLE migration_events (
    kind TEXT PRIMARY KEY NOT NULL,
    schema_version INTEGER NOT NULL,
    scoring_version TEXT NOT NULL,
    occurred_at_utc TEXT NOT NULL,
    counts_json TEXT NOT NULL
  );
  `,
  // v9 — integrity notices for the migration impact disclosure (D-060,
  // docs/PHASE5_MIGRATION_DISCLOSURE.md revision 1). Additive: one new table, no existing table or
  // value changes. Counts, a dataset fingerprint and acknowledgement state only; never exported.
  // POST_STEPS[9] records the schema-8 migration's notice with its attribution.
  `
  CREATE TABLE integrity_notices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_key TEXT UNIQUE,
    kind TEXT NOT NULL CHECK (kind IN ('migration','restore')),
    occurred_at_utc TEXT NOT NULL,
    scoring_version TEXT NOT NULL,
    attribution TEXT NOT NULL CHECK (attribution IN ('established','unknown')),
    event_fingerprint TEXT,
    event_counts_json TEXT,
    summary_json TEXT,
    computed_at_utc TEXT,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    acknowledged_at_utc TEXT,
    CHECK ((attribution = 'established') = (event_fingerprint IS NOT NULL AND event_counts_json IS NOT NULL))
  );
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/**
 * Data steps that run right after a schema step, inside the same transaction, keyed by the
 * schema version they complete. A failure rolls back the schema change too.
 */
const POST_STEPS: Readonly<Record<number, (db: SQLiteDatabase, nowUtc: string, fromVersion: number) => Promise<void>>> = {
  8: labelPreexistingSessions,
  9: (db, _nowUtc, fromVersion) => recordMigrationNotice(db, fromVersion),
};

export async function migrate(db: SQLiteDatabase, nowUtc: string = new Date().toISOString()): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (!row) throw new Error('Could not read schema version');
  const current = row.user_version;
  if (current > SCHEMA_VERSION) {
    throw new Error(`Database schema v${current} is newer than this app (v${SCHEMA_VERSION}).`);
  }
  if (current === SCHEMA_VERSION) return;
  await db.withTransactionAsync(async () => {
    for (let v = current; v < SCHEMA_VERSION; v++) {
      await db.execAsync(MIGRATIONS[v]!);
      await POST_STEPS[v + 1]?.(db, nowUtc, current);
    }
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}
