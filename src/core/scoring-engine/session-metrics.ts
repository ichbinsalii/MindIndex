/**
 * Per-session metric extraction, validity and quality classification.
 * Deterministic: depends only on its input. All thresholds are initial
 * engineering assumptions requiring validation (docs/SCORING_SPEC.md).
 */
import type {
  AssessmentId,
  MetricValues,
  SessionStatus,
  TimingReport,
  TrialRecord,
} from '@/core/assessment-engine/types';
import {
  coefficientOfVariation,
  dPrime,
  isFiniteNumber,
  mad,
  median,
} from '@/core/statistics';
import type { SessionQuality } from './task-scoring';

/** RTs below this are treated as anticipations regardless of task-module flags. */
export const MIN_PLAUSIBLE_RT_MS = 100;
/** Reaction-time task: a valid RT above this counts as a lapse. */
export const LAPSE_THRESHOLD_MS = 500;

export const VALIDITY_RULES = {
  reaction_time: { minValidRts: 8, minValidRtRatio: 0.6, maxFalseStartRatio: 0.3 },
  sustained_attention: { minGo: 20, minNoGo: 5, maxOmissionRate: 0.5, minRtsForCv: 5 },
  working_memory_nback: { minTargets: 5, minNonTargets: 10, minResponses: 1 },
  symbol_match: { minResponses: 10, maxErrorRate: 0.5 },
} as const;

export interface SessionMetricsInput {
  assessmentId: AssessmentId;
  trials: readonly TrialRecord[];
  timeLimitMs: number | null;
  timing: TimingReport;
  interruptionCount: number;
  status: SessionStatus;
}

export interface SessionMetricsResult {
  metrics: MetricValues;
  validity: { valid: boolean; reasons: string[] };
  quality: SessionQuality;
}

/** Practice and interrupted trials never contribute to any metric. */
export function isScoredTrial(t: TrialRecord): boolean {
  return !t.practice && !t.flags.includes('interrupted');
}

/** Trial whose RT may enter RT statistics. */
export function hasValidRt(t: TrialRecord): boolean {
  return (
    isFiniteNumber(t.rtMs) &&
    t.rtMs >= MIN_PLAUSIBLE_RT_MS &&
    !t.flags.includes('timing_unstable') &&
    !t.flags.includes('anticipation')
  );
}

/**
 * A scored trial with no exclusion condition at all (used for the common
 * `valid_trial_count`): no timing/anticipation flag, not a false start, and no
 * implausibly fast or negative RT.
 */
function isCleanTrial(t: TrialRecord): boolean {
  if (t.outcome === 'false_start') return false;
  if (t.flags.includes('timing_unstable') || t.flags.includes('anticipation')) return false;
  if (t.rtMs !== null && !(isFiniteNumber(t.rtMs) && t.rtMs >= MIN_PLAUSIBLE_RT_MS)) return false;
  return true;
}

function setIf(metrics: MetricValues, key: keyof MetricValues, v: number | null): void {
  if (v !== null && Number.isFinite(v)) metrics[key] = v;
}

function ratio(num: number, den: number): number | null {
  return den > 0 ? num / den : null;
}

function count(trials: readonly TrialRecord[], pred: (t: TrialRecord) => boolean): number {
  let n = 0;
  for (const t of trials) if (pred(t)) n++;
  return n;
}

function scoreReaction(scored: readonly TrialRecord[], m: MetricValues, reasons: string[]): void {
  const rule = VALIDITY_RULES.reaction_time;
  const rts = scored.filter((t) => t.outcome === 'hit' && hasValidRt(t)).map((t) => t.rtMs as number);
  const falseStarts = count(scored, (t) => t.outcome === 'false_start');
  setIf(m, 'rt_median_ms', median(rts));
  setIf(m, 'rt_mad_ms', mad(rts));
  m.false_start_count = falseStarts;
  m.lapse_count = rts.filter((rt) => rt > LAPSE_THRESHOLD_MS).length;

  const n = scored.length;
  if (rts.length < rule.minValidRts) reasons.push('too_few_valid_trials');
  if (n > 0 && rts.length / n < rule.minValidRtRatio) reasons.push('low_valid_trial_ratio');
  if (n > 0 && falseStarts / n > rule.maxFalseStartRatio) reasons.push('too_many_false_starts');
}

function scoreSustained(scored: readonly TrialRecord[], m: MetricValues, reasons: string[]): void {
  const rule = VALIDITY_RULES.sustained_attention;
  const go = scored.filter((t) => t.expectsResponse === true);
  const nogo = scored.filter((t) => t.expectsResponse === false);
  const hits = count(go, (t) => t.outcome === 'hit');
  const misses = count(go, (t) => t.outcome === 'miss');
  const fa = count(nogo, (t) => t.outcome === 'false_alarm');
  const cr = count(nogo, (t) => t.outcome === 'correct_rejection');
  const goRts = go.filter((t) => t.outcome === 'hit' && hasValidRt(t)).map((t) => t.rtMs as number);

  const omission = ratio(misses, go.length);
  setIf(m, 'omission_rate', omission);
  setIf(m, 'commission_rate', ratio(fa, nogo.length));
  setIf(m, 'go_rt_median_ms', median(goRts));
  if (goRts.length >= rule.minRtsForCv) setIf(m, 'go_rt_cv', coefficientOfVariation(goRts));
  setIf(m, 'dprime', dPrime(hits, misses, fa, cr));

  if (go.length < rule.minGo) reasons.push('too_few_go_trials');
  if (nogo.length < rule.minNoGo) reasons.push('too_few_nogo_trials');
  if (omission !== null && omission >= rule.maxOmissionRate) reasons.push('high_omission_rate');
}

function scoreNback(scored: readonly TrialRecord[], m: MetricValues, reasons: string[]): void {
  const rule = VALIDITY_RULES.working_memory_nback;
  const targets = scored.filter((t) => t.expectsResponse === true);
  const nonTargets = scored.filter((t) => t.expectsResponse === false);
  const hits = count(targets, (t) => t.outcome === 'hit');
  const misses = count(targets, (t) => t.outcome === 'miss');
  const fa = count(nonTargets, (t) => t.outcome === 'false_alarm');
  const cr = count(nonTargets, (t) => t.outcome === 'correct_rejection');
  const responses = count(scored, (t) => t.response !== null);
  const hitRts = targets
    .filter((t) => t.outcome === 'hit' && hasValidRt(t))
    .map((t) => t.rtMs as number);

  setIf(m, 'nback_hit_rate', ratio(hits, targets.length));
  setIf(m, 'nback_false_alarm_rate', ratio(fa, nonTargets.length));
  setIf(m, 'nback_accuracy', ratio(hits + cr, scored.length));
  setIf(m, 'nback_dprime', dPrime(hits, misses, fa, cr));
  setIf(m, 'nback_rt_median_ms', median(hitRts));

  if (targets.length < rule.minTargets) reasons.push('too_few_targets');
  if (nonTargets.length < rule.minNonTargets) reasons.push('too_few_nontargets');
  if (responses < rule.minResponses) reasons.push('no_responses');
}

function scoreSymbolMatch(
  scored: readonly TrialRecord[],
  timeLimitMs: number | null,
  m: MetricValues,
  reasons: string[],
): void {
  const rule = VALIDITY_RULES.symbol_match;
  const correct = count(scored, (t) => t.outcome === 'correct');
  const incorrect = count(scored, (t) => t.outcome === 'incorrect');
  const responses = correct + incorrect;

  let minutes: number | null = null;
  if (isFiniteNumber(timeLimitMs) && timeLimitMs > 0) {
    minutes = timeLimitMs / 60000;
  } else {
    // No fixed time limit: use the observed span from first stimulus onset to
    // last response, so the rate reflects the time actually spent.
    const onsets = scored.map((t) => t.onsetMs).filter(isFiniteNumber);
    const resp = scored.map((t) => t.responseMs).filter(isFiniteNumber);
    if (onsets.length > 0 && resp.length > 0) {
      const span = Math.max(...resp) - Math.min(...onsets);
      if (span > 0) minutes = span / 60000;
    }
  }
  if (minutes !== null) setIf(m, 'correct_per_min', correct / minutes);
  const errorRate = ratio(incorrect, responses);
  setIf(m, 'error_rate', errorRate);
  setIf(
    m,
    'choice_rt_median_ms',
    median(scored.filter((t) => t.outcome === 'correct' && hasValidRt(t)).map((t) => t.rtMs as number)),
  );

  if (responses < rule.minResponses) reasons.push('too_few_responses');
  if (errorRate !== null && errorRate > rule.maxErrorRate) reasons.push('high_error_rate');
  if (minutes === null) reasons.push('no_duration');
}

/**
 * Compute task metrics, validity and quality for one session.
 * Raw metrics are computed even for invalid/non-completed sessions (so the raw
 * record is preserved and inspectable) but such sessions get quality 'invalid'
 * and must not enter baselines or scores.
 */
/** Share of timing-unstable trials above which a failed run is attributed to timing. */
export const TIMING_UNSTABLE_REASON_SHARE = 0.25;

export function computeSessionMetrics(input: SessionMetricsInput): SessionMetricsResult {
  const scored = input.trials.filter(isScoredTrial);
  const metrics: MetricValues = {
    scored_trial_count: scored.length,
    valid_trial_count: count(scored, isCleanTrial),
  };
  const reasons: string[] = [];
  if (input.status !== 'completed') reasons.push(input.status);
  if (scored.length === 0) reasons.push('no_scored_trials');

  switch (input.assessmentId) {
    case 'reaction_time':
      scoreReaction(scored, metrics, reasons);
      break;
    case 'sustained_attention':
      scoreSustained(scored, metrics, reasons);
      break;
    case 'working_memory_nback':
      scoreNback(scored, metrics, reasons);
      break;
    case 'symbol_match':
      scoreSymbolMatch(scored, input.timeLimitMs, metrics, reasons);
      break;
  }

  // Timing quality matters most for the RT-primary task: a poor clock makes
  // its primary metric meaningless, whereas accuracy-based tasks are only
  // degraded (their RT-derived secondary metrics become less trustworthy).
  let limited = false;
  const isRtTask = input.assessmentId === 'reaction_time';
  if (input.timing.quality === 'poor') {
    if (isRtTask) reasons.push('timing_poor');
    else limited = true;
  } else if (input.timing.quality === 'fair' && isRtTask) {
    limited = true;
  }
  if (input.status === 'completed' && input.interruptionCount > 0) limited = true;

  // Honest reason: when a run failed and a large share of its trials had unreliable timing,
  // the device/timing is the primary explanation, not the person (affects the message only).
  const unstableShare =
    scored.length > 0 ? count(scored, (t) => t.flags.includes('timing_unstable')) / scored.length : 0;
  if (
    input.status === 'completed' &&
    reasons.length > 0 &&
    unstableShare >= TIMING_UNSTABLE_REASON_SHARE &&
    !reasons.includes('timing_poor')
  ) {
    reasons.unshift('timing_poor');
  }

  const valid = reasons.length === 0;
  const quality: SessionQuality = !valid ? 'invalid' : limited ? 'limited' : 'usable';
  return { metrics, validity: { valid, reasons }, quality };
}
