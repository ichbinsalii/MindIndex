/**
 * Pure helpers for the daily rhythm (CHANGE_LOOP_PLAN §9.1). No I/O, no clock reads.
 *
 * There is no single best hour to test for everyone; what matters is testing at the same time
 * each day. The suggestion avoids sleep inertia just after waking and the early-afternoon dip by
 * placing the test about 2 hours after the usual wake-up time.
 */

export const TEST_OFFSET_MIN = 120;
/** Reminder times the app offers, in minutes after midnight. */
export const REMINDER_MIN = 6 * 60;
export const REMINDER_MAX = 22 * 60;
export const DEFAULT_WAKE = '07:00';
export const DEFAULT_EVENING = '21:30';
/** Sunday (expo-notifications weekly triggers count 1 = Sunday), early evening. */
export const WEEKLY_SUMMARY = { weekday: 1, hour: 19, minute: 0 } as const;

export function toMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return 9 * 60;
  const hour = Math.min(23, Math.max(0, Number(m[1])));
  const minute = Math.min(59, Math.max(0, Number(m[2])));
  return hour * 60 + minute;
}

export function fromMinutes(minutes: number): string {
  const wrapped = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Usual wake-up time + 2 h, rounded to the nearest half hour and kept within reminder bounds. */
export function suggestTestTime(wakeTime: string): string {
  const raw = toMinutes(wakeTime) + TEST_OFFSET_MIN;
  const rounded = Math.round(raw / 30) * 30;
  return fromMinutes(Math.min(REMINDER_MAX, Math.max(REMINDER_MIN, rounded)));
}

/** The 1–3 hour window after waking that the suggestion sits in, for display. */
export function testWindow(wakeTime: string): { from: string; to: string } {
  const w = toMinutes(wakeTime);
  return { from: fromMinutes(w + 60), to: fromMinutes(w + 180) };
}
