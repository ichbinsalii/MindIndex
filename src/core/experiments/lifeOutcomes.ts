/**
 * Everyday measures of a habit plan: day counts and medians before and during it.
 * No test and no sentence about a direction. Never used in performance scoring.
 * See SCORING_SPEC §9.7.
 */
import { isCurrentRating } from '../lifestyle/eligibility';
import { isFiniteNumber, median } from '../statistics';
import type { ExperimentRecord } from './index';

/** Logged days the reference period needs for a plan to start at once, and each period for a median. */
export const MIN_LOGGED_DAYS = 5;

export type LifeMetric =
  | 'sleepHours'
  | 'focus'
  | 'screenTimeMin'
  | 'shortVideoMin';

export type LifeDay = {
  localDate: string;
} & Record<LifeMetric, number | null>;

type LifeOutcome = {
  preN: number;
  duringN: number;
} & (
  | {
      status: 'ok';
      preMedian: number;
      duringMedian: number;
    }
  | {
      status: 'insufficient';
      preMedian: null;
      duringMedian: null;
    }
);

export type LifeOutcomes = Record<LifeMetric, LifeOutcome>;

interface MetricConfig {
  min: number;
  max: number;
  /** Number of display increments per unit. */
  scale: number;
}

const CONFIG: Record<LifeMetric, MetricConfig> = {
  sleepHours: { min: 0, max: 24, scale: 12 },
  focus: { min: 0, max: 10, scale: 10 },
  screenTimeMin: { min: 0, max: 1440, scale: 1 },
  shortVideoMin: { min: 0, max: 1440, scale: 1 },
};

function compareMetric(
  days: readonly LifeDay[],
  startDate: string,
  metric: LifeMetric,
  required: number,
): LifeOutcome {
  const { min, max, scale } = CONFIG[metric];
  const pre: number[] = [];
  const during: number[] = [];

  for (const day of days) {
    const value = day[metric];
    if (!isFiniteNumber(value) || value < min || value > max) continue;
    if (metric === 'focus' && !isCurrentRating(value)) continue;

    if (day.localDate < startDate) {
      pre.push(value);
    } else {
      during.push(value);
    }
  }

  const counts = { preN: pre.length, duringN: during.length };

  const insufficient: LifeOutcome = {
    ...counts,
    status: 'insufficient',
    preMedian: null,
    duringMedian: null,
  };

  if (pre.length < required || during.length < required) {
    return insufficient;
  }

  const preMedian = median(pre);
  const duringMedian = median(during);

  if (!isFiniteNumber(preMedian) || !isFiniteNumber(duringMedian)) return insufficient;

  return {
    ...counts,
    status: 'ok',
    preMedian: Math.round(preMedian * scale) / scale,
    duringMedian: Math.round(duringMedian * scale) / scale,
  };
}

/**
 * Describe daily observations in the plan's local-date windows.
 *
 * Input dates are canonical YYYY-MM-DD strings.
 * The last row for each local date replaces the entire earlier row,
 * including null fields. Each date contributes at most once per metric.
 *
 * The caller supplies observations from one isolated data set.
 * Missing observations are never imputed.
 */
export function compareLifeOutcomes(
  daily: readonly LifeDay[],
  plan: Pick<ExperimentRecord, 'referenceStart' | 'startDate' | 'endDate'>,
  minPerPeriod: number = MIN_LOGGED_DAYS,
): LifeOutcomes {
  const required = isFiniteNumber(minPerPeriod)
    ? Math.max(3, Math.ceil(minPerPeriod))
    : MIN_LOGGED_DAYS;

  const byDate = new Map<string, LifeDay>();

  for (const day of daily) {
    if (day.localDate < plan.referenceStart || day.localDate > plan.endDate) {
      continue;
    }
    byDate.set(day.localDate, day);
  }

  const days = Array.from(byDate.values());

  return {
    sleepHours: compareMetric(days, plan.startDate, 'sleepHours', required),
    focus: compareMetric(days, plan.startDate, 'focus', required),
    screenTimeMin: compareMetric(days, plan.startDate, 'screenTimeMin', required),
    shortVideoMin: compareMetric(days, plan.startDate, 'shortVideoMin', required),
  };
}
