import {
  lifestyleRepo,
  sessionsRepo,
} from '@/services/database/repositories';
import { hasRecordedValue } from '@/core/lifestyle/eligibility';
import { usePreferences } from '@/stores/preferences';

import {
  refreshWeeklyReminder,
  remindersSupported,
} from './reminders';
import type { ReviewActivity } from './weeklyReview';

/** Always read personal records, regardless of the current preview mode. */
export async function loadReviewActivity(): Promise<ReviewActivity> {
  const [sessions, logs] = await Promise.all([
    sessionsRepo.list({ isDemo: false }),
    lifestyleRepo.list({ isDemo: false }),
  ]);

  return { sessions, logs: logs.filter(hasRecordedValue) };
}

/**
 * Call after a successful personal write.
 * Notification failures must never turn a successful save into an error.
 */
export function reviewActivityChanged(): void {
  if (!remindersSupported) return;

  const enabled = usePreferences.getState().weeklyReminder;
  if (!enabled) return;

  void refreshWeeklyReminder(true, loadReviewActivity).catch(
    () => undefined,
  );
}
