import type { SQLiteDatabase } from 'expo-sqlite';

import type { AssessmentId, MetricValues, SessionStatus, TimingReport, TrialRecord } from '@/core/assessment-engine/types';
import {
  SCORING_VERSION,
  checkConsistency,
  type ConsistencyReason,
  type ConsistencyResult,
  type ConsistencyState,
  type Provenance,
} from '@/core/scoring-engine';
import type { SessionQuality } from '@/core/scoring-engine/task-scoring';

/** The provenance migration's event kind (one row, written once). */
export const PROVENANCE_MIGRATION_KIND = 'provenance-v8';

export interface ProvenanceLabel {
  provenance: Provenance;
  consistency: ConsistencyState;
  consistencyReason: ConsistencyReason;
}

interface RawSessionRow {
  id: string;
  assessment_id: string;
  assessment_version: string;
  status: string;
  invalid_reasons_json: string;
  interruption_count: number;
  timing_json: string;
  metrics_json: string;
  quality: string;
  scoring_version: string;
  time_limit_ms: number | null;
}

interface RawTrialRow {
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

class Malformed extends Error {}

/** Strict JSON: unlike the display reader, a parse failure is a structural problem, not a default. */
function strict<T>(json: string): T {
  try {
    return JSON.parse(json) as T;
  } catch {
    throw new Malformed();
  }
}

function boolOf(v: number | null): boolean | null {
  if (v === null) return null;
  if (v === 0 || v === 1) return v === 1;
  throw new Malformed();
}

/** Consistency of one stored row, read strictly from its own columns and trials. */
export function consistencyOfRow(row: RawSessionRow, trials: readonly RawTrialRow[]): ConsistencyResult {
  try {
    return checkConsistency({
      assessmentId: row.assessment_id as AssessmentId,
      assessmentVersion: row.assessment_version,
      scoringVersion: row.scoring_version,
      status: row.status as SessionStatus,
      quality: row.quality as SessionQuality,
      invalidReasons: strict<string[]>(row.invalid_reasons_json),
      metrics: strict<MetricValues>(row.metrics_json),
      trials: trials.map(
        (t): TrialRecord => ({
          index: t.idx,
          practice: boolOf(t.practice) as boolean,
          stimulus: t.stimulus,
          expectsResponse: boolOf(t.expects_response),
          response: t.response,
          onsetMs: t.onset_ms,
          responseMs: t.response_ms,
          rtMs: t.rt_ms,
          outcome: t.outcome as TrialRecord['outcome'],
          flags: strict<TrialRecord['flags']>(t.flags_json),
        }),
      ),
      timing: strict<TimingReport>(row.timing_json),
      interruptionCount: row.interruption_count,
      timeLimitMs: row.time_limit_ms,
    });
  } catch (e) {
    if (e instanceof Malformed) return { state: 'not_verifiable', reason: 'malformed', detail: 'unparseable stored JSON or flag' };
    throw e;
  }
}

/**
 * Schema v8 data step (protocol §1, §4): every pre-existing personal session gets provenance
 * `unknown` and its consistency, computed once from its own stored trials. Demo rows stay
 * unlabelled. Only the three new columns are written; no historical value changes. Writes one
 * migration event with the counts. Runs inside the migration transaction, so a failure leaves
 * nothing half-labelled; it touches only unlabelled rows and writes the event once, so running it
 * again changes nothing.
 */
export async function labelPreexistingSessions(db: SQLiteDatabase, nowUtc: string): Promise<void> {
  const rows = await db.getAllAsync<RawSessionRow>(
    'SELECT * FROM assessment_sessions WHERE is_demo = 0 AND provenance IS NULL ORDER BY id',
  );
  const counts: Record<ConsistencyState, number> = { consistent: 0, not_verifiable: 0, inconsistent: 0 };
  for (const row of rows) {
    const trials = await db.getAllAsync<RawTrialRow>('SELECT * FROM assessment_trials WHERE session_id = ? ORDER BY idx ASC', row.id);
    const result = consistencyOfRow(row, trials);
    counts[result.state] += 1;
    await db.runAsync(
      "UPDATE assessment_sessions SET provenance = 'unknown', consistency = ?, consistency_reason = ? WHERE id = ? AND provenance IS NULL",
      result.state,
      result.reason,
      row.id,
    );
  }
  await db.runAsync(
    'INSERT OR IGNORE INTO migration_events (kind, schema_version, scoring_version, occurred_at_utc, counts_json) VALUES (?,?,?,?,?)',
    PROVENANCE_MIGRATION_KIND,
    8,
    SCORING_VERSION,
    nowUtc,
    JSON.stringify({ unknown: rows.length, ...counts }),
  );
}
