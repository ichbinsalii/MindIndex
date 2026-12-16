import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { ASSESSMENT_DOMAIN, type DomainId } from '@/core/assessment-engine/types';
import { median } from '@/core/statistics';
import {
  BAND_THRESHOLD,
  addDays,
  isEligibleForTrend,
  localDateToDayNumber,
  type RelativeBand,
} from '@/core/scoring-engine';
import type { StoredSession } from '@/services/database/repositories';
import { hasRecordedValue } from '@/core/lifestyle/eligibility';
import type { LifestyleLog } from '@/types/lifestyle';

import type { Analytics } from './buildAnalytics';

export interface WeeklySummary {
  weekStart: string;
  weekEnd: string;
  /** Days with at least one completed session. */
  checkInDays: number;
  /** Runs this week that were not scored (interrupted, invalid). */
  unscoredRuns: number;
  /** Days with a MindIndex. */
  compositeDays: number;
  /** Median MindIndex of the week, and of the week before (null when absent). */
  compositeMedian: number | null;
  previousCompositeMedian: number | null;
  /** MindIndex days by band (100 ± 10 is the usual range). */
  bandDays: Record<RelativeBand, number>;
  domains: { domain: DomainId; days: number; medianZ: number | null; band: RelativeBand | null }[];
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
const bandOf = (z: number): RelativeBand =>
  z >= BAND_THRESHOLD ? 'above_usual' : z <= -BAND_THRESHOLD ? 'below_usual' : 'within_usual';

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
  const prevStart = addDays(weekStart, -7)!;
  const prevEnd = addDays(weekStart, -1)!;

  const week = sessions.filter((s) => isEligibleForTrend(s) && within(s.localDate, weekStart, weekEnd));
  const checkInDays = new Set(week.filter((s) => s.status === 'completed').map((s) => s.localDate)).size;
  const unscoredRuns = week.filter((s) => s.status !== 'completed' || s.quality === 'invalid').length;

  const comps = (a: string, b: string) =>
    analytics.composites.flatMap((c) =>
      c.composite.status === 'ok' && within(c.date, a, b) ? [{ zMean: c.composite.zMean, index: c.composite.index }] : [],
    );
  const thisWeek = comps(weekStart, weekEnd);
  const lastWeek = comps(prevStart, prevEnd);
  const bandDays: Record<RelativeBand, number> = { above_usual: 0, within_usual: 0, below_usual: 0 };
  for (const c of thisWeek) bandDays[bandOf(c.zMean)] += 1;

  const domains = BATTERY_ORDER.map((id) => {
    const zs = analytics.tasks[id].dailyScores
      .filter((d) => d.score !== null && d.quality === 'usable' && within(d.date, weekStart, weekEnd))
      .map((d) => d.score!.z);
    const m = median(zs);
    return { domain: ASSESSMENT_DOMAIN[id], days: zs.length, medianZ: m, band: m === null ? null : bandOf(m) };
  });

  const med = (xs: number[]) => {
    const m = median(xs);
    return m === null ? null : Math.round(m);
  };

  return {
    weekStart,
    weekEnd,
    checkInDays,
    unscoredRuns,
    compositeDays: thisWeek.length,
    compositeMedian: med(thisWeek.map((c) => c.index)),
    previousCompositeMedian: med(lastWeek.map((c) => c.index)),
    bandDays,
    domains,
    loggedDays: new Set(
      logs
        .filter((l) => within(l.localDate, weekStart, weekEnd) && hasRecordedValue(l))
        .map((l) => l.localDate),
    ).size,
  };
}
