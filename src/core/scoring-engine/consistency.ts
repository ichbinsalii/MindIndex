/**
 * Metric consistency of a stored session (P0-4; docs/PHASE5_P0-4_PROVENANCE.md, protocol
 * revision 1). Pure: no I/O, no clock.
 *
 * Consistency asks only whether the stored outcome follows arithmetically from the stored trials
 * and run inputs. It is not authenticity: a fabricated record can be internally consistent, so a
 * consistent record is "consistency-checked", never "verified".
 */
import type {
  AssessmentId,
  MetricKey,
  MetricValues,
  SessionStatus,
  TimingReport,
  TrialRecord,
} from '@/core/assessment-engine/types';
import { computeSessionMetrics } from './session-metrics';
import type { SessionQuality } from './task-scoring';

export type ConsistencyState = 'consistent' | 'not_verifiable' | 'inconsistent';
/** Where a record came from (protocol §1). `unknown`: it existed before the field. */
export type Provenance = 'local' | 'restored' | 'unknown';
export type ConsistencyReason = 'malformed' | 'version' | 'mismatch' | null;

export interface ConsistencyResult {
  state: ConsistencyState;
  reason: ConsistencyReason;
  /** First difference or structural problem, for logs and tests; never shown as a score. */
  detail: string | null;
}

/**
 * Scoring versions for which the current scorer is a matching scorer (protocol §2.2). Every
 * entry needs evidence in the protocol; a test pins this list.
 */
export const MATCHING_SCORING_VERSIONS: readonly string[] = Object.freeze([
  'score-1.0.0',
  'score-1.0.1',
  'score-1.1.0',
  'score-1.2.0',
  'score-1.3.0',
  'score-1.4.0',
  'score-1.5.0',
  'score-1.6.0',
  // Same session scoring path as 1.6.0: 1.7.0 changed only which records enter a baseline (P0-4),
  // 1.8.0 and 1.9.0 only which of them share one (D-072, D-080).
  'score-1.7.0',
  'score-1.8.0',
  'score-1.9.0',
]);
/**
 * Task-module versions whose trials the current task modules classify and score alike (protocol §2.1).
 * Reaction 1.1.0 changed how a trial is timed, not what is done with its times (D-080).
 */
export const MATCHING_ASSESSMENT_VERSIONS: Readonly<Record<AssessmentId, readonly string[]>> = Object.freeze({
  reaction_time: ['1.0.0', '1.1.0'],
  sustained_attention: ['1.0.0'],
  working_memory_nback: ['1.0.0'],
  symbol_match: ['1.0.0'],
});

/** Relative tolerance for non-count metrics (protocol §3.2). A comparison policy, not a guarantee. */
const METRIC_RELATIVE_TOLERANCE = 1e-9;

/** Metrics that are counts and must match exactly. */
const COUNT_METRICS: ReadonlySet<MetricKey> = new Set<MetricKey>([
  'scored_trial_count',
  'valid_trial_count',
  'false_start_count',
  'lapse_count',
]);

export interface ConsistencyInput {
  assessmentId: AssessmentId;
  assessmentVersion: string;
  scoringVersion: string;
  status: SessionStatus;
  quality: SessionQuality;
  invalidReasons: readonly string[];
  metrics: MetricValues;
  trials: readonly TrialRecord[] | null | undefined;
  timing: TimingReport;
  interruptionCount: number;
  timeLimitMs: number | null;
}

const ASSESSMENTS: ReadonlySet<string> = new Set(['reaction_time', 'sustained_attention', 'working_memory_nback', 'symbol_match']);
const STATUSES: ReadonlySet<string> = new Set(['completed', 'interrupted', 'invalid', 'abandoned']);
const QUALITIES: ReadonlySet<string> = new Set(['usable', 'limited', 'invalid']);
const TIMING_QUALITIES: ReadonlySet<string> = new Set(['good', 'fair', 'poor']);
const OUTCOMES: ReadonlySet<string> = new Set(['hit', 'miss', 'correct_rejection', 'false_alarm', 'false_start', 'correct', 'incorrect']);
const FLAGS: ReadonlySet<string> = new Set(['interrupted', 'timing_unstable', 'anticipation']);

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const finiteOrNull = (v: unknown): boolean => v === null || finite(v);
const nonNegInt = (v: unknown): boolean => finite(v) && Number.isInteger(v) && v >= 0;

function trialProblem(t: unknown, i: number): string | null {
  if (!t || typeof t !== 'object') return `trial ${i}: not an object`;
  const r = t as Record<string, unknown>;
  if (!nonNegInt(r.index)) return `trial ${i}: index`;
  if (typeof r.practice !== 'boolean') return `trial ${i}: practice`;
  if (typeof r.stimulus !== 'string') return `trial ${i}: stimulus`;
  if (!(r.expectsResponse === null || typeof r.expectsResponse === 'boolean')) return `trial ${i}: expectsResponse`;
  if (!(r.response === null || typeof r.response === 'string')) return `trial ${i}: response`;
  if (!finite(r.onsetMs)) return `trial ${i}: onsetMs`;
  if (!finiteOrNull(r.responseMs)) return `trial ${i}: responseMs`;
  if (!finiteOrNull(r.rtMs)) return `trial ${i}: rtMs`;
  if (typeof r.outcome !== 'string' || !OUTCOMES.has(r.outcome)) return `trial ${i}: outcome`;
  if (!Array.isArray(r.flags) || !r.flags.every((f) => typeof f === 'string' && FLAGS.has(f))) return `trial ${i}: flags`;
  return null;
}

/**
 * Structural problems that make a record unsafe to check (protocol §2.2, "structurally invalid").
 * Import rejects a backup with any; a pre-existing row is kept and labelled `malformed`.
 */
function structuralProblem(s: ConsistencyInput): string | null {
  if (!ASSESSMENTS.has(s.assessmentId)) return 'assessmentId';
  if (typeof s.assessmentVersion !== 'string' || typeof s.scoringVersion !== 'string') return 'versions';
  if (!STATUSES.has(s.status)) return 'status';
  if (!QUALITIES.has(s.quality)) return 'quality';
  if (!Array.isArray(s.invalidReasons) || !s.invalidReasons.every((x) => typeof x === 'string')) return 'invalidReasons';
  if (!nonNegInt(s.interruptionCount)) return 'interruptionCount';
  const timing = s.timing as Partial<TimingReport> | null | undefined;
  if (!timing || typeof timing !== 'object' || !TIMING_QUALITIES.has(timing.quality as string)) return 'timing';
  if (!finiteOrNull(timing.frameIntervalMedianMs) || !finiteOrNull(timing.frameIntervalP95Ms) || !finiteOrNull(timing.longFrameRatio)) {
    return 'timing';
  }
  if (!s.metrics || typeof s.metrics !== 'object' || Array.isArray(s.metrics)) return 'metrics';
  // Every value must be a finite number (protocol §3.2). An unknown key is not a structural
  // problem: under a matching scorer the key sets are compared and differ (inconsistent); under an
  // unsupported version nothing is recomputed (not_verifiable). This keeps the pre-P0-4 import
  // contract, which accepted any finite metric (review round 2, I2).
  for (const [k, v] of Object.entries(s.metrics)) {
    if (!finite(v)) return `metric ${k}: not a finite number`;
  }
  if (s.trials !== null && s.trials !== undefined && !Array.isArray(s.trials)) return 'trials';
  const trials = s.trials ?? [];
  if ((s.status === 'completed' || s.status === 'invalid') && trials.length === 0) return 'no trials';
  for (let i = 0; i < trials.length; i++) {
    const p = trialProblem(trials[i], i);
    if (p) return p;
  }
  if (new Set(trials.map((t) => t.index)).size !== trials.length) return 'duplicate trial index';
  if (s.assessmentId === 'symbol_match' && !(finite(s.timeLimitMs) && s.timeLimitMs > 0)) return 'timeLimitMs';
  if (s.timeLimitMs !== null && !finite(s.timeLimitMs)) return 'timeLimitMs';
  return null;
}

/** Protocol §3.2: exact for counts, relative tolerance otherwise. */
export function metricValuesEqual(key: MetricKey, stored: number, recomputed: number): boolean {
  if (!finite(stored) || !finite(recomputed)) return false;
  if (COUNT_METRICS.has(key)) return stored === recomputed;
  return Math.abs(stored - recomputed) <= METRIC_RELATIVE_TOLERANCE * Math.max(1, Math.abs(stored));
}

function metricsDifference(stored: MetricValues, recomputed: MetricValues): string | null {
  const a = Object.keys(stored).sort();
  const b = Object.keys(recomputed).sort();
  if (a.length !== b.length || a.some((k, i) => k !== b[i])) return `metric keys: stored [${a.join(',')}] vs recomputed [${b.join(',')}]`;
  for (const k of a as MetricKey[]) {
    if (!metricValuesEqual(k, stored[k] as number, recomputed[k] as number)) return `metric ${k}: ${stored[k]} vs ${recomputed[k]}`;
  }
  return null;
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/**
 * Reasons rule (protocol §2.2): exact, except that for `score-1.0.0` the recomputed list may be
 * the stored list with `timing_poor` put first (the attribution added in `score-1.0.1`).
 */
function reasonsMatch(scoringVersion: string, stored: readonly string[], recomputed: readonly string[]): boolean {
  if (sameList(stored, recomputed)) return true;
  return (
    scoringVersion === 'score-1.0.0' &&
    !stored.includes('timing_poor') &&
    recomputed[0] === 'timing_poor' &&
    sameList(stored, recomputed.slice(1))
  );
}

/**
 * The run outcome passed to the scorer, reconstructed from the stored status (protocol §2.2):
 * completed or invalid ⇒ the run completed (validity decides which); interrupted and abandoned
 * cannot be reconstructed and are taken from the record.
 */
export function reconstructedOutcome(status: SessionStatus): 'completed' | 'interrupted' | 'abandoned' {
  return status === 'interrupted' || status === 'abandoned' ? status : 'completed';
}

export function checkConsistency(s: ConsistencyInput): ConsistencyResult {
  const problem = structuralProblem(s);
  if (problem) return { state: 'not_verifiable', reason: 'malformed', detail: problem };
  if (!MATCHING_SCORING_VERSIONS.includes(s.scoringVersion) || !MATCHING_ASSESSMENT_VERSIONS[s.assessmentId].includes(s.assessmentVersion)) {
    return { state: 'not_verifiable', reason: 'version', detail: `${s.assessmentVersion} / ${s.scoringVersion}` };
  }
  const outcome = reconstructedOutcome(s.status);
  const result = computeSessionMetrics({
    assessmentId: s.assessmentId,
    trials: s.trials ?? [],
    timeLimitMs: s.timeLimitMs,
    timing: s.timing,
    interruptionCount: s.interruptionCount,
    status: outcome,
  });
  // The same derivation as saveRun (identical in every historical revision, protocol §2.2).
  const status: SessionStatus = outcome === 'completed' ? (result.validity.valid ? 'completed' : 'invalid') : outcome;
  const quality: SessionQuality = status === 'completed' ? result.quality : 'invalid';
  const mismatch = (detail: string): ConsistencyResult => ({ state: 'inconsistent', reason: 'mismatch', detail });
  if (status !== s.status) return mismatch(`status: ${s.status} vs ${status}`);
  if (quality !== s.quality) return mismatch(`quality: ${s.quality} vs ${quality}`);
  const metricDiff = metricsDifference(s.metrics, result.metrics);
  if (metricDiff) return mismatch(metricDiff);
  if (!reasonsMatch(s.scoringVersion, s.invalidReasons, result.validity.reasons)) {
    return mismatch(`reasons: [${s.invalidReasons.join(',')}] vs [${result.validity.reasons.join(',')}]`);
  }
  return { state: 'consistent', reason: null, detail: null };
}
