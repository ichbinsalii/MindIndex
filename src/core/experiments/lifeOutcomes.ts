/**
 * Everyday measures around a change marker: day counts and medians before and after it.
 * No test and no sentence about a direction. Never used in performance scoring.
 * See SCORING_SPEC §9.7.
 */
import { isCurrentRating } from '../lifestyle/eligibility';
import { isFiniteNumber, median } from '../statistics';
import type { ChangePeriods } from './index';

/** Logged days each side of a marker needs for a median. */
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
  afterN: number;
} & (
  | {
      status: 'ok';
      preMedian: number;
      afterMedian: number;
    }
  | {
      status: 'insufficient';
      preMedian: null;
      afterMedian: null;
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
  const after: number[] = [];

  for (const day of days) {
    const value = day[metric];
    if (!isFiniteNumber(value) || value < min || value > max) continue;
    if (metric === 'focus' && !isCurrentRating(value)) continue;

    if (day.localDate < startDate) {
      pre.push(value);
    } else if (day.localDate > startDate) {
      after.push(value);
    }
  }

  const counts = { preN: pre.length, afterN: after.length };

  const insufficient: LifeOutcome = {
    ...counts,
    status: 'insufficient',
    preMedian: null,
    afterMedian: null,
  };

  if (pre.length < required || after.length < required) {
    return insufficient;
  }

  const preMedian = median(pre);
  const afterMedian = median(after);

  if (!isFiniteNumber(preMedian) || !isFiniteNumber(afterMedian)) return insufficient;

  return {
    ...counts,
    status: 'ok',
    preMedian: Math.round(preMedian * scale) / scale,
    afterMedian: Math.round(afterMedian * scale) / scale,
  };
}

/**
 * Describe daily observations on both sides of a marker.
 *
 * The marked day counts on neither side: part of it lies before the change, and the sleep
 * logged on it is the night before.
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
  periods: ChangePeriods,
  minPerPeriod: number = MIN_LOGGED_DAYS,
): LifeOutcomes {
  const required = isFiniteNumber(minPerPeriod)
    ? Math.max(3, Math.ceil(minPerPeriod))
    : MIN_LOGGED_DAYS;

  const byDate = new Map<string, LifeDay>();

  for (const day of daily) {
    if (day.localDate < periods.referenceStart || day.localDate > periods.endDate) {
      continue;
    }
    byDate.set(day.localDate, day);
  }

  const days = Array.from(byDate.values());

  return {
    sleepHours: compareMetric(days, periods.startDate, 'sleepHours', required),
    focus: compareMetric(days, periods.startDate, 'focus', required),
    screenTimeMin: compareMetric(days, periods.startDate, 'screenTimeMin', required),
    shortVideoMin: compareMetric(days, periods.startDate, 'shortVideoMin', required),
  };
}
