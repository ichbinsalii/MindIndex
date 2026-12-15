import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import {
  isWeekStart,
  lastCompletedWeekStart,
} from '@/features/analytics/weeklySummary';
import { t } from '@/i18n';
import type { ReminderPrefs } from '@/stores/preferences';
import { todayLocal } from '@/utils/time';

import { fromMinutes, toMinutes } from './schedule';
import {
  weeklyReviewReminders,
  type ReviewActivity,
} from './weeklyReview';

/** Local notifications only. Web previews cannot schedule them. */
export const remindersSupported =
  Platform.OS === 'ios' || Platform.OS === 'android';

const TEST_ID = 'mindindex.daily-checkin';
const EVENING_ID = 'mindindex.evening-log';

// Retain the old identifier so the Sunday repeating trigger is removed.
const WEEKLY_ID = 'mindindex.weekly-summary';
const NEXT_WEEKLY_ID = 'mindindex.weekly-summary.next';
const CHANNEL_ID = 'reminders';

const WEEKLY_IDS = [WEEKLY_ID, NEXT_WEEKLY_ID] as const;

export const REMINDER_ROUTES = [
  '/(tabs)/today',
  '/lifestyle',
  '/week',
] as const;

export type ReminderRoute = (typeof REMINDER_ROUTES)[number];

export type ReminderDestination =
  | '/(tabs)/today'
  | '/lifestyle'
  | {
      pathname: '/week';
      params: { start: string };
    };

export function parseTime(hhmm: string): {
  hour: number;
  minute: number;
} {
  const m = toMinutes(hhmm);
  return { hour: Math.floor(m / 60), minute: m % 60 };
}

export function formatTime(minutesSinceMidnight: number): string {
  return fromMinutes(minutesSinceMidnight);
}

/** Requests permission only when explicitly called by the existing UI. */
export async function ensureReminderPermission(): Promise<boolean> {
  if (!remindersSupported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}

export interface AllReminders {
  test: ReminderPrefs;
  evening: ReminderPrefs;
  weekly: boolean;
}

export type LoadReviewActivity = () => Promise<ReviewActivity>;

/**
 * Serialize native scheduling operations. A slower, older database read
 * must never overwrite a newer preference change or activity snapshot.
 */
let pending: Promise<void> = Promise.resolve();

function enqueue(work: () => Promise<void>): Promise<void> {
  const result = pending.then(work);
  pending = result.catch(() => undefined);
  return result;
}

async function cancel(ids: readonly string[]): Promise<void> {
  await Promise.all(
    ids.map((id) =>
      Notifications.cancelScheduledNotificationAsync(id),
    ),
  );
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: t('reminders.channel'),
    importance: AndroidImportance.DEFAULT,
  });
}

async function scheduleWeekly(
  loadActivity: LoadReviewActivity,
  now?: Date,
): Promise<void> {
  const activity = await loadActivity();
  const reviews = weeklyReviewReminders(now ?? new Date(), activity);

  for (const [index, review] of reviews.entries()) {
    const identifier = WEEKLY_IDS[index];
    if (!identifier) continue;

    // A slow storage read or native call can cross the delivery time.
    if (!now && review.date.getTime() <= Date.now()) continue;

    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: t('reminders.title'),
        body: t('reminders.weeklyBody'),
        data: {
          route: '/week',
          start: review.start,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: review.date,
        channelId: CHANNEL_ID,
      },
    });
  }
}

/**
 * Reconcile all reminders after startup or a preference/language change.
 * The clock override is for deterministic tests.
 */
export function applyReminders(
  prefs: AllReminders,
  loadActivity: LoadReviewActivity,
  now?: Date,
): Promise<void> {
  if (!remindersSupported) return Promise.resolve();

  return enqueue(async () => {
    await cancel([TEST_ID, EVENING_ID, ...WEEKLY_IDS]);

    if (!prefs.test.enabled && !prefs.evening.enabled && !prefs.weekly) {
      return;
    }

    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;

    await ensureChannel();

    const daily = (
      id: string,
      time: string,
      title: string,
      body: string,
      route: ReminderRoute,
    ) => {
      const { hour, minute } = parseTime(time);
      return Notifications.scheduleNotificationAsync({
        identifier: id,
        content: { title, body, data: { route } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: CHANNEL_ID,
        },
      });
    };

    if (prefs.test.enabled) {
      await daily(
        TEST_ID,
        prefs.test.time,
        t('reminders.title'),
        t('reminders.body'),
        '/(tabs)/today',
      );
    }

    if (prefs.evening.enabled) {
      await daily(
        EVENING_ID,
        prefs.evening.time,
        t('reminders.title'),
        t('reminders.eveningBody'),
        '/lifestyle',
      );
    }

    if (prefs.weekly) {
      await scheduleWeekly(loadActivity, now);
    }
  });
}

/**
 * Foreground and activity changes only need to reconcile weekly notes.
 * Preserve the user's existing daily and evening schedules.
 */
export function refreshWeeklyReminder(
  enabled: boolean,
  loadActivity: LoadReviewActivity,
  now?: Date,
): Promise<void> {
  if (!remindersSupported) return Promise.resolve();

  return enqueue(async () => {
    await cancel(WEEKLY_IDS);
    if (!enabled) return;

    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;

    await ensureChannel();
    await scheduleWeekly(loadActivity, now);
  });
}

/**
 * Never push an arbitrary href from a notification.
 * Legacy weekly notifications lacked a date. Resolve those to the
 * last completed week when tapped, never the current partial week.
 */
export function routeFromResponse(
  response: Notifications.NotificationResponse | null | undefined,
  today: string = todayLocal(),
): ReminderDestination | null {
  if (
    !response ||
    response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER
  ) {
    return null;
  }

  const data = response.notification.request.content.data;
  const route = data?.route;

  if (route === '/(tabs)/today' || route === '/lifestyle') {
    return route;
  }

  if (route !== '/week') return null;

  const lastCompleted = lastCompletedWeekStart(today);
  const start = data?.start === undefined ? lastCompleted : data.start;

  if (!isWeekStart(start) || start > lastCompleted) return null;

  return {
    pathname: '/week',
    params: { start },
  };
}
