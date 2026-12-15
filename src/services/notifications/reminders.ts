import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { t } from '@/i18n';
import type { ReminderPrefs } from '@/stores/preferences';

import { WEEKLY_SUMMARY, fromMinutes, toMinutes } from './schedule';

/** Local notifications only; nothing is sent to a server. Web previews cannot schedule them. */
export const remindersSupported = Platform.OS === 'ios' || Platform.OS === 'android';

const TEST_ID = 'mindindex.daily-checkin';
const EVENING_ID = 'mindindex.evening-log';
const WEEKLY_ID = 'mindindex.weekly-summary';
const CHANNEL_ID = 'reminders';

/** In-app route each reminder opens when tapped. Only these routes are ever followed. */
export const REMINDER_ROUTES = ['/(tabs)/today', '/lifestyle', '/week'] as const;
export type ReminderRoute = (typeof REMINDER_ROUTES)[number];

export function parseTime(hhmm: string): { hour: number; minute: number } {
  const m = toMinutes(hhmm);
  return { hour: Math.floor(m / 60), minute: m % 60 };
}

export function formatTime(minutesSinceMidnight: number): string {
  return fromMinutes(minutesSinceMidnight);
}

/** Asks for permission when needed. Returns whether reminders can be shown. */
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

/**
 * Makes the scheduled state match the preferences: at most one daily test reminder, one evening
 * log reminder and one weekly summary note. Each is replaced on every change (time, language)
 * and removed when disabled.
 */
export async function applyReminders(prefs: AllReminders): Promise<void> {
  if (!remindersSupported) return;
  await Promise.all(
    [TEST_ID, EVENING_ID, WEEKLY_ID].map((id) =>
      Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined),
    ),
  );
  if (!prefs.test.enabled && !prefs.evening.enabled && !prefs.weekly) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t('reminders.channel'),
      importance: AndroidImportance.DEFAULT,
    });
  }
  const daily = (id: string, time: string, title: string, body: string, route: ReminderRoute) => {
    const { hour, minute } = parseTime(time);
    return Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, data: { route } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL_ID },
    });
  };
  if (prefs.test.enabled) {
    await daily(TEST_ID, prefs.test.time, t('reminders.title'), t('reminders.body'), '/(tabs)/today');
  }
  if (prefs.evening.enabled) {
    await daily(EVENING_ID, prefs.evening.time, t('reminders.title'), t('reminders.eveningBody'), '/lifestyle');
  }
  if (prefs.weekly) {
    await Notifications.scheduleNotificationAsync({
      identifier: WEEKLY_ID,
      content: { title: t('reminders.title'), body: t('reminders.weeklyBody'), data: { route: '/week' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, ...WEEKLY_SUMMARY, channelId: CHANNEL_ID },
    });
  }
}

/** The route a tapped reminder asks for, if it is one of ours. Anything else is ignored. */
export function routeFromResponse(response: Notifications.NotificationResponse | null | undefined): ReminderRoute | null {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const route = response.notification.request.content.data?.route;
  return (REMINDER_ROUTES as readonly unknown[]).includes(route) ? (route as ReminderRoute) : null;
}
