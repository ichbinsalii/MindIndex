import { changePeriods, compareLifeOutcomes, type ExperimentRecord, type LifeMetric, type LifeOutcomes } from '@/core/experiments';
import { eligibleValue } from '@/core/lifestyle/eligibility';
import { addDays } from '@/core/scoring-engine';
import type { LifestyleLog } from '@/types/lifestyle';
import { localDateOf } from '@/utils/time';

import { CHANGE_KINDS, isChangeKind, type ChangeKind } from './kinds';

interface Days {
  from: string;
  to: string;
}

export interface Change {
  id: string;
  kind: ChangeKind;
  /** The marked day. */
  date: string;
  before: Days;
  /** Days after the marked day so far; null until the first one has begun. */
  after: Days | null;
  /** Marked days of other changes inside these periods: they moved the same measures. */
  others: string[];
}

const shift = (date: string, days: number) => addDays(date, days) ?? date;

/**
 * Stored markers and earlier plans as changes, newest first. It takes no test result, so none can
 * enter the comparison (D-067).
 */
export function buildChanges(records: readonly ExperimentRecord[], today: string): Change[] {
  const changes = records.flatMap((e) => {
    if (!isChangeKind(e.kind)) return [];
    const periods = changePeriods(e, e.endedAtUtc === null ? null : localDateOf(e.endedAtUtc));
    if (!periods) return [];
    const { referenceStart, startDate, endDate } = periods;
    const to = endDate < today ? endDate : today;
    return [{
      id: e.id,
      kind: e.kind,
      date: startDate,
      before: { from: referenceStart, to: shift(startDate, -1) },
      after: to > startDate ? { from: shift(startDate, 1), to } : null,
    }];
  });
  return changes
    .map((c) => ({
      ...c,
      others: [...new Set(changes
        .filter((o) => o.id !== c.id && o.date >= c.before.from && o.date <= (c.after?.to ?? c.date))
        .map((o) => o.date))].sort(),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

const METRICS: readonly LifeMetric[] = ['shortVideoMin', 'sleepHours', 'screenTimeMin', 'focus'];

/** Day counts and medians of the daily log around a change (§9.7). Its own measure comes first. */
export function everydayAround(change: Change, logs: readonly LifestyleLog[]): { metric: LifeMetric; outcome: LifeOutcomes[LifeMetric] }[] {
  const days = logs.map((log) => ({
    localDate: log.localDate,
    sleepHours: log.sleepHours,
    screenTimeMin: log.screenTimeMin,
    shortVideoMin: log.shortVideoMin,
    focus: eligibleValue('focus', log.focus),
  }));
  const outcomes = compareLifeOutcomes(days, {
    referenceStart: change.before.from,
    startDate: change.date,
    endDate: change.after?.to ?? change.date,
  });
  const own = CHANGE_KINDS.find((x) => x.kind === change.kind)?.metric ?? null;
  return [...METRICS]
    .sort((x, y) => Number(y === own) - Number(x === own))
    .map((metric) => ({ metric, outcome: outcomes[metric] }));
}
