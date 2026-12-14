import type { AssessmentId, TrialOutcome, TrialRecord } from '@/core/assessment-engine/types';
import { hasValidRt, isScoredTrial } from '@/core/scoring-engine';
import { median, quantile } from '@/core/statistics';
import type { StoredSession } from '@/services/database/repositories';

export interface TrialSummary {
  /** Non-practice trials that were not interrupted. */
  trials: number;
  outcomes: Partial<Record<TrialOutcome, number>>;
  /** Response times of correct responses with clean timing (ms), sorted ascending. */
  rts: number[];
  rtMedian: number | null;
  rtP10: number | null;
  rtP90: number | null;
  /** Chronological, without practice or interrupted trials. No stimuli or raw responses. */
  rows: { outcome: TrialOutcome; time: number | null; middle: boolean }[];
}

// Match the outcome filters in session-metrics for each task. A correct outcome
// can count towards accuracy even when its timing is unsuitable for an RT statistic.
function includesTime(trial: TrialRecord, task?: AssessmentId): boolean {
  if (!hasValidRt(trial)) return false;
  if (task === 'reaction_time') return trial.outcome === 'hit';
  if (task === 'symbol_match') return trial.outcome === 'correct';
  if (task) return trial.outcome === 'hit' && trial.expectsResponse === true;
  return trial.outcome === 'hit' || trial.outcome === 'correct';
}

/** Descriptive only. Never writes a score or feeds a baseline. */
export function summarizeTrials(trials: readonly TrialRecord[], task?: AssessmentId): TrialSummary {
  const outcomes: Partial<Record<TrialOutcome, number>> = {};
  const rows = trials.filter(isScoredTrial).map((tr) => {
    outcomes[tr.outcome] = (outcomes[tr.outcome] ?? 0) + 1;
    return { outcome: tr.outcome, time: includesTime(tr, task) ? tr.rtMs : null, middle: false };
  });
  const sorted = rows.filter((row) => row.time !== null).sort((a, b) => a.time! - b.time!);
  const rts = sorted.map((row) => row.time!);
  // Select the middle positions, not all values tied at the median.
  if (sorted.length) {
    sorted[Math.floor((sorted.length - 1) / 2)]!.middle = true;
    sorted[Math.floor(sorted.length / 2)]!.middle = true;
  }
  return {
    rows,
    trials: rows.length,
    outcomes,
    rts,
    rtMedian: median(rts),
    rtP10: quantile(rts, 0.1),
    rtP90: quantile(rts, 0.9),
  };
}

export interface QualitySummary {
  runs: number;
  usable: number;
  limited: number;
  notScored: number;
  /** Reasons runs were not scored, most frequent first. */
  reasons: { reason: string; count: number }[];
}

/** Measurement-quality overview for one task's recent runs. */
export function summarizeQuality(sessions: readonly StoredSession[]): QualitySummary {
  const reasons = new Map<string, number>();
  let usable = 0;
  let limited = 0;
  let notScored = 0;
  for (const s of sessions) {
    if (s.status === 'completed' && s.quality === 'usable') usable += 1;
    else if (s.status === 'completed' && s.quality === 'limited') limited += 1;
    else {
      notScored += 1;
      const rs = s.invalidReasons.length ? s.invalidReasons : [s.status];
      for (const r of new Set(rs)) reasons.set(r, (reasons.get(r) ?? 0) + 1);
    }
  }
  return {
    runs: sessions.length,
    usable,
    limited,
    notScored,
    reasons: [...reasons].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)),
  };
}
