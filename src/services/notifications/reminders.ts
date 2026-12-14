import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { t } from '@/i18n';
import type { ReminderPrefs } from '@/stores/preferences';

/** Local notifications only; nothing is sent to a server. Web previews cannot schedule them. */
export const remindersSupported = Platform.OS === 'ios' || Platform.OS === 'android';

const REMINDER_ID = 'mindindex.daily-checkin';
const CHANNEL_ID = 'reminders';

export function parseTime(hhmm: string): { hour: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  const hour = m ? Math.min(23, Math.max(0, Number(m[1]))) : 9;
  const minute = m ? Math.min(59, Math.max(0, Number(m[2]))) : 0;
  return { hour, minute };
}

export function formatTime(minutesSinceMidnight: number): string {
  const h = Math.floor(minutesSinceMidnight / 60) % 24;
  const m = minutesSinceMidnight % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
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

/**
 * Makes the scheduled state match the preference: at most one daily reminder, replaced on every
 * change (time, language) and removed when disabled.
 */
export async function applyReminder(prefs: ReminderPrefs): Promise<void> {
  if (!remindersSupported) return;
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => undefined);
  if (!prefs.enabled) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t('reminders.channel'),
      importance: AndroidImportance.DEFAULT,
    });
  }
  const { hour, minute } = parseTime(prefs.time);
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: t('reminders.title'), body: t('reminders.body') },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL_ID },
  });
}
