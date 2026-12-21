/**
 * D1 (finding F-S4A-1): offline reconstruction of stimulus scheduling from a stored session.
 *
 * Diagnostic only. It reads stored trials and never changes a record, a flag or a score.
 *
 * Model (runner.ts, scored phase):
 *   anchor A_i   = moment the previous trial ended and `startTrial` ran
 *   emission E_i = A_i + foreperiod_i + d1   (d1: lateness of the foreperiod timer)
 *   onset    O_i = E_i + d2                  (d2: commit + wait for the onset callback)
 * The stored record gives O_i (`onsetMs`) and, for responded trials, the next anchor.
 * The estimate is  est_i = O_i − (A_i + foreperiod_i) = d1 + d2 (+ lateness of A_i when A_i is
 * itself a timer). Every term is ≥ 0, so est_i is an upper bound of d2, the quantity that
 * criterion (b) compares with 50 ms. d1 and d2 cannot be separated (see the finding, §3).
 * None of these times is the physical presentation of the stimulus.
 */
import { TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId, AssessmentMode, TrialRecord } from '@/core/assessment-engine/types';

/** `ONSET_LAG_LIMIT_MS` in runner.ts (not exported). */
export const ONSET_LAG_LIMIT_MS = 50;
/** `feedbackMs` passed by src/app/assessment/[mode].tsx. */
export const APP_FEEDBACK_MS = 700;
/** Stored times are rounded to 0.01 ms; allow for rounding and sub-ms timer registration. */
export const TOLERANCE_MS = 1;

export type D1Trial = Pick<
  TrialRecord,
  'index' | 'practice' | 'stimulus' | 'response' | 'onsetMs' | 'responseMs' | 'rtMs' | 'outcome' | 'flags'
>;

export interface D1Session {
  id: string;
  assessmentId: AssessmentId;
  assessmentVersion: string;
  mode: AssessmentMode;
  seed: number;
  trials: readonly D1Trial[];
}

export type Anchor = 'phase_start' | 'response' | 'window_end' | 'feedback_end';

export interface TrialEstimate {
  index: number;
  flagged: boolean;
  responded: boolean;
  outcome: D1Trial['outcome'];
  rtMs: number | null;
  intendedForeperiodMs: number;
  anchor: Anchor;
  /** True only when the anchor is a stored response time (no unknown timer lateness in it). */
  anchorExact: boolean;
  /** Upper bound of the onset lag d2 (ms); null for the first scored trial and for false starts. */
  estUpperMs: number | null;
  /** est ≤ 50 ms + tolerance: criterion (b) cannot have fired. */
  bExcluded: boolean;
  /** For flagged trials: criteria still consistent with the stored data. */
  candidates: ('a' | 'b' | 'c')[];
  /** Flagged, no response, (b) excluded: only (a) remains. */
  aProven: boolean;
}

export interface ReconstructionResult {
  sessionId: string;
  assessmentId: AssessmentId;
  ok: boolean;
  problem?: 'unknown_task' | 'version_mismatch' | 'plan_mismatch' | 'no_scored_trials';
  trials: TrialEstimate[];
  /** Estimates below −tolerance are impossible under the model: a failed reconstruction check. */
  negativeEstimates: number;
}

function isResponded(t: D1Trial): boolean {
  return t.response !== null && t.responseMs !== null;
}

export function reconstructSession(session: D1Session): ReconstructionResult {
  const base = { sessionId: session.id, assessmentId: session.assessmentId, trials: [], negativeEstimates: 0 };
  const task = TASKS[session.assessmentId];
  if (!task) return { ...base, ok: false, problem: 'unknown_task' };
  if (task.version !== session.assessmentVersion) return { ...base, ok: false, problem: 'version_mismatch' };

  const plan = task.buildPlan(session.seed, session.mode);
  const scored = session.trials.filter((t) => !t.practice).slice().sort((a, b) => a.index - b.index);
  if (scored.length === 0) return { ...base, ok: false, problem: 'no_scored_trials' };
  for (const t of scored) {
    const planned = plan.trials[t.index];
    if (!planned || planned.practice || task.serializeStimulus(planned.stimulus) !== t.stimulus) {
      return { ...base, ok: false, problem: 'plan_mismatch' };
    }
  }

  const out: TrialEstimate[] = [];
  let negative = 0;
  scored.forEach((t, k) => {
    const planned = plan.trials[t.index]!;
    const prev = k > 0 ? scored[k - 1]! : null;
    let anchor: Anchor = 'phase_start';
    let anchorMs: number | null = null;
    let anchorExact = false;
    if (prev) {
      if (prev.outcome === 'false_start' && prev.responseMs !== null) {
        anchor = 'feedback_end';
        anchorMs = prev.responseMs + APP_FEEDBACK_MS;
      } else if (isResponded(prev)) {
        anchor = 'response';
        anchorMs = prev.responseMs;
        anchorExact = true;
      } else {
        anchor = 'window_end';
        anchorMs = prev.onsetMs + plan.trials[prev.index]!.responseWindowMs;
      }
    }
    // A false start has no onset: its stored onsetMs is the scheduled onset (runner.ts, `record`).
    const est =
      anchorMs === null || t.outcome === 'false_start'
        ? null
        : Math.round((t.onsetMs - (anchorMs + planned.foreperiodMs)) * 100) / 100;
    if (est !== null && est < -TOLERANCE_MS) negative += 1;
    const bExcluded = est !== null && est <= ONSET_LAG_LIMIT_MS + TOLERANCE_MS;
    const flagged = t.flags.includes('timing_unstable');
    const responded = isResponded(t);
    const candidates: ('a' | 'b' | 'c')[] = [];
    if (flagged) {
      candidates.push('a');
      if (!bExcluded) candidates.push('b');
      if (responded && t.outcome !== 'false_start') candidates.push('c');
    }
    out.push({
      index: t.index,
      flagged,
      responded,
      outcome: t.outcome,
      rtMs: t.rtMs,
      intendedForeperiodMs: planned.foreperiodMs,
      anchor,
      anchorExact,
      estUpperMs: est,
      bExcluded,
      candidates,
      aProven: flagged && !responded && bExcluded,
    });
  });
  return { ...base, ok: true, trials: out, negativeEstimates: negative };
}

function quantiles(xs: number[]): string {
  if (xs.length === 0) return 'n = 0';
  const s = [...xs].sort((a, b) => a - b);
  const q = (p: number) => s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * p)))]!;
  return `n = ${s.length}, min ${q(0)}, median ${q(0.5)}, p90 ${q(0.9)}, max ${q(1)}`;
}

/** Plain-text summary for the owner and the finding. Contains no RT medians of the person. */
export function summarize(r: ReconstructionResult, responseWindowMs?: number): string {
  if (!r.ok) return `${r.assessmentId} ${r.sessionId}: not reconstructed (${r.problem})`;
  const flagged = r.trials.filter((t) => t.flagged);
  const unflagged = r.trials.filter((t) => !t.flagged);
  const est = (ts: TrialEstimate[], exact: boolean) =>
    ts.filter((t) => t.estUpperMs !== null && t.anchorExact === exact).map((t) => t.estUpperMs as number);
  const lines = [
    `${r.assessmentId} ${r.sessionId}: ${r.trials.length} scored, ${flagged.length} flagged timing_unstable, ${r.trials.filter((t) => t.outcome === 'false_start').length} false starts (no onset)`,
    `  impossible (negative) estimates: ${r.negativeEstimates}`,
    `  flagged with (b) excluded: ${flagged.filter((t) => t.bExcluded).length}; (b) possible: ${flagged.filter((t) => !t.bExcluded).length}`,
    `  flagged, no response, only (a) remains: ${flagged.filter((t) => t.aProven).length}`,
    `  flagged, responded ((a) or (c), plus (b) where possible): ${flagged.filter((t) => t.responded).length}`,
    `  est upper bound, exact anchor, flagged: ${quantiles(est(flagged, true))}`,
    `  est upper bound, exact anchor, unflagged: ${quantiles(est(unflagged, true))}`,
    `  est upper bound, timer anchor, flagged: ${quantiles(est(flagged, false))}`,
    `  est upper bound, timer anchor, unflagged: ${quantiles(est(unflagged, false))}`,
  ];
  if (responseWindowMs !== undefined) {
    const late = r.trials.filter((t) => t.rtMs !== null && t.rtMs > responseWindowMs - 50).length;
    lines.push(`  responses within 50 ms of the ${responseWindowMs} ms window end: ${late}`);
  }
  return lines.join('\n');
}
