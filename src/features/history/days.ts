import { hasRecordedValue } from '@/core/lifestyle/eligibility';
import { addDays, daysBetween, isValidLocalDate, parseUtc } from '@/core/scoring-engine';
import { weekStartOf } from '@/features/analytics/weeklySummary';
import type { StoredSession } from '@/services/database/repositories';
import { ACTIVE_ANALYSIS_KEYS, type LifestyleLog, type LifestyleVariable } from '@/types/lifestyle';

/** Archive display order is independent of the storage/export column order. */
export const HISTORY_KEYS = [...ACTIVE_ANALYSIS_KEYS] as const;

export const RETIRED_HISTORY_KEYS = [
  'activityMin', 'caffeineCups', 'longVideoMin',
] as const satisfies readonly Exclude<LifestyleVariable, (typeof HISTORY_KEYS)[number]>[];

const firstOfMonth = (date: string) => date.slice(0, 8) + '01';
const nextMonth = (date: string) => firstOfMonth(addDays(firstOfMonth(date), 31)!);

/** Calendar labels are local dates. Never convert them through the viewer's current zone. */
export function calendarPage(selected: string, today: string, earliest: string, weekly: boolean) {
  const first = weekly ? weekStartOf(selected) : firstOfMonth(selected);
  const next = weekly ? addDays(first, 7)! : nextMonth(first);
  const last = addDays(next, -1)!;
  const previous = addDays(first, -1)!;
  const offset = daysBetween(weekStartOf(first), first)!;
  const size = Math.ceil((offset + daysBetween(first, next)!) / 7) * 7;
  const dates = Array.from({ length: size }, (_, i) => {
    const date = addDays(first, i - offset)!;
    return date >= first && date <= last && date <= today ? date : null;
  });
  return { first, dates, previous: previous >= earliest ? previous : null, next: next <= today ? next : null };
}

/** Keep the original clock time, including offsets with half hours and quarter hours. */
export function recordedClock(stamp: number, utcOffsetMin: number): string {
  return new Date(stamp + utcOffsetMin * 60000).toISOString().slice(11, 16);
}

export function recordedTime(session: StoredSession) {
  const stamp = parseUtc(session.startedAtUtc);
  return stamp === null ? '—' : recordedClock(stamp, session.utcOffsetMin);
}

export function historyIndex(today: string, demo: boolean, sessions: StoredSession[], logs: LifestyleLog[]) {
  const dates = new Set<string>();
  const byDay = new Map<string, StoredSession[]>();
  const entries = new Map<string, LifestyleLog>();
  let latest = '';
  let earliest = today;
  function note(date: string) {
    dates.add(date);
    if (date < earliest) earliest = date;
    if (date > latest) latest = date;
  }
  for (const s of sessions) {
    if (s.isDemo !== demo || !isValidLocalDate(s.localDate) || s.localDate > today) continue;
    note(s.localDate);
    const runs = byDay.get(s.localDate) ?? [];
    runs.push(s);
    byDay.set(s.localDate, runs);
  }
  for (const log of logs) {
    if (log.isDemo !== demo || !isValidLocalDate(log.localDate) || log.localDate > today) continue;
    if (!hasRecordedValue(log)) continue;
    note(log.localDate);
    entries.set(log.localDate, log);
  }
  return { dates, byDay, entries, earliest, latest: latest || today };
}
