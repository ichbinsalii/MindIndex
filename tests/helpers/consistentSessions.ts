/**
 * Test sessions whose stored outcome follows from their trials (P0-4). The demo generator stores
 * synthetic metrics without trials, which import now rejects as structurally invalid; tests that
 * build backup files from demo sessions convert them here: identity, dates and device are kept,
 * and the trials, metrics, status, quality, reasons, timing and time limit come from a
 * deterministic recorded run of the same task scored by the current scorer.
 */
import type { AssessmentId, SessionStatus, TrialRecord } from '@/core/assessment-engine/types';
import { computeSessionMetrics } from '@/core/scoring-engine';
import type { StoredSession } from '@/services/database/repositories';

import { RECORDED_RUNS, type RecordedRun } from './recordedRuns';

const USABLE: Record<AssessmentId, string> = {
  reaction_time: 'rt-usable',
  sustained_attention: 'att-usable',
  working_memory_nback: 'wm-usable',
  symbol_match: 'sym-usable',
};

export function recordedRun(name: string): RecordedRun {
  const r = RECORDED_RUNS.find((x) => x.name === name);
  if (!r) throw new Error(`unknown recorded run ${name}`);
  return r;
}

/** The fields saveRun derives from a run, exactly as it derives them. */
export function scoredFields(r: RecordedRun) {
  const res = computeSessionMetrics({ assessmentId: r.assessmentId, trials: r.trials, timeLimitMs: r.timeLimitMs, timing: r.timing, interruptionCount: r.interruptionCount, status: r.outcome });
  const status: SessionStatus = r.outcome === 'completed' ? (res.validity.valid ? 'completed' : 'invalid') : r.outcome;
  return {
    status,
    quality: status === 'completed' ? res.quality : ('invalid' as const),
    invalidReasons: res.validity.reasons,
    metrics: res.metrics,
    trials: r.trials.map((t) => ({ ...t, flags: [...t.flags] })) as TrialRecord[],
    timing: { ...r.timing },
    interruptionCount: r.interruptionCount,
    timeLimitMs: r.timeLimitMs,
  };
}

/** A demo-shaped session made consistent with a recorded run of its own task. */
export function consistent<T extends StoredSession>(s: T, runName: string = USABLE[s.assessmentId]): T & { trials: TrialRecord[] } {
  const r = recordedRun(runName);
  if (r.assessmentId !== s.assessmentId) throw new Error(`${runName} is not a ${s.assessmentId} run`);
  return { ...s, ...scoredFields(r) };
}
