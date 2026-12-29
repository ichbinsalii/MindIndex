import type { LifeMetric } from '@/core/experiments';

/**
 * Habits a marker can stand for. Each one is a behaviour change the user chooses for themselves.
 * `metric` is the measure of the daily log that the change is about, if there is one.
 * Deliberately absent: anything about sleep restriction, medication, or testing more often.
 */
export const CHANGE_KINDS = [
  { kind: 'less_short_video', metric: 'shortVideoMin' },
  { kind: 'consistent_sleep', metric: 'sleepHours' },
  { kind: 'less_late_screen', metric: 'screenTimeMin' },
  { kind: 'more_reading', metric: null },
  { kind: 'focused_work', metric: null },
] as const satisfies readonly { kind: string; metric: LifeMetric | null }[];

export type ChangeKind = (typeof CHANGE_KINDS)[number]['kind'];

export function isChangeKind(k: string | undefined): k is ChangeKind {
  return CHANGE_KINDS.some((x) => x.kind === k);
}
