import { hasAnalysisValue, isCurrentRating } from '@/core/lifestyle/eligibility';
import { DAILY_LOG_KEYS, type LifestyleLog } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

/** Check-in ratings asked on the first open of the day (CHANGE_LOOP_PLAN §9.2). */
export const CHECK_IN_KEYS = ['energy', 'mood'] as const;
export type CheckInKey = (typeof CHECK_IN_KEYS)[number];

/** Window the observations look back over (matches the early-observation window). */
const PROGRESS_WINDOW_DAYS = 28;
const EARLY_OBSERVATION_DAYS = 7;
const PATTERN_DAYS = 14;

export type Comparison = 'higher' | 'lower' | 'same';

/** Absolute ratings each day; the comparison with yesterday is computed, never asked for. */
export function compareWithYesterday(today: number | null, yesterday: number | null): Comparison | null {
  if (!isCurrentRating(today) || !isCurrentRating(yesterday)) return null;
  return today > yesterday ? 'higher' : today < yesterday ? 'lower' : 'same';
}

export function logFor(logs: readonly LifestyleLog[], date: string): LifestyleLog | null {
  return logs.find((l) => l.localDate === date) ?? null;
}

/** A check-in alone does not complete the daily log. Zero is a recorded value. */
export function hasDailyLog(log: LifestyleLog | null | undefined): boolean {
  return log != null && DAILY_LOG_KEYS.some((key) => log[key] != null);
}

export function yesterdayOf(today: string): string {
  return addDays(today, -1);
}

/** Distinct dates with eligible analytical data. Archived fields alone do not advance progress. */
export function loggedDays(logs: readonly LifestyleLog[], today: string, windowDays = PROGRESS_WINDOW_DAYS): number {
  const from = addDays(today, -(windowDays - 1));
  const dates = new Set<string>();
  for (const l of logs) {
    if (l.localDate < from || l.localDate > today) continue;
    if (hasAnalysisValue(l)) dates.add(l.localDate);
  }
  return dates.size;
}

export type DataProgress =
  | { stage: 'early'; done: number; target: typeof EARLY_OBSERVATION_DAYS }
  | { stage: 'pattern'; done: number; target: typeof PATTERN_DAYS }
  | null;

/** What the "one day is not enough" card shows; null once tested patterns are possible. */
export function dataProgress(days: number): DataProgress {
  if (days < EARLY_OBSERVATION_DAYS) return { stage: 'early', done: days, target: EARLY_OBSERVATION_DAYS };
  if (days < PATTERN_DAYS) return { stage: 'pattern', done: days, target: PATTERN_DAYS };
  return null;
}
