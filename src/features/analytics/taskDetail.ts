import type { TrialOutcome, TrialRecord } from '@/core/assessment-engine/types';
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
}

const RT_OUTCOMES: ReadonlySet<TrialOutcome> = new Set(['hit', 'correct']);

/** Descriptive per-trial view of one session; the scored metrics stay in the scoring engine. */
export function summarizeTrials(trials: readonly TrialRecord[]): TrialSummary {
  const used = trials.filter((tr) => !tr.practice && !tr.flags.includes('interrupted'));
  const outcomes: Partial<Record<TrialOutcome, number>> = {};
  for (const tr of used) outcomes[tr.outcome] = (outcomes[tr.outcome] ?? 0) + 1;
  const rts = used
    .filter(
      (tr) =>
        RT_OUTCOMES.has(tr.outcome) &&
        tr.rtMs !== null &&
        tr.rtMs > 0 &&
        !tr.flags.includes('timing_unstable') &&
        !tr.flags.includes('anticipation'),
    )
    .map((tr) => tr.rtMs!)
    .sort((a, b) => a - b);
  return {
    trials: used.length,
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
