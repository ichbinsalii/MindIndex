/**
 * Temporal (lagged) associations — PROTOTYPE, not used by any screen.
 *
 * Exposure on the calendar days before an outcome day, compared with the outcome on that day:
 * for example short-form video minutes on day D−1 against task performance on day D. Alignment
 * is by calendar day number, never by array position, so a missing day is a gap, not a shift.
 *
 * Specification: docs/STATISTICAL_ENGINE_SPEC.md (§2). The production association pipeline
 * (`analytics.ts`, SCORING_SPEC §9.2) is unchanged and does not call this module.
 *
 * Inference here is the same independence-based t approximation the production pipeline uses.
 * With overlapping windows and serially dependent days it is likely anti-conservative; the
 * output says so (`inference`) and reports lag-1 autocorrelation diagnostics. Calendar-aware
 * dependent-data inference is a Phase 2 proposal awaiting review.
 */
import type { DomainId } from '@/core/assessment-engine/types';
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { eligibleValue } from '@/core/lifestyle/eligibility';
import {
  benjaminiHochberg,
  benjaminiYekutieli,
  correlationPValue,
  isFiniteNumber,
  linearResiduals,
  pearson,
  roundTo,
  spearman,
} from '@/core/statistics';
import type { ActiveLifestyleVariable } from '@/types/lifestyle';

import { DEFAULT_ASSOCIATION_CONFIG, type AssociationConfig, type AssociationDay } from './analytics';
import { localDateToDayNumber } from './dates';

/** Version of this prototype's method. Independent of SCORING_VERSION: nothing here is displayed. */
export const TEMPORAL_ANALYSIS_VERSION = 'temporal-0.1.0' as const;

/**
 * Days before the outcome day that make up the exposure window, inclusive.
 * `fromDaysBefore` ≥ 1 always: the outcome day itself and later days are never exposure.
 */
export interface ExposureWindow {
  id: string;
  fromDaysBefore: number;
  toDaysBefore: number;
  /** The previous-day window is the primary analysis; the longer windows are supplementary. */
  role: 'primary' | 'supplementary';
}

/**
 * The predefined windows. Fixed before any data is seen; changing them is a method change.
 * All three stay in the adjustment family; only the previous day is the primary analysis.
 */
export const SHORT_VIDEO_WINDOWS: readonly ExposureWindow[] = Object.freeze([
  Object.freeze({ id: 'prev_day', fromDaysBefore: 1, toDaysBefore: 1, role: 'primary' as const }),
  Object.freeze({ id: 'prior_3_days', fromDaysBefore: 1, toDaysBefore: 3, role: 'supplementary' as const }),
  Object.freeze({ id: 'prior_7_days', fromDaysBefore: 1, toDaysBefore: 7, role: 'supplementary' as const }),
]);

export interface TemporalTest {
  exposure: ActiveLifestyleVariable;
  window: ExposureWindow;
  domain: DomainId;
}

/**
 * The predefined family: short-form video minutes × 3 windows × 4 domains = 12 tests.
 * Every test counts towards the multiple-testing adjustment whether or not it can be run.
 */
export const TEMPORAL_FAMILY: readonly TemporalTest[] = Object.freeze(
  SHORT_VIDEO_WINDOWS.flatMap((window) =>
    DOMAIN_IDS.map((domain) => Object.freeze({ exposure: 'shortVideoMin' as const, window, domain })),
  ),
);

export function isValidWindow(w: ExposureWindow): boolean {
  return (
    Number.isInteger(w.fromDaysBefore) &&
    Number.isInteger(w.toDaysBefore) &&
    w.fromDaysBefore >= 1 &&
    w.toDaysBefore >= w.fromDaysBefore &&
    w.toDaysBefore <= 366
  );
}

/** One row per valid calendar day up to `todayNum`; the first row of a duplicated date wins. */
interface DayRow {
  dayNum: number;
  day: AssociationDay;
}

function normaliseDays(days: readonly AssociationDay[], todayNum: number): DayRow[] {
  const rows = days
    .map((day) => ({ day, dayNum: localDateToDayNumber(day.localDate) }))
    .filter((r): r is DayRow => r.dayNum !== null && r.dayNum <= todayNum)
    // Array.prototype.sort is stable, so the first input row of a date stays first.
    .sort((a, b) => a.dayNum - b.dayNum);
  const out: DayRow[] = [];
  let last: number | null = null;
  for (const r of rows) {
    if (r.dayNum === last) continue;
    out.push(r);
    last = r.dayNum;
  }
  return out;
}

export interface LaggedPairs {
  /** Exposure summary (mean over the window) per pair. */
  x: number[];
  /** Outcome per pair. */
  y: number[];
  /** Outcome day number per pair (days since 1970-01-01). */
  t: number[];
  /** Days with a finite outcome. */
  outcomeDays: number;
  /** Outcome days dropped because at least one window day had no eligible exposure value. */
  incompleteWindows: number;
}

/**
 * Pairs each outcome day D with the mean exposure over days D − toDaysBefore … D − fromDaysBefore.
 * A pair is formed only when every day of the window has an eligible exposure value: missing
 * days are never filled in, and a partial window is never averaged. Rows after `today` and
 * invalid dates are ignored, so neither side of a pair can come from the future.
 */
export function buildLaggedPairs(
  days: readonly AssociationDay[],
  today: string,
  exposure: ActiveLifestyleVariable,
  window: ExposureWindow,
  outcome: (day: AssociationDay) => number | null | undefined,
): LaggedPairs | null {
  const todayNum = localDateToDayNumber(today);
  if (todayNum === null || !isValidWindow(window)) return null;
  const rows = normaliseDays(days, todayNum);
  const exposureByDay = new Map<number, number>();
  for (const r of rows) {
    const v = eligibleValue(exposure, r.day.lifestyle[exposure]);
    if (v !== null) exposureByDay.set(r.dayNum, v);
  }
  const out: LaggedPairs = { x: [], y: [], t: [], outcomeDays: 0, incompleteWindows: 0 };
  for (const r of rows) {
    const y = outcome(r.day);
    if (!isFiniteNumber(y)) continue;
    out.outcomeDays++;
    let total = 0;
    let complete = true;
    for (let k = window.fromDaysBefore; k <= window.toDaysBefore; k++) {
      const v = exposureByDay.get(r.dayNum - k);
      if (v === undefined) {
        complete = false;
        break;
      }
      total += v;
    }
    if (!complete) {
      out.incompleteWindows++;
      continue;
    }
    out.x.push(total / (window.toDaysBefore - window.fromDaysBefore + 1));
    out.y.push(y);
    out.t.push(r.dayNum);
  }
  return out;
}

/** True when the series is (numerically) a perfect linear function of time. Mirrors analytics.ts. */
function nothingLeftAfterDetrend(original: readonly number[], resid: readonly number[]): boolean {
  const m = original.reduce((a, b) => a + b, 0) / original.length;
  let ssOrig = 0;
  let ssRes = 0;
  for (let i = 0; i < original.length; i++) {
    ssOrig += ((original[i] as number) - m) ** 2;
    ssRes += (resid[i] as number) ** 2;
  }
  return ssOrig === 0 || ssRes <= 1e-12 * ssOrig;
}

/**
 * Pearson correlation between residuals on consecutive calendar days (t and t + 1 both present).
 * A diagnostic of serial dependence; null with fewer than `minPairs` such day pairs.
 */
export function calendarLag1Autocorrelation(
  values: readonly number[],
  t: readonly number[],
  minPairs = 5,
): { r: number | null; pairs: number } {
  const byDay = new Map<number, number>();
  values.forEach((v, i) => {
    const d = t[i];
    if (d !== undefined && isFiniteNumber(v)) byDay.set(d, v);
  });
  const a: number[] = [];
  const b: number[] = [];
  for (const [d, v] of byDay) {
    const next = byDay.get(d + 1);
    if (next !== undefined) {
      a.push(v);
      b.push(next);
    }
  }
  return { r: a.length >= minPairs ? pearson(a, b) : null, pairs: a.length };
}

export type TemporalUntestedReason = 'insufficient_pairs' | 'no_variation';

interface TemporalRowBase {
  exposure: ActiveLifestyleVariable;
  windowId: string;
  role: ExposureWindow['role'];
  fromDaysBefore: number;
  toDaysBefore: number;
  domain: DomainId;
  n: number;
  outcomeDays: number;
  incompleteWindows: number;
}

export interface TemporalTested extends TemporalRowBase {
  status: 'tested';
  /** Spearman rho of the detrended series, 2 dp (the flag uses this rounded value). */
  rho: number;
  /** Two-sided p from the t approximation, assuming independent days. */
  p: number;
  /** Benjamini–Hochberg q over the whole predefined family (untested members count as p = 1). */
  q: number;
  /**
   * Benjamini–Yekutieli q over the same family. It allows any dependence between the tests but
   * only if each p is valid; it cannot fix the miscalibration of `p` under autocorrelation.
   */
  qBY: number;
  direction: 'positive' | 'negative';
  /** Same rule as production: n ≥ minPairs, q < alpha, |rho| ≥ minAbsRho. Not displayed anywhere. */
  meetsExploratoryCriteria: boolean;
  diagnostics: {
    exposureLag1: { r: number | null; pairs: number };
    outcomeLag1: { r: number | null; pairs: number };
  };
}

export interface TemporalUntested extends TemporalRowBase {
  status: 'untested';
  reason: TemporalUntestedReason;
}

export type TemporalRow = TemporalTested | TemporalUntested;

export interface TemporalAnalysis {
  version: typeof TEMPORAL_ANALYSIS_VERSION;
  status: 'ok' | 'invalid_today';
  today: string;
  /** Number of tests in the adjustment family (always the predefined family size). */
  familySize: number;
  inference: 'independence_t_approximation';
  rows: TemporalRow[];
}

/**
 * Runs the predefined family. `today` bounds the data (no row after it is used); it is passed
 * in because nothing in src/core reads the clock.
 */
export function analyzeTemporalAssociations(
  days: readonly AssociationDay[],
  today: string,
  cfg: AssociationConfig = DEFAULT_ASSOCIATION_CONFIG,
  family: readonly TemporalTest[] = TEMPORAL_FAMILY,
): TemporalAnalysis {
  const base = {
    version: TEMPORAL_ANALYSIS_VERSION,
    today,
    familySize: family.length,
    inference: 'independence_t_approximation' as const,
  };
  if (localDateToDayNumber(today) === null || !family.every((f) => isValidWindow(f.window))) {
    return { ...base, status: 'invalid_today', rows: [] };
  }
  const minPairs = Math.max(3, Math.floor(cfg.minPairs));

  type Pending = Omit<TemporalTested, 'q' | 'qBY' | 'meetsExploratoryCriteria'>;
  const results: (Pending | TemporalUntested)[] = [];
  for (const test of family) {
    const pairs = buildLaggedPairs(days, today, test.exposure, test.window, (d) => d.domainZ[test.domain]);
    // Validated above, so pairs is non-null.
    const { x, y, t, outcomeDays, incompleteWindows } = pairs as LaggedPairs;
    const row: TemporalRowBase = {
      exposure: test.exposure,
      windowId: test.window.id,
      role: test.window.role,
      fromDaysBefore: test.window.fromDaysBefore,
      toDaysBefore: test.window.toDaysBefore,
      domain: test.domain,
      n: x.length,
      outcomeDays,
      incompleteWindows,
    };
    if (x.length < minPairs) {
      results.push({ ...row, status: 'untested', reason: 'insufficient_pairs' });
      continue;
    }
    const rx = linearResiduals(x, t);
    const ry = linearResiduals(y, t);
    const rho =
      rx && ry && !nothingLeftAfterDetrend(x, rx) && !nothingLeftAfterDetrend(y, ry) ? spearman(rx, ry) : null;
    const p = rho === null ? null : correlationPValue(rho, x.length);
    if (rho === null || p === null || !rx || !ry) {
      results.push({ ...row, status: 'untested', reason: 'no_variation' });
      continue;
    }
    const rhoR = roundTo(rho, 2);
    results.push({
      ...row,
      status: 'tested',
      rho: rhoR,
      p,
      direction: rhoR < 0 ? 'negative' : 'positive',
      diagnostics: {
        exposureLag1: calendarLag1Autocorrelation(rx, t),
        outcomeLag1: calendarLag1Autocorrelation(ry, t),
      },
    });
  }

  // The whole predefined family is adjusted together; an untested member counts as p = 1.
  const ps = results.map((r) => (r.status === 'tested' ? r.p : Number.NaN));
  const qs = benjaminiHochberg(ps);
  const qsBY = benjaminiYekutieli(ps);
  const rows: TemporalRow[] = results.map((r, i) => {
    if (r.status === 'untested') return r;
    const q = qs[i] ?? 1;
    return {
      ...r,
      q,
      qBY: qsBY[i] ?? 1,
      meetsExploratoryCriteria: r.n >= minPairs && q < cfg.alpha && Math.abs(r.rho) >= cfg.minAbsRho,
    };
  });
  return { ...base, status: 'ok', rows };
}
