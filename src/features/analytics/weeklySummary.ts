import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import {
  addDays,
  isEligibleForTrend,
  localDateToDayNumber,
  periodResults,
  type PeriodResults,
} from '@/core/scoring-engine';
import type { StoredSession } from '@/services/database/repositories';
import { hasRecordedValue } from '@/core/lifestyle/eligibility';
import type { LifestyleLog } from '@/types/lifestyle';

import type { Analytics } from './buildAnalytics';

export type TaskPeriod = PeriodResults & { id: AssessmentId; unscored: number };

export interface WeeklySummary {
  weekStart: string;
  weekEnd: string;
  /** Days with at least one completed session. */
  checkInDays: number;
  /** Runs this week that were not scored (interrupted, invalid). */
  unscoredRuns: number;
  /** Per task, in its own unit: median, days and runs that were not scored. */
  tasks: TaskPeriod[];
  /** Distinct nonempty historical log dates. Metric eligibility is counted by weekOverWeek. */
  loggedDays: number;
}

/** Monday of the ISO week containing `date` (YYYY-MM-DD). */
export function weekStartOf(date: string): string {
  const n = localDateToDayNumber(date);
  if (n === null) throw new Error('Invalid local date');
  // 1970-01-01 was a Thursday: (n + 3) % 7 → 0 = Monday.
  const dow = (((n + 3) % 7) + 7) % 7;
  return addDays(date, -dow)!;
}

/** Monday of the most recently completed local Monday–Sunday week. */
export function lastCompletedWeekStart(today: string): string {
  return addDays(weekStartOf(today), -7)!;
}

/** A canonical, real calendar date that is itself a Monday. */
export function isWeekStart(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    localDateToDayNumber(value) !== null &&
    weekStartOf(value) === value
  );
}

export type ReviewSession = Pick<
  StoredSession,
  'localDate' | 'mode' | 'isDemo'
>;

export type ReviewLog = Pick<LifestyleLog, 'localDate' | 'isDemo'>;

/**
 * Notification eligibility uses personal, non-practice activity only.
 * An interrupted eligible session can still appear in the review as
 * an unscored run. Lifestyle logs also qualify independently.
 */
export function hasPersonalWeekActivity(
  start: string,
  sessions: readonly ReviewSession[],
  logs: readonly ReviewLog[],
): boolean {
  const end = addDays(start, 6)!;
  return (
    sessions.some(
      (s) =>
        !s.isDemo &&
        isEligibleForTrend(s) &&
        within(s.localDate, start, end),
    ) ||
    logs.some(
      (l) => !l.isDemo && within(l.localDate, start, end),
    )
  );
}

/** The summary already receives the selected real or demo dataset. */
export function hasWeekActivity(
  summary: Pick<WeeklySummary, 'checkInDays' | 'loggedDays' | 'unscoredRuns'>,
): boolean {
  return (
    summary.checkInDays > 0 ||
    summary.loggedDays > 0 ||
    summary.unscoredRuns > 0
  );
}
const within = (d: string, a: string, b: string) => d >= a && d <= b;

const notScored = (s: StoredSession) => isEligibleForTrend(s) && (s.status !== 'completed' || s.quality === 'invalid');

/** Per task: median, days and runs that were not scored, for the week and for the report. */
export function taskPeriods(analytics: Analytics, sessions: readonly StoredSession[], from: string, to: string): TaskPeriod[] {
  const unscored = sessions.filter((s) => notScored(s) && within(s.localDate, from, to));
  return BATTERY_ORDER.map((id) => ({
    id,
    ...periodResults(id, analytics.tasks[id].shown, from, to),
    unscored: unscored.filter((s) => s.assessmentId === id).length,
  }));
}

/**
 * Descriptive weekly summary. Every number comes from the scoring engine's daily outputs in
 * `analytics`; this only counts and takes medians. Demo/real separation is the caller's.
 */
export function buildWeeklySummary(
  analytics: Analytics,
  sessions: readonly StoredSession[],
  logs: readonly LifestyleLog[],
  weekStart: string,
): WeeklySummary {
  const weekEnd = addDays(weekStart, 6)!;

  const week = sessions.filter((s) => isEligibleForTrend(s) && within(s.localDate, weekStart, weekEnd));
  const checkInDays = new Set(week.filter((s) => s.status === 'completed').map((s) => s.localDate)).size;

  return {
    weekStart,
    weekEnd,
    checkInDays,
    unscoredRuns: week.filter(notScored).length,
    tasks: taskPeriods(analytics, sessions, weekStart, weekEnd),
    loggedDays: new Set(
      logs
        .filter((l) => within(l.localDate, weekStart, weekEnd) && hasRecordedValue(l))
        .map((l) => l.localDate),
    ).size,
  };
}
