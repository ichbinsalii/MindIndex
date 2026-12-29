import type { StoredSession } from '@/services/database/repositories';

import type { Analytics } from './buildAnalytics';

type MilestoneId =
  | 'first_session'
  | 'baseline_set'
  | 'days_7'
  | 'days_30'
  | 'days_100';

export interface Milestone {
  id: MilestoneId;
  /** Local date the milestone was reached. */
  date: string;
}

const DAY_COUNTS: readonly [MilestoneId, number][] = [
  ['days_7', 7],
  ['days_30', 30],
  ['days_100', 100],
];

/**
 * Informational milestones derived from stored sessions and engine outputs. No points, badges
 * or streaks: missing days never reset anything, counts are cumulative check-in days.
 */
export function personalMilestones(analytics: Analytics, sessions: readonly StoredSession[]): Milestone[] {
  const days = [...new Set(sessions.filter((s) => s.status === 'completed').map((s) => s.localDate))].sort();
  const out: Milestone[] = [];
  if (days[0]) out.push({ id: 'first_session', date: days[0] });

  // The first day on which every task had a finished baseline behind it.
  const ready = Object.values(analytics.tasks).map((task) => task.dailyScores.find((d) => d.score !== null)?.date);
  if (ready.every((date) => date !== undefined)) out.push({ id: 'baseline_set', date: [...ready].sort().at(-1)! });

  for (const [id, n] of DAY_COUNTS) {
    const d = days[n - 1];
    if (d) out.push({ id, date: d });
  }

  return out.sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1));
}
