/**
 * Phase 6 analysis rows for the θ_E3 projection (docs/phase6/04_METHOD_COMPARISON.md §1). Research only.
 *
 * One row per calendar day t of the analysis window with Y_t observed and every regressor present:
 *   z_t = (1, log(1 + d_t), d_t / 100, X_{t−1}, C_t),   d_t = t − (first day of the window),
 *   X_{t−1} = recorded short-form video on t − 1 in units of 30 minutes,
 *   C_t (conditioning 'm1')  = sleep logged on t − 1, weekend(t − 1), weekend(t)        (Phase 3.1 M1),
 *   C_t (conditioning 'v0')  = 'm1' + stress and work hours logged on t − 2             (protocol v0 §2).
 * The trend basis is fixed, never the generator's curve. Complete-case rows; gaps stay elapsed time.
 * Days before the window start are not used (a look at day L uses only days 0 … L − 1 of the history).
 */
import type { DomainId } from '@/core/assessment-engine/types';
import type { AssociationDay } from '@/core/scoring-engine';
import { isWeekendDay } from '@/core/scoring-engine';
import { localDateToDayNumber } from '@/core/scoring-engine/dates';

export type Conditioning = 'm1' | 'v0';

export interface E3Rows {
  /** Calendar day numbers, ascending. */
  t: number[];
  /** d_t = t − first day of the history (the window start). */
  offset: number[];
  y: number[];
  /** Columns of z, each of length n. Column `xIndex` is X_{t−1}. */
  Z: number[][];
  names: string[];
  xIndex: number;
}

export interface RowOptions {
  conditioning: Conditioning;
  /** Number of history days in the window (a look); default all. Days 0 … windowDays − 1 are used. */
  windowDays?: number;
  /** Add Y_{t−1} as a regressor (θ_dyn rows); a missing Y_{t−1} drops the row. */
  laggedOutcome?: boolean;
}

export function buildE3Rows(days: readonly AssociationDay[], domain: DomainId, options: RowOptions): E3Rows {
  const sorted = days.map((d) => ({ d, t: localDateToDayNumber(d.localDate) as number })).sort((a, b) => a.t - b.t);
  const first = sorted[0]?.t ?? 0;
  const limit = options.windowDays ?? Infinity;
  const byDay = new Map<number, AssociationDay>();
  for (const { d, t } of sorted) if (t - first < limit) byDay.set(t, d);
  const names = ['intercept', 'log1p_day', 'day_100', 'x_lag1', 'sleep_lag1', 'weekend_lag1', 'weekend'];
  if (options.conditioning === 'v0') names.push('stress_lag2', 'work_lag2');
  if (options.laggedOutcome) names.push('y_lag1');
  const cols: number[][] = names.map(() => []);
  const t: number[] = [];
  const offset: number[] = [];
  const y: number[] = [];
  const num = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  for (const [day, rec] of byDay) {
    const yv = num(rec.domainZ[domain]);
    const prev = byDay.get(day - 1);
    if (yv === null || !prev) continue;
    const x = num(prev.lifestyle.shortVideoMin);
    const sleep = num(prev.lifestyle.sleepHours);
    if (x === null || sleep === null) continue;
    const row = [1, Math.log(1 + (day - first)), (day - first) / 100, x / 30, sleep, isWeekendDay(day - 1) ? 1 : 0, isWeekendDay(day) ? 1 : 0];
    if (options.conditioning === 'v0') {
      const prev2 = byDay.get(day - 2);
      const stress = prev2 ? num(prev2.lifestyle.stress) : null;
      const work = prev2 ? num(prev2.lifestyle.workHours) : null;
      if (stress === null || work === null) continue;
      row.push(stress, work);
    }
    if (options.laggedOutcome) {
      const yl = num(prev.domainZ[domain]);
      if (yl === null) continue;
      row.push(yl);
    }
    t.push(day);
    offset.push(day - first);
    y.push(yv);
    row.forEach((v, j) => (cols[j] as number[]).push(v));
  }
  return { t, offset, y, Z: cols, names, xIndex: 3 };
}
