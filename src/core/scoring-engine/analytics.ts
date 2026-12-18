/**
 * Longitudinal analytics: daily series, exploratory lifestyle associations and
 * personal experiment comparisons. Returns data only — wording (always
 * non-causal) belongs to the UI/i18n layer.
 */
import type { DomainId } from '@/core/assessment-engine/types';
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import {
  benjaminiHochberg,
  correlationPValue,
  isFiniteNumber,
  linearResiduals,
  mannWhitney,
  median,
  roundTo,
  spearman,
  type MannWhitneyResult,
} from '@/core/statistics';
import { eligibleValue, isActiveVariable } from '@/core/lifestyle/eligibility';
import { LIFESTYLE_PAIRS, type LifestylePair } from './observations';
import { firstSessionPerDay, type BaselinePoint } from './baseline';
import { dayNumberToLocalDate, localDateToDayNumber } from './dates';

/** Upper bound on series length (~100 years) so a malformed range cannot allocate unboundedly. */
export const MAX_SERIES_DAYS = 36_600;

export interface DailySeriesEntry {
  date: string;
  /** Value of the first valid session that day; null = no data (a gap, never interpolated). */
  value: number | null;
  sessionId: string | null;
}

export type DailySeriesPoint = Omit<BaselinePoint, 'installId'>;

/**
 * One entry per calendar date in [startDate, endDate] inclusive. Days without a
 * valid session get `value: null`; they are never filled or interpolated.
 * Returns [] for invalid dates or start > end.
 */
export function buildDailySeries(
  points: readonly DailySeriesPoint[],
  startDate: string,
  endDate: string,
): DailySeriesEntry[] {
  const start = localDateToDayNumber(startDate);
  const end = localDateToDayNumber(endDate);
  if (start === null || end === null || end < start || end - start + 1 > MAX_SERIES_DAYS) return [];
  const byDate = new Map<string, { value: number; sessionId: string }>();
  for (const p of firstSessionPerDay(points)) {
    byDate.set(p.localDate, { value: p.value, sessionId: p.sessionId });
  }
  const out: DailySeriesEntry[] = [];
  for (let d = start; d <= end; d++) {
    const date = dayNumberToLocalDate(d);
    const hit = byDate.get(date);
    out.push({ date, value: hit ? hit.value : null, sessionId: hit ? hit.sessionId : null });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Lifestyle associations
// ---------------------------------------------------------------------------

export interface AssociationDay {
  localDate: string;
  lifestyle: Record<string, number | null>;
  domainZ: Partial<Record<DomainId, number | null>>;
}

export interface AssociationConfig {
  minPairs: number;
  alpha: number;
  minAbsRho: number;
}

export const DEFAULT_ASSOCIATION_CONFIG: Readonly<AssociationConfig> = Object.freeze({
  minPairs: 14,
  alpha: 0.1,
  minAbsRho: 0.3,
});

type AssociationStrength = 'weak' | 'moderate' | 'strong';

interface TestedAssociation {
  variable: string;
  domain: DomainId;
  n: number;
  /** Spearman rho of detrended series, 2 dp. */
  rho: number;
  p: number;
  /** Benjamini–Hochberg q across all tested pairs of this call. */
  q: number;
  /** Sign of rho; rho = 0 is reported as 'positive' and is never reportable. */
  direction: 'positive' | 'negative';
  strength: AssociationStrength;
  reportable: boolean;
}

interface UntestedAssociation {
  variable: string;
  domain: DomainId;
  n: number;
  reason: 'insufficient_pairs' | 'no_variation';
}

export interface AssociationAnalysis {
  tested: TestedAssociation[];
  untested: UntestedAssociation[];
}

function strengthOf(absRho: number): AssociationStrength {
  return absRho < 0.3 ? 'weak' : absRho < 0.5 ? 'moderate' : 'strong';
}

/** True when the series is (numerically) a perfect linear function of time. */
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
 * Exploratory within-person associations, lifestyle variable × domain z.
 *
 * Method per pair: take days where both values are finite; if n ≥ minPairs,
 * remove a linear trend in calendar time from both series (OLS residuals vs
 * days since the first day — controls for practice effects and slow drift that
 * would otherwise make any two trending series look related), then Spearman's
 * rho on the residuals with the t-approximation p-value. All tested pairs are
 * adjusted together with Benjamini–Hochberg. A pair is `reportable` only if
 * n ≥ minPairs, q < alpha and |rho| ≥ minAbsRho.
 *
 * Duplicate dates: the first occurrence (after sorting by date) is used.
 */
export function analyzeAssociations(
  days: readonly AssociationDay[],
  cfg: AssociationConfig = DEFAULT_ASSOCIATION_CONFIG,
): AssociationAnalysis {
  return analyzePairs<never>(days, cfg, []);
}

type DomainPair = Pick<TestedAssociation, 'variable' | 'domain'>;
type Tested<P> = P & Omit<TestedAssociation, keyof DomainPair>;
type Untested<P> = P & Omit<UntestedAssociation, keyof DomainPair>;

export interface ExtendedAssociationAnalysis {
  tested: Tested<DomainPair | LifestylePair>[];
  untested: Untested<DomainPair | LifestylePair>[];
}

/** One BH adjustment across domain and lifestyle outcomes. Narrow with 'outcome' in row. */
export function analyzeAssociationsWithLifestyle(
  days: readonly AssociationDay[],
  cfg: AssociationConfig = DEFAULT_ASSOCIATION_CONFIG,
): ExtendedAssociationAnalysis {
  return analyzePairs(days, cfg, LIFESTYLE_PAIRS);
}

function analyzePairs<P extends LifestylePair>(
  days: readonly AssociationDay[],
  cfg: AssociationConfig,
  extra: readonly P[],
) {
  const minPairs = Math.max(3, Math.floor(cfg.minPairs));
  const rows: (AssociationDay & { dayNum: number })[] = [];
  const seen = new Set<number>();
  const sorted = days
    .map((d) => ({ ...d, dayNum: localDateToDayNumber(d.localDate) }))
    .filter((d): d is AssociationDay & { dayNum: number } => d.dayNum !== null)
    .sort((a, b) => a.dayNum - b.dayNum);
  for (const r of sorted) {
    if (seen.has(r.dayNum)) continue;
    seen.add(r.dayNum);
    rows.push(r);
  }

  // Restrict the family before complete-pair counts, testing and BH adjustment.
  const variables = Array.from(
    new Set(rows.flatMap((r) => Object.keys(r.lifestyle).filter(isActiveVariable))),
  ).sort();
  type Pair = DomainPair | P;
  const pending: (Pair & Omit<TestedAssociation, keyof DomainPair | 'q' | 'reportable'>)[] = [];
  const untested: Untested<Pair>[] = [];
  const pairs: Pair[] = variables.flatMap((variable) =>
    DOMAIN_IDS.map((domain) => ({ variable, domain })),
  );
  pairs.push(...extra);

  for (const pair of pairs) {
    const xs: number[] = [];
    const ys: number[] = [];
    const ts: number[] = [];
    for (const r of rows) {
      const x = isActiveVariable(pair.variable)
        ? eligibleValue(pair.variable, r.lifestyle[pair.variable])
        : null;
      const y = 'domain' in pair
        ? r.domainZ[pair.domain]
        : eligibleValue(pair.outcome, r.lifestyle[pair.outcome]);
      if (isFiniteNumber(x) && isFiniteNumber(y)) {
        xs.push(x);
        ys.push(y);
        ts.push(r.dayNum);
      }
    }
    const n = xs.length;
    if (n < minPairs) {
      untested.push({ ...pair, n, reason: 'insufficient_pairs' });
      continue;
    }
    const rx = linearResiduals(xs, ts);
    const ry = linearResiduals(ys, ts);
    const rho = rx && ry && !nothingLeftAfterDetrend(xs, rx) && !nothingLeftAfterDetrend(ys, ry)
      ? spearman(rx, ry)
      : null;
    const p = rho === null ? null : correlationPValue(rho, n);
    if (rho === null || p === null) {
      untested.push({ ...pair, n, reason: 'no_variation' });
      continue;
    }
    const rhoR = roundTo(rho, 2);
    pending.push({
      ...pair,
      n,
      rho: rhoR,
      p,
      direction: rhoR < 0 ? 'negative' : 'positive',
      strength: strengthOf(Math.abs(rhoR)),
    });
  }

  const qs = benjaminiHochberg(pending.map((r) => r.p));
  const tested: Tested<Pair>[] = pending.map((r, i) => {
    const q = qs[i] ?? 1;
    return {
      ...r,
      q,
      // Thresholds use the rounded rho so what is displayed agrees with the flag.
      reportable: r.n >= minPairs && q < cfg.alpha && Math.abs(r.rho) >= cfg.minAbsRho,
    };
  });
  return { tested, untested };
}

// ---------------------------------------------------------------------------
// Personal experiments
// ---------------------------------------------------------------------------

export interface ExperimentConfig {
  minPerPeriod: number;
}

export const DEFAULT_EXPERIMENT_CONFIG: Readonly<ExperimentConfig> = Object.freeze({ minPerPeriod: 5 });

export type ExperimentComparison =
  | {
      status: 'insufficient';
      reason: 'too_few_pre' | 'too_few_during' | 'too_few_both';
      nPre: number;
      nDuring: number;
      required: number;
    }
  | {
      status: 'ok';
      preMedian: number;
      duringMedian: number;
      /** duringMedian − preMedian (pass sign-adjusted z values so positive = better). */
      difference: number;
      nPre: number;
      nDuring: number;
      /** Mann–Whitney of during vs pre: positive z / rank-biserial = during tends higher. */
      mannWhitney: MannWhitneyResult;
      rankBiserial: number;
    };

/**
 * Compares an experiment period with its pre-experiment reference period.
 * Observational, not a randomized trial: expectation, seasonality and practice
 * effects are not controlled. `minPerPeriod` is raised to at least 3, the
 * minimum for the Mann–Whitney normal approximation used here.
 */
export function compareExperimentPeriods(
  pre: readonly number[],
  during: readonly number[],
  cfg: ExperimentConfig = DEFAULT_EXPERIMENT_CONFIG,
): ExperimentComparison {
  const required = Math.max(3, Number.isFinite(cfg.minPerPeriod) ? Math.ceil(cfg.minPerPeriod) : 5);
  const a = pre.filter(isFiniteNumber);
  const b = during.filter(isFiniteNumber);
  const preShort = a.length < required;
  const duringShort = b.length < required;
  if (preShort || duringShort) {
    return {
      status: 'insufficient',
      reason: preShort && duringShort ? 'too_few_both' : preShort ? 'too_few_pre' : 'too_few_during',
      nPre: a.length,
      nDuring: b.length,
      required,
    };
  }
  const mw = mannWhitney(b, a) as MannWhitneyResult;
  const preMedian = median(a) as number;
  const duringMedian = median(b) as number;
  return {
    status: 'ok',
    preMedian,
    duringMedian,
    difference: duringMedian - preMedian,
    nPre: a.length,
    nDuring: b.length,
    mannWhitney: mw,
    rankBiserial: mw.rankBiserial,
  };
}
