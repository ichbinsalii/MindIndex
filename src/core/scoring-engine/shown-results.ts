/**
 * What the screens and the report show for a task: one everyday quantity per task and the recent
 * results before a given day. Descriptive only. Nothing here enters a baseline, a relative score
 * or a comparison, and nothing says whether a result is good (docs/SCORING_SPEC.md §9.11).
 */
import { ATTENTION_CONFIG } from '../assessment-engine/tasks/sustainedAttention';
import { NBACK_CONFIG } from '../assessment-engine/tasks/workingMemory';
import type { AssessmentId, AssessmentMode, MetricValues } from '../assessment-engine/types';
import { dPrime, median } from '../statistics';
import { DEFAULT_BASELINE_CONFIG, firstSessionPerDay } from './baseline';
import { parseUtc } from './dates';
import type { SessionQuality } from './task-scoring';

/** Bump when a quantity, the window or the range rule changes. Independent of SCORING_VERSION. */
export const SHOWN_RESULTS_VERSION = 'shown-1.0.0';

/** Engineering defaults, equal to the calibration rule so the app counts days in one way. */
export const RECENT_WINDOW = DEFAULT_BASELINE_CONFIG.referenceSessions;
export const RECENT_MINIMUM = DEFAULT_BASELINE_CONFIG.minSessions;

export interface ShownSession {
  assessmentId: AssessmentId;
  mode: AssessmentMode;
  metrics: MetricValues;
  isDemo?: boolean;
}

/** Exact counts of a go/no-go or two-back run. */
export interface ResultCounts {
  /** Trials that called for a tap, and how many of them got none. */
  targets: number;
  missed: number;
  /** Trials that called for no tap, and how many of them got one. */
  others: number;
  tapped: number;
}

/** Trials of a run that call for a tap (targets) and that do not (others). */
export function trialDesign(id: AssessmentId, mode: AssessmentMode): { targets: number; others: number } | null {
  if (id === 'sustained_attention') {
    const { go, nogo } = ATTENTION_CONFIG.scored[mode];
    return { targets: go, others: nogo };
  }
  if (id === 'working_memory_nback') {
    const { length, targets } = NBACK_CONFIG.scored[mode];
    return { targets, others: length - targets };
  }
  return null;
}

/** Stored rates are count / trials, so a whole number must come back. Anything else is not guessed. */
function wholeCount(rate: number | undefined, trials: number): number | null {
  if (rate === undefined || !Number.isFinite(rate)) return null;
  const count = Math.round(rate * trials);
  return count >= 0 && count <= trials && Math.abs(rate * trials - count) < 1e-6 ? count : null;
}

/**
 * Counts from the stored metrics. Null for the other two tasks, and null unless the record fits the
 * planned run: the same number of trials, whole counts from both rates, and the stored d′ that these
 * counts give. d′ depends on how many trials were targets, so it exposes another split of the same
 * number of trials (docs/SCORING_SPEC.md §9.11). Sample data has a simulated d′ and the whole counts
 * closest to it, so only its counts are checked.
 */
export function resultCounts({ assessmentId, mode, metrics, isDemo }: ShownSession): ResultCounts | null {
  const design = trialDesign(assessmentId, mode);
  if (!design || metrics.scored_trial_count !== design.targets + design.others) return null;
  const attention = assessmentId === 'sustained_attention';
  const hits = attention ? null : wholeCount(metrics.nback_hit_rate, design.targets);
  const missed = attention ? wholeCount(metrics.omission_rate, design.targets) : hits === null ? null : design.targets - hits;
  const tapped = wholeCount(attention ? metrics.commission_rate : metrics.nback_false_alarm_rate, design.others);
  if (missed === null || tapped === null) return null;
  if (isDemo) return { ...design, missed, tapped };
  const expected = dPrime(design.targets - missed, missed, tapped, design.others - tapped);
  const stored = attention ? metrics.dprime : metrics.nback_dprime;
  if (expected === null || stored === undefined || !(Math.abs(stored - expected) < 1e-6)) return null;
  return { ...design, missed, tapped };
}

/**
 * Correct and wrong answers of a timed symbol run, from the stored rate, error share and time
 * limit. Null when they do not come back as whole numbers.
 */
export function answerCounts(session: ShownSession & { timeLimitMs: number | null }): { correct: number; wrong: number; seconds: number } | null {
  const { assessmentId, metrics, timeLimitMs } = session;
  const { correct_per_min: rate, error_rate: errors } = metrics;
  if (assessmentId !== 'symbol_match' || !timeLimitMs || timeLimitMs < 0 || rate === undefined || errors === undefined || !(errors < 1)) return null;
  const correct = Math.round((rate * timeLimitMs) / 60_000);
  const wrong = Math.round((correct * errors) / (1 - errors));
  const exact = Math.abs((rate * timeLimitMs) / 60_000 - correct) < 1e-6 && Math.abs(errors * (correct + wrong) - wrong) < 1e-6;
  return exact && correct >= 0 && wrong >= 0 ? { correct, wrong, seconds: timeLimitMs / 1000 } : null;
}

/** Decimals a shown value is rounded to, before anything is counted or compared with it. */
const SHOWN_DECIMALS: Record<AssessmentId, number> = {
  reaction_time: 0,
  sustained_attention: 1,
  working_memory_nback: 1,
  symbol_match: 1,
};

export function roundShown(id: AssessmentId, value: number): number {
  const factor = 10 ** SHOWN_DECIMALS[id];
  return Math.round(value * factor) / factor;
}

/** Trials of the daily run; mistakes of longer runs are expressed per this many trials. */
export function dailyTrials(id: AssessmentId): number | null {
  const design = trialDesign(id, 'daily');
  return design ? design.targets + design.others : null;
}

/**
 * The quantity on the screens, unrounded: median reaction time (ms), correct answers per minute,
 * or mistakes (missed plus needless taps) per daily run length. Null when it cannot be derived.
 */
export function shownValue(session: ShownSession): number | null {
  const { assessmentId: id, metrics } = session;
  const own = id === 'reaction_time' ? metrics.rt_median_ms : id === 'symbol_match' ? metrics.correct_per_min : null;
  if (own !== null) return own !== undefined && Number.isFinite(own) ? own : null;
  const counts = resultCounts(session);
  const daily = dailyTrials(id);
  if (!counts || daily === null) return null;
  return ((counts.missed + counts.tapped) * daily) / (counts.targets + counts.others);
}

export interface ShownPoint {
  sessionId: string;
  startedAtUtc: string;
  localDate: string;
  value: number;
  quality: SessionQuality;
  installId: string;
  assessmentVersion: string;
}

/** The day whose earlier results are asked for, and the set-up they have to share. */
export interface RecentAnchor {
  localDate: string;
  installId: string;
  assessmentVersion: string;
}

export interface RecentResults {
  /** Earlier results that qualify, at most RECENT_WINDOW. */
  n: number;
  /** Null below RECENT_MINIMUM results. `within` counts the results that show a value in [lo, hi]. */
  range: { lo: number; hi: number; within: number } | null;
}

/**
 * The last usable results of one task before `anchor.localDate`: one per day, after the
 * familiarisation sessions, same task version and same app installation.
 *
 * The range runs from the result after the lowest quarter to the result before the highest quarter
 * (quarters rounded down). Both ends are results the person had. The count is counted on the shown
 * values, so "8 of your last 14 results" stays true with ties and after rounding.
 */
export function recentResults(
  id: AssessmentId,
  points: readonly ShownPoint[],
  anchor: RecentAnchor,
  recalibratedAfterUtc?: string,
): RecentResults {
  const cut = recalibratedAfterUtc === undefined ? null : parseUtc(recalibratedAfterUtc);
  // As in the baseline: an unreadable recalibration time must not bring the old history back.
  if (recalibratedAfterUtc !== undefined && cut === null) return { n: 0, range: null };
  const values = firstSessionPerDay(points)
    .filter((p) => p.quality === 'usable' && (cut === null || p.t > cut))
    .slice(DEFAULT_BASELINE_CONFIG.familiarizationSessions)
    .filter((p) =>
      p.localDate < anchor.localDate &&
      p.installId === anchor.installId &&
      p.assessmentVersion === anchor.assessmentVersion)
    .slice(-RECENT_WINDOW)
    .map((p) => roundShown(id, p.value))
    .sort((a, b) => a - b);
  const n = values.length;
  if (n < RECENT_MINIMUM) return { n, range: null };
  const outside = Math.floor(n / 4);
  const lo = values[outside]!;
  const hi = values[n - 1 - outside]!;
  return { n, range: { lo, hi, within: values.filter((v) => v >= lo && v <= hi).length } };
}

export interface PeriodResults {
  /** Days whose first valid result is usable, and days whose first valid result is limited. */
  usable: number;
  limited: number;
  /** Median of the usable results as shown. Null without one, or when `mixed`. */
  median: number | null;
  /** The usable results come from more than one phone, installation or task version. */
  mixed: boolean;
}

/** What a period (both ends included) adds up to for one task. No comparison with another period. */
export function periodResults(id: AssessmentId, points: readonly ShownPoint[], from: string, to: string): PeriodResults {
  const days = firstSessionPerDay(points).filter((p) => p.localDate >= from && p.localDate <= to);
  const usable = days.filter((p) => p.quality === 'usable');
  const mixed = new Set(usable.map((p) => `${p.installId}\u0000${p.assessmentVersion}`)).size > 1;
  return {
    usable: usable.length,
    limited: days.length - usable.length,
    median: mixed ? null : median(usable.map((p) => roundShown(id, p.value))),
    mixed,
  };
}
