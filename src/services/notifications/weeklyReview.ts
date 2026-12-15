import { addDays } from '@/core/scoring-engine';
import {
  hasPersonalWeekActivity,
  lastCompletedWeekStart,
  weekStartOf,
  type ReviewLog,
  type ReviewSession,
} from '@/features/analytics/weeklySummary';
import { toLocalDate } from '@/utils/time';

import { WEEKLY_SUMMARY } from './schedule';

export interface ReviewActivity {
  sessions: readonly ReviewSession[];
  logs: readonly ReviewLog[];
}

export interface WeeklyReviewReminder {
  start: string;
  date: Date;
}

/**
 * Construct an instant using local calendar components.
 * Never assume a calendar week is exactly 168 elapsed hours.
 */
function mondayMorning(monday: string): Date {
  return new Date(
    Number(monday.slice(0, 4)),
    Number(monday.slice(5, 7)) - 1,
    Number(monday.slice(8, 10)),
    WEEKLY_SUMMARY.hour,
    WEEKLY_SUMMARY.minute,
    0,
    0,
  );
}

/**
 * Usually there is at most one pending review.
 *
 * On Monday before 09:00, last week's review may still be pending
 * while activity for the following Monday has already been saved.
 * Keep both when they each have eligible activity.
 *
 * The caller supplies the clock and the activity snapshot.
 */
export function weeklyReviewReminders(
  now: Date,
  activity: ReviewActivity,
): WeeklyReviewReminder[] {
  const monday = weekStartOf(toLocalDate(now));
  const nextMonday = addDays(monday, 7)!;
  const result: WeeklyReviewReminder[] = [];

  for (const deliveryDay of [monday, nextMonday]) {
    const date = mondayMorning(deliveryDay);
    if (date.getTime() <= now.getTime()) continue;

    const start = lastCompletedWeekStart(deliveryDay);
    if (!hasPersonalWeekActivity(start, activity.sessions, activity.logs)) {
      continue;
    }

    result.push({ start, date });
  }

  return result;
}
