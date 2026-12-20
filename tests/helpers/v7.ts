/// <reference types="node" />
import type { DatabaseSync } from 'node:sqlite';

import type { TrialRecord } from '@/core/assessment-engine/types';
import type { StoredSession } from '@/services/database/repositories';

/** Inserts a session exactly as the schema-7 writeSession stored it (old column set only). */
export function insertV7(sql: DatabaseSync, s: StoredSession & { trials?: TrialRecord[] }): void {
  sql.prepare(
    `INSERT INTO assessment_sessions (id, assessment_id, assessment_version, variant, mode, battery_id, seed, started_at_utc, ended_at_utc,
      local_date, utc_offset_min, local_hour, device_json, status, invalid_reasons_json, interruption_count, timing_json, metrics_json,
      quality, scoring_version, time_limit_ms, is_demo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    s.id, s.assessmentId, s.assessmentVersion, s.variant, s.mode, s.batteryId, s.seed, s.startedAtUtc, s.endedAtUtc,
    s.localDate, s.utcOffsetMin, s.localHour, JSON.stringify(s.device), s.status, JSON.stringify(s.invalidReasons),
    s.interruptionCount, JSON.stringify(s.timing), JSON.stringify(s.metrics), s.quality, s.scoringVersion, s.timeLimitMs,
    s.isDemo ? 1 : 0,
  );
  const ins = sql.prepare(
    'INSERT INTO assessment_trials (session_id, idx, practice, stimulus, expects_response, response, onset_ms, response_ms, rt_ms, outcome, flags_json) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
  );
  for (const t of s.trials ?? []) {
    ins.run(s.id, t.index, t.practice ? 1 : 0, t.stimulus, t.expectsResponse === null ? null : t.expectsResponse ? 1 : 0, t.response, t.onsetMs, t.responseMs, t.rtMs, t.outcome, JSON.stringify(t.flags));
  }
}
