import { isFiniteNumber, median } from '@/core/statistics';
import { eligibleValue } from '@/core/lifestyle/eligibility';
import type { ActiveLifestyleVariable, LifestyleLog } from '@/types/lifestyle';
import { localDateToDayNumber } from './dates';

export const LIFESTYLE_PAIRS = [
  { variable: 'shortVideoMin', outcome: 'stress' },
  { variable: 'shortVideoMin', outcome: 'focus' },
  { variable: 'sleepHours', outcome: 'focus' },
  { variable: 'screenTimeMin', outcome: 'sleepHours' },
] as const satisfies readonly { variable: ActiveLifestyleVariable; outcome: ActiveLifestyleVariable }[];

export type LifestylePair = (typeof LIFESTYLE_PAIRS)[number];

const weeklyVariables = ['shortVideoMin', 'sleepHours', 'stress', 'focus', 'screenTimeMin'] as const;
type WeeklyVariable = (typeof weeklyVariables)[number];

const minStep: Record<WeeklyVariable, number> = {
  shortVideoMin: 30, sleepHours: 0.5, stress: 2.5, focus: 2.5, screenTimeMin: 30,
};

export interface ObservationConfig {
  windowDays?: number;
  minDays?: number;
}

export type EarlyObservation = LifestylePair & {
  n: number;
  nLow: number;
  nHigh: number;
  lowMedian: number | null;
  highMedian: number | null;
  agreeingDays: number;
} & (
  | { status: 'insufficient'; reason: 'too_few_days' | 'too_few_per_group' | 'non_finite';
      difference: null; direction: null; reportable: false }
  | { status: 'ok'; difference: number; direction: 'positive' | 'negative' | 'flat'; reportable: boolean }
);

export interface WeekComparison {
  variable: WeeklyVariable;
  status: 'ok' | 'insufficient';
  nCurrent: number;
  nPrevious: number;
  currentMedian: number | null;
  previousMedian: number | null;
  change: number | null;
}

/** First log per date. Prefer personal data if demo and personal logs are mixed. */
function recent(logs: readonly LifestyleLog[], today: string, days: number) {
  const end = localDateToDayNumber(today);
  const byAge = new Map<number, LifestyleLog>();
  if (end === null) return byAge;
  const demoOnly = logs.every((log) => log.isDemo);
  for (const log of logs) {
    if (log.isDemo && !demoOnly) continue;
    const day = localDateToDayNumber(log.localDate);
    if (day === null) continue;
    const age = end - day;
    if (age >= 0 && age < days && !byAge.has(age)) byAge.set(age, log);
  }
  return byAge;
}

function finiteMedian(values: number[]) {
  const value = median(values);
  return isFiniteNumber(value) ? value : null;
}

export function earlyObservations(
  logs: readonly LifestyleLog[],
  today: string,
  cfg: ObservationConfig = {},
): EarlyObservation[] {
  const windowDays = isFiniteNumber(cfg.windowDays) ? Math.max(1, Math.floor(cfg.windowDays)) : 28;
  const minDays = isFiniteNumber(cfg.minDays) ? Math.max(7, Math.ceil(cfg.minDays)) : 7;
  const rows = Array.from(recent(logs, today, windowDays).values());
  return LIFESTYLE_PAIRS.map((pair): EarlyObservation => {
    const complete = rows.flatMap((row) => {
      const x = eligibleValue(pair.variable, row[pair.variable]);
      const y = eligibleValue(pair.outcome, row[pair.outcome]);
      return isFiniteNumber(x) && isFiniteNumber(y) ? [{ x, y }] : [];
    });
    const split = finiteMedian(complete.map(({ x }) => x));
    // Ties count toward the paired-day minimum but belong to neither group.
    const low: number[] = [];
    const high: number[] = [];
    if (split !== null) {
      for (const { x, y } of complete) {
        if (x < split) low.push(y);
        if (x > split) high.push(y);
      }
    }
    const lowMedian = finiteMedian(low);
    const highMedian = finiteMedian(high);
    const n = complete.length;
    const summary = { ...pair, n, nLow: low.length, nHigh: high.length, lowMedian, highMedian };
    const insufficient = {
      ...summary, status: 'insufficient', reportable: false, agreeingDays: 0,
      difference: null, direction: null,
    } as const;
    if (n < minDays) return { ...insufficient, reason: 'too_few_days' };
    if (split === null) return { ...insufficient, reason: 'non_finite' };
    if (low.length < 3 || high.length < 3) return { ...insufficient, reason: 'too_few_per_group' };
    if (lowMedian === null || highMedian === null) return { ...insufficient, reason: 'non_finite' };
    const difference = highMedian - lowMedian;
    if (!isFiniteNumber(difference)) return { ...insufficient, reason: 'non_finite' };
    const reportable = Math.abs(difference) >= minStep[pair.outcome];
    return {
      ...summary, status: 'ok', difference, reportable,
      direction: difference > 0 ? 'positive' : difference < 0 ? 'negative' : 'flat',
      agreeingDays: reportable
        ? low.filter((y) => difference > 0 ? y < highMedian : y > highMedian).length
        : 0,
    };
  });
}

export function weekOverWeek(logs: readonly LifestyleLog[], today: string): WeekComparison[] {
  const rows = recent(logs, today, 14);
  return weeklyVariables.map((variable) => {
    const current: number[] = [];
    const previous: number[] = [];
    for (const [age, log] of rows) {
      const value = eligibleValue(variable, log[variable]);
      if (value !== null) (age < 7 ? current : previous).push(value);
    }
    const currentMedian = finiteMedian(current);
    const previousMedian = finiteMedian(previous);
    const change = current.length >= 3 && previous.length >= 3 &&
      currentMedian !== null && previousMedian !== null ? currentMedian - previousMedian : null;
    return {
      variable, nCurrent: current.length, nPrevious: previous.length, currentMedian, previousMedian,
      status: isFiniteNumber(change) ? 'ok' : 'insufficient',
      change: isFiniteNumber(change) ? change : null,
    };
  });
}
