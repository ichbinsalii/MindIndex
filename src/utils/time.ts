/** Local calendar helpers. `localDate` strings are YYYY-MM-DD in the user's current timezone. */

export function toLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** The calendar date of an instant in the user's current timezone; null when it cannot be read. */
export function localDateOf(instant: string): string | null {
  const d = new Date(instant);
  return Number.isNaN(d.getTime()) ? null : toLocalDate(d);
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
