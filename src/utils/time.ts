/** Local calendar helpers. `localDate` strings are YYYY-MM-DD in the user's current timezone. */

/** "HH:00" for a clock hour (24-hour, used for time-of-day notes). */
export function formatHour(h: number): string {
  return `${String(h).padStart(2, '0')}:00`;
}

export function toLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayLocal(): string {
  return toLocalDate(new Date());
}

/** Minutes east of UTC (JS getTimezoneOffset is minutes WEST, hence the sign flip). */
export function utcOffsetMinutes(d: Date): number {
  return -d.getTimezoneOffset();
}

export function addDays(localDate: string, days: number): string {
  const d = new Date(`${localDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function greetingKey(hour: number): 'greetingMorning' | 'greetingAfternoon' | 'greetingEvening' {
  if (hour < 5) return 'greetingEvening';
  if (hour < 12) return 'greetingMorning';
  if (hour < 18) return 'greetingAfternoon';
  return 'greetingEvening';
}
