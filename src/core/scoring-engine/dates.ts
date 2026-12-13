/**
 * Calendar arithmetic on user-local `YYYY-MM-DD` strings.
 *
 * A local date is a label, not an instant. Doing arithmetic with local-time
 * `Date` objects breaks on DST transitions (a "day" can be 23 or 25 hours), so
 * every operation here maps the label to a UTC midnight and works in whole UTC
 * days, where every day is exactly 86 400 000 ms.
 */
const DAY_MS = 86_400_000;
const LOCAL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Days since 1970-01-01 for a valid local date, else null. */
export function localDateToDayNumber(date: string): number | null {
  const m = LOCAL_DATE_RE.exec(date);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const ms = Date.UTC(y, mo - 1, d);
  const check = new Date(ms);
  // Reject impossible dates such as 2026-02-30 that Date.UTC would roll over.
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    return null;
  }
  return Math.round(ms / DAY_MS);
}

export function dayNumberToLocalDate(day: number): string {
  const dt = new Date(day * DAY_MS);
  const y = String(dt.getUTCFullYear()).padStart(4, '0');
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

export function isValidLocalDate(date: string): boolean {
  return localDateToDayNumber(date) !== null;
}

/** Adds whole days to a local date; null for an invalid date. */
export function addDays(date: string, days: number): string | null {
  const n = localDateToDayNumber(date);
  if (n === null || !Number.isInteger(days)) return null;
  return dayNumberToLocalDate(n + days);
}

/** Whole days from `a` to `b` (b − a); null if either is invalid. */
export function daysBetween(a: string, b: string): number | null {
  const na = localDateToDayNumber(a);
  const nb = localDateToDayNumber(b);
  if (na === null || nb === null) return null;
  return nb - na;
}

const ISO_INSTANT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Parses an ISO-8601 instant to epoch ms; null when unparseable. An explicit
 * `Z` or offset is required: `Date.parse` would read an offset-less string in
 * the device's local zone, making results depend on where the code runs.
 */
export function parseUtc(iso: string): number | null {
  if (!ISO_INSTANT_RE.test(iso)) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}
