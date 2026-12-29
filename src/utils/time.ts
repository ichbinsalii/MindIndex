import { addDays as addLocalDays } from '@/core/scoring-engine/dates';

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

/**
 * Adds whole days to a valid local date, for callers that always hold one (today, a stored
 * `localDate`). One implementation: the arithmetic is the scoring engine's `addDays`
 * (`src/core/scoring-engine/dates.ts`), which returns null where this throws. An impossible date
 * such as 2026-02-30 or a non-integer day count is a programming error and throws a RangeError;
 * the earlier local implementation silently rolled 2026-02-30 over to 2026-03-02.
 */
export function addDays(localDate: string, days: number): string {
  const result = addLocalDays(localDate, days);
  if (result === null) throw new RangeError(`addDays: invalid local date or day count (${localDate}, ${days})`);
  return result;
}

export function greetingKey(hour: number): 'greetingMorning' | 'greetingAfternoon' | 'greetingEvening' {
  if (hour < 5) return 'greetingEvening';
  if (hour < 12) return 'greetingMorning';
  if (hour < 18) return 'greetingAfternoon';
  return 'greetingEvening';
}
