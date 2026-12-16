import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { isEligibleForTrend, parseUtc } from '@/core/scoring-engine';
import { recordedClock } from '@/features/history/days';
import type { StoredSession } from '@/services/database/repositories';

/**
 * The first complete daily/full battery on this local date.
 * A later practice session, repeat or partial battery cannot move its clock.
 * The analytics flag remains authoritative for whether Today shows completion.
 */
export function dailyCompletionTime(
  sessions: readonly StoredSession[],
  today: string,
  demo: boolean,
): string | null {
  const batteries = new Map<string, Map<AssessmentId, { end: number; offset: number }>>();

  for (const session of sessions) {
    if (
      session.isDemo !== demo ||
      session.localDate !== today ||
      session.status !== 'completed' ||
      !isEligibleForTrend(session) ||
      !session.batteryId ||
      !session.endedAtUtc
    ) continue;

    const end = parseUtc(session.endedAtUtc);
    if (end === null) continue;

    const key = `${session.mode}:${session.batteryId}`;
    let tasks = batteries.get(key);
    if (!tasks) {
      tasks = new Map();
      batteries.set(key, tasks);
    }

    const previous = tasks.get(session.assessmentId);
    if (!previous || end < previous.end) {
      tasks.set(session.assessmentId, { end, offset: session.utcOffsetMin });
    }
  }

  let first: { end: number; offset: number } | null = null;
  for (const tasks of batteries.values()) {
    if (!BATTERY_ORDER.every((id) => tasks.has(id))) continue;

    let last: { end: number; offset: number } | null = null;
    for (const id of BATTERY_ORDER) {
      const task = tasks.get(id);
      if (task && (!last || task.end > last.end)) last = task;
    }
    if (last && (!first || last.end < first.end)) first = last;
  }

  return first ? recordedClock(first.end, first.offset) : null;
}
