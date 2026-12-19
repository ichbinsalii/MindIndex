/**
 * Phase 3 multivariable longitudinal associations — PROTOTYPE, not used by any screen, feature or
 * service (isolation test). Specification: docs/STATISTICAL_ENGINE_PHASE3.md.
 *
 * Question: is short-form video on day d − 1 associated with domain performance on day d after
 * accounting for pre-specified covariates and calendar AR(1) dependence? This is an observational,
 * within-person association. Nothing here estimates or states a causal effect.
 *
 * Models (fixed in advance, §4): M0 unadjusted, M1 primary adjusted, M2 exploratory sensitivity.
 * All three use the same complete-case days per domain. Estimation and inference follow the
 * Phase 2.1 C2 candidate: exact GLS with calendar AR(1) errors (profile ML on a φ grid) and a
 * restricted parametric bootstrap of t that re-estimates φ in every replicate.
 *
 * Pure and deterministic: no clock, no Math.random(); bootstrap seeds are derived from the data.
 */
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import { eligibleValue } from '@/core/lifestyle/eligibility';
import {
  benjaminiHochberg,
  createCalendarAr1Fitter,
  designDiagnostics,
  glsAtPhi,
  hashStringToSeed,
  isFiniteNumber,
  leaveOneDayOut,
  mulberry32,
  normalGenerator,
  quantile,
  simulateCalendarAr1,
} from '@/core/statistics';
import type { ActiveLifestyleVariable } from '@/types/lifestyle';

import type { AssociationDay } from './analytics';
import { dayNumberToLocalDate, localDateToDayNumber } from './dates';

export const MULTIVARIABLE_VERSION = 'multivariable-0.1.0' as const;

// ---------------------------------------------------------------------------------------------
// Specification
// ---------------------------------------------------------------------------------------------

export type CovariateId =
  | 'sleep_before_exposure_day'
  | 'weekend_exposure_day'
  | 'weekend_outcome_day'
  | 'stress_exposure_day'
  | 'work_exposure_day';

export interface CovariateSpec {
  id: CovariateId;
  /** Log variable, or the calendar for weekday indicators. */
  source: { kind: 'log'; variable: ActiveLifestyleVariable } | { kind: 'calendar'; weekend: true };
  /** Day of the value relative to the outcome day d (−1 = the exposure day). */
  dayOffset: number;
  kind: 'continuous' | 'binary';
  /** Timing relative to the exposure (docs/STATISTICAL_ENGINE_PHASE3.md §2). */
  timing: 'pre_exposure' | 'exogenous' | 'ambiguous';
}

const COV: Readonly<Record<CovariateId, CovariateSpec>> = Object.freeze({
  sleep_before_exposure_day: Object.freeze({
    id: 'sleep_before_exposure_day' as const,
    source: Object.freeze({ kind: 'log' as const, variable: 'sleepHours' as const }),
    // "Sleep last night" on the log for d − 1: the night that ends on the morning of d − 1.
    dayOffset: -1,
    kind: 'continuous' as const,
    timing: 'pre_exposure' as const,
  }),
  weekend_exposure_day: Object.freeze({
    id: 'weekend_exposure_day' as const,
    source: Object.freeze({ kind: 'calendar' as const, weekend: true as const }),
    dayOffset: -1,
    kind: 'binary' as const,
    timing: 'exogenous' as const,
  }),
  weekend_outcome_day: Object.freeze({
    id: 'weekend_outcome_day' as const,
    source: Object.freeze({ kind: 'calendar' as const, weekend: true as const }),
    dayOffset: 0,
    kind: 'binary' as const,
    timing: 'exogenous' as const,
  }),
  stress_exposure_day: Object.freeze({
    id: 'stress_exposure_day' as const,
    source: Object.freeze({ kind: 'log' as const, variable: 'stress' as const }),
    dayOffset: -1,
    kind: 'continuous' as const,
    timing: 'ambiguous' as const,
  }),
  work_exposure_day: Object.freeze({
    id: 'work_exposure_day' as const,
    source: Object.freeze({ kind: 'log' as const, variable: 'workHours' as const }),
    dayOffset: -1,
    kind: 'continuous' as const,
    timing: 'ambiguous' as const,
  }),
});

export type ModelId = 'M0' | 'M1' | 'M2';

export interface ModelSpec {
  id: ModelId;
  role: 'unadjusted' | 'primary' | 'sensitivity';
  covariates: readonly CovariateSpec[];
}

/** The three pre-specified models (§4.1). Changing them is a method change (new version). */
export const MULTIVARIABLE_MODELS: readonly ModelSpec[] = Object.freeze([
  Object.freeze({ id: 'M0' as const, role: 'unadjusted' as const, covariates: Object.freeze([]) }),
  Object.freeze({
    id: 'M1' as const,
    role: 'primary' as const,
    covariates: Object.freeze([COV.sleep_before_exposure_day, COV.weekend_exposure_day, COV.weekend_outcome_day]),
  }),
  Object.freeze({
    id: 'M2' as const,
    role: 'sensitivity' as const,
    covariates: Object.freeze([
      COV.sleep_before_exposure_day,
      COV.weekend_exposure_day,
      COV.weekend_outcome_day,
      COV.stress_exposure_day,
      COV.work_exposure_day,
    ]),
  }),
]);

export const EXPOSURE = Object.freeze({ id: 'shortVideoMin' as const, window: 'prev_day' as const, dayOffset: -1 });

export interface MultivariableParameters {
  /** Fewer complete-case days: insufficient_aligned_observations. Candidates in §10.6. */
  minObservations: number;
  /** n − k − 1 below this: insufficient_residual_df. */
  minResidualDf: number;
  replicates: number;
  maxFailureShare: number;
  phiMin: number;
  phiMax: number;
  nearUnitRoot: number;
  maxExposureVif: number;
  maxConditionNumber: number;
  singularConditionNumber: number;
  maxAbsDfbetas: number;
  /** One value covering more than this share of days: near_zero_variance. */
  nearConstantShare: number;
  minDistinctValues: number;
  minBinaryMinority: number;
  /** Smallest effect of interest per 30 min. Engineering placeholder; no criterion uses it. */
  negligiblePer30Min: number;
  /** Compute leave-one-day-out diagnostics (and the excessive_influence rule). */
  influence: boolean;
}

/** Candidate minimums compared in the pilot (§10.6). */
export const MIN_OBSERVATION_CANDIDATES = Object.freeze([30, 45, 60, 90]);

/**
 * Provisional parameters. minObservations is the most conservative candidate until the
 * pre-registered selection (§10.6) is made; every other value is an engineering assumption.
 */
export const MULTIVARIABLE_PARAMETERS: Readonly<MultivariableParameters> = Object.freeze({
  minObservations: 90,
  minResidualDf: 20,
  replicates: 499,
  maxFailureShare: 0.05,
  phiMin: -0.8,
  phiMax: 0.97,
  nearUnitRoot: 0.95,
  maxExposureVif: 5,
  maxConditionNumber: 30,
  singularConditionNumber: 1e6,
  maxAbsDfbetas: 1,
  nearConstantShare: 0.9,
  minDistinctValues: 5,
  minBinaryMinority: 5,
  negligiblePer30Min: 0.2,
  influence: true,
});

export type InsufficientReason =
  | 'insufficient_aligned_observations'
  | 'zero_variance'
  | 'near_zero_variance'
  | 'insufficient_residual_df'
  | 'singular_design'
  | 'ill_conditioned_design'
  | 'excessive_multicollinearity'
  | 'fit_failed'
  | 'unstable_ar_estimate'
  | 'excessive_influence'
  | 'bootstrap_failure'
  | 'non_finite_result';

export type AssumptionCode =
  | 'linear_in_exposure'
  | 'linear_calendar_trend'
  | 'ar1_calendar_errors'
  | 'gaussian_bootstrap_null'
  | 'no_unmeasured_confounding'
  | 'covariate_timing_as_audited'
  | 'saturday_sunday_weekend'
  | 'missing_days_ignorable';

export type LimitationCode =
  | 'observational_not_causal'
  | 'single_person'
  | 'self_reported_log'
  | 'repeated_looks'
  | 'ordering_ambiguous_covariates'
  | 'mediator_not_adjusted'
  | 'attenuation_not_interpretable';

export interface SampleSummary {
  n: number;
  firstDay: string | null;
  lastDay: string | null;
  spanDays: number;
  /** Outcome days with a finite score up to `today`. */
  outcomeDays: number;
  /** Outcome days lacking each variable (a day can lack several). */
  lost: Record<string, number>;
}

export interface Estimate {
  perMinute: number;
  per30Min: number;
  standardized: number;
  /** Model-based SE per 30 min. */
  se: number;
  ci90: [number, number];
  ci95: [number, number];
  t: number;
  p: number;
  /** Monte Carlo SE of the bootstrap p. */
  pMcSe: number;
  /** BH within the model's fixed four-test family (refused tests count with p = 1). */
  pAdjusted: number;
}

export interface Diagnostics {
  vif: Record<string, number>;
  conditionNumber: number;
  phi?: number;
  phiNull?: number;
  residualLag1?: { r: number; pairs: number; flagged: boolean } | null;
  effectiveSampleSize?: number;
  influence?: {
    maxAbsDfbetas: number;
    countAboveSizeCutoff: number;
    sizeCutoff: number;
    looMinPer30Min: number;
    looMaxPer30Min: number;
    signChanges: boolean;
    significanceChanges: boolean;
  } | null;
  bootstrap?: { replicates: number; failures: number; critical90: number; critical95: number };
}

export interface MultivariableResult {
  version: typeof MULTIVARIABLE_VERSION;
  analysisDate: string;
  exposure: typeof EXPOSURE;
  outcome: DomainId;
  model: ModelSpec;
  sample: SampleSummary;
  status: 'ok' | 'insufficient_for_inference';
  reasons: InsufficientReason[];
  estimate: Estimate | null;
  practical: 'within_negligible_range' | 'exceeds_negligible_range' | 'undetermined' | null;
  diagnostics: Diagnostics | null;
  flags: string[];
  assumptions: AssumptionCode[];
  limitations: LimitationCode[];
  evidence: 'exploratory_single_person_observational';
}

export interface MultivariableAnalysis {
  version: typeof MULTIVARIABLE_VERSION;
  analysisDate: string;
  /** model × domain, in MULTIVARIABLE_MODELS × DOMAIN_IDS order. */
  results: MultivariableResult[];
}

// ---------------------------------------------------------------------------------------------
// Alignment
// ---------------------------------------------------------------------------------------------

/** 1970-01-01 (day 0) was a Thursday. Saturday and Sunday count as the weekend. */
export function isWeekendDay(dayNum: number): boolean {
  const dow = (((dayNum % 7) + 7) % 7 + 4) % 7; // 0 = Sunday … 6 = Saturday
  return dow === 0 || dow === 6;
}

export interface AlignedRow {
  /** Outcome day number. */
  t: number;
  y: number;
  /** Exposure on t − 1 (minutes). */
  x: number;
  covariates: Partial<Record<CovariateId, number>>;
}

export interface AlignedSample {
  rows: AlignedRow[];
  summary: SampleSummary;
}

/**
 * Builds the complete-case sample for one domain: outcome days d ≤ today with a finite score,
 * the exposure logged on d − 1, and every covariate of every model in `models` observed. Rows
 * after `today` and invalid dates are ignored; the first row of a duplicated date wins. Missing
 * days are gaps, never filled in. Null for an invalid `today`.
 */
export function buildAlignedSample(
  days: readonly AssociationDay[],
  today: string,
  domain: DomainId,
  models: readonly ModelSpec[] = MULTIVARIABLE_MODELS,
): AlignedSample | null {
  const todayNum = localDateToDayNumber(today);
  if (todayNum === null) return null;
  const byDay = new Map<number, AssociationDay>();
  const sorted = days
    .map((day) => ({ day, n: localDateToDayNumber(day.localDate) }))
    .filter((r): r is { day: AssociationDay; n: number } => r.n !== null && r.n <= todayNum)
    .sort((a, b) => a.n - b.n);
  for (const r of sorted) if (!byDay.has(r.n)) byDay.set(r.n, r.day);

  const covs = new Map<CovariateId, CovariateSpec>();
  for (const m of models) for (const c of m.covariates) covs.set(c.id, c);
  const logValue = (d: number, v: ActiveLifestyleVariable) => {
    const row = byDay.get(d);
    return row ? eligibleValue(v, row.lifestyle[v]) : null;
  };
  const lost: Record<string, number> = { [EXPOSURE.id]: 0 };
  for (const id of covs.keys()) lost[id] = 0;
  const rows: AlignedRow[] = [];
  let outcomeDays = 0;
  for (const [d, day] of byDay) {
    const y = day.domainZ[domain];
    if (!isFiniteNumber(y)) continue;
    outcomeDays++;
    let complete = true;
    const x = logValue(d + EXPOSURE.dayOffset, EXPOSURE.id);
    if (x === null) {
      lost[EXPOSURE.id] = (lost[EXPOSURE.id] ?? 0) + 1;
      complete = false;
    }
    const covariates: Partial<Record<CovariateId, number>> = {};
    for (const c of covs.values()) {
      const at = d + c.dayOffset;
      const v = c.source.kind === 'calendar' ? (isWeekendDay(at) ? 1 : 0) : logValue(at, c.source.variable);
      if (v === null) {
        lost[c.id] = (lost[c.id] ?? 0) + 1;
        complete = false;
      } else covariates[c.id] = v;
    }
    if (complete && x !== null) rows.push({ t: d, y, x, covariates });
  }
  const first = rows[0]?.t;
  const last = rows[rows.length - 1]?.t;
  return {
    rows,
    summary: {
      n: rows.length,
      firstDay: first === undefined ? null : dayNumberToLocalDate(first),
      lastDay: last === undefined ? null : dayNumberToLocalDate(last),
      spanDays: first === undefined || last === undefined ? 0 : last - first + 1,
      outcomeDays,
      lost,
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Variance checks
// ---------------------------------------------------------------------------------------------

type VarianceIssue = 'zero_variance' | 'near_zero_variance' | null;

function varianceIssue(values: readonly number[], kind: 'continuous' | 'binary', p: MultivariableParameters): VarianceIssue {
  const n = values.length;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  if (!(sd > 1e-9 * (1 + Math.abs(mean)))) return 'zero_variance';
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  if (kind === 'binary') {
    const minority = Math.min(...counts.values());
    return counts.size < 2 || minority < p.minBinaryMinority ? 'near_zero_variance' : null;
  }
  const modal = Math.max(...counts.values());
  return counts.size < p.minDistinctValues || modal / n > p.nearConstantShare ? 'near_zero_variance' : null;
}

// ---------------------------------------------------------------------------------------------
// Fitting one model
// ---------------------------------------------------------------------------------------------

const BASE_ASSUMPTIONS: AssumptionCode[] = [
  'linear_in_exposure',
  'linear_calendar_trend',
  'ar1_calendar_errors',
  'gaussian_bootstrap_null',
  'no_unmeasured_confounding',
  'missing_days_ignorable',
];

function assumptionsFor(model: ModelSpec): AssumptionCode[] {
  const a = [...BASE_ASSUMPTIONS];
  if (model.covariates.length > 0) a.push('covariate_timing_as_audited', 'saturday_sunday_weekend');
  return a;
}

function limitationsFor(model: ModelSpec): LimitationCode[] {
  const l: LimitationCode[] = [
    'observational_not_causal',
    'single_person',
    'self_reported_log',
    'repeated_looks',
    'mediator_not_adjusted',
    'attenuation_not_interpretable',
  ];
  if (model.covariates.some((c) => c.timing === 'ambiguous')) l.push('ordering_ambiguous_covariates');
  return l;
}

interface Design {
  /** Columns: intercept, trend, exposure, covariates (standardized except the intercept). */
  columns: number[][];
  names: string[];
  /** SD of the raw exposure (minutes), to transform β back to per-minute units. */
  sdX: number;
  sdY: number;
}

const X_INDEX = 2;

function standardize(values: readonly number[]): { z: number[]; sd: number } {
  const n = values.length;
  const m = values.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / n);
  return { z: values.map((v) => (sd > 0 ? (v - m) / sd : 0)), sd };
}

function buildDesign(rows: readonly AlignedRow[], model: ModelSpec): Design {
  const n = rows.length;
  const t = rows.map((r) => r.t);
  const ones = new Array<number>(n).fill(1);
  const trend = standardize(t).z;
  const x = standardize(rows.map((r) => r.x));
  const columns = [ones, trend, x.z];
  const names = ['intercept', 'trend', EXPOSURE.id];
  for (const c of model.covariates) {
    columns.push(standardize(rows.map((r) => r.covariates[c.id] as number)).z);
    names.push(c.id);
  }
  return { columns, names, sdX: x.sd, sdY: standardize(rows.map((r) => r.y)).sd };
}

function dataSeed(tag: string, rows: readonly AlignedRow[]): number {
  return hashStringToSeed(
    `${MULTIVARIABLE_VERSION}|${tag}|${rows
      .map((r) => `${r.t}:${r.y.toFixed(6)}:${r.x.toFixed(6)}:${Object.values(r.covariates).map((v) => (v as number).toFixed(4)).join(':')}`)
      .join(',')}`,
  );
}

interface ModelOutcome {
  status: 'ok' | 'insufficient_for_inference';
  reasons: InsufficientReason[];
  estimate: Omit<Estimate, 'pAdjusted'> | null;
  diagnostics: Diagnostics | null;
  flags: string[];
}

function refused(reasons: InsufficientReason[], diagnostics: Diagnostics | null = null, flags: string[] = []): ModelOutcome {
  return { status: 'insufficient_for_inference', reasons, estimate: null, diagnostics, flags };
}

type Fitter = NonNullable<ReturnType<typeof createCalendarAr1Fitter>>;

/** Fitters depend only on the design and the days; domains with the same days share them. */
export type FitterCache = Map<string, Fitter | null>;

function cachedFitter(cache: FitterCache, key: string, columns: number[][], t: number[], p: MultivariableParameters) {
  if (!cache.has(key)) cache.set(key, createCalendarAr1Fitter(columns, t, { phiMin: p.phiMin, phiMax: p.phiMax }));
  return cache.get(key) ?? null;
}

/**
 * Fits one pre-specified model to an aligned sample. Checks run in stages (§6, §12): design,
 * fit and φ, influence, bootstrap, finiteness. All failing reasons of the first failing stage
 * are returned; later stages are not evaluated.
 */
export function fitMultivariableModel(
  sample: AlignedSample,
  model: ModelSpec,
  domain: DomainId,
  params: Readonly<MultivariableParameters> = MULTIVARIABLE_PARAMETERS,
  cache: FitterCache = new Map(),
): ModelOutcome {
  const { rows } = sample;
  const n = rows.length;
  if (n < params.minObservations) return refused(['insufficient_aligned_observations']);
  const xIssue = varianceIssue(rows.map((r) => r.x), 'continuous', params);
  const yIssue = varianceIssue(rows.map((r) => r.y), 'continuous', params);
  if (xIssue || yIssue) {
    return refused([...new Set([xIssue, yIssue].filter((v): v is 'zero_variance' | 'near_zero_variance' => v !== null))]);
  }

  // Stage 1: design.
  const reasons: InsufficientReason[] = [];
  const k = 3 + model.covariates.length;
  if (n - k - 1 < params.minResidualDf) reasons.push('insufficient_residual_df');
  for (const c of model.covariates) {
    const issue = varianceIssue(rows.map((r) => r.covariates[c.id] as number), c.kind, params);
    if (issue && !reasons.includes(issue)) reasons.push(issue);
  }
  if (reasons.includes('zero_variance')) return refused(reasons);
  const design = buildDesign(rows, model);
  const diag = designDiagnostics(design.columns.slice(1));
  const vif: Record<string, number> = {};
  design.names.slice(1).forEach((name, j) => (vif[name] = diag ? (diag.vif[j] as number) : Infinity));
  const conditionNumber = diag ? diag.conditionNumber : Infinity;
  const diagnostics: Diagnostics = { vif, conditionNumber };
  if (!(conditionNumber <= params.singularConditionNumber)) reasons.push('singular_design');
  else if (conditionNumber > params.maxConditionNumber) reasons.push('ill_conditioned_design');
  if (!((vif[EXPOSURE.id] as number) <= params.maxExposureVif)) reasons.push('excessive_multicollinearity');
  if (reasons.length > 0) return refused(reasons, diagnostics);

  const flags: string[] = [];
  if (Object.entries(vif).some(([name, v]) => name !== EXPOSURE.id && v > params.maxExposureVif)) flags.push('collinear_covariates');

  // Stage 2: fit and φ.
  const t = rows.map((r) => r.t);
  const y = rows.map((r) => r.y);
  const dayKey = t.join(',');
  const fitFull = cachedFitter(cache, `${model.id}|full|${dayKey}`, design.columns, t, params);
  const nullColumns = design.columns.filter((_, j) => j !== X_INDEX);
  const fitNull = cachedFitter(cache, `${model.id}|null|${dayKey}`, nullColumns, t, params);
  if (!fitFull || !fitNull) return refused(['singular_design'], diagnostics, flags);
  const full = fitFull(y);
  const nul = fitNull(y);
  if (!full || !nul) return refused(['fit_failed'], diagnostics, flags);
  diagnostics.phi = full.phi;
  diagnostics.phiNull = nul.phi;
  if (Math.max(full.phi, nul.phi) >= params.nearUnitRoot || Math.min(full.phi, nul.phi) <= params.phiMin) {
    return refused(['unstable_ar_estimate'], diagnostics, flags);
  }
  const betaStd = full.beta[X_INDEX] as number;
  const seStd = full.se[X_INDEX] as number;
  if (!(seStd > 0) || !Number.isFinite(betaStd)) return refused(['non_finite_result'], diagnostics, flags);

  const atPhi = glsAtPhi(design.columns, t, y, full.phi);
  if (atPhi) {
    const sd = Math.sqrt(atPhi.rss / (atPhi.n - k));
    const a: number[] = [];
    const b: number[] = [];
    for (let i = 1; i < atPhi.days.length; i++) {
      if ((atPhi.days[i] as number) - (atPhi.days[i - 1] as number) === 1) {
        a.push((atPhi.innovations[i - 1] as number) / sd);
        b.push((atPhi.innovations[i] as number) / sd);
      }
    }
    diagnostics.residualLag1 = a.length >= 10 ? lag1(a, b) : null;
    if (diagnostics.residualLag1?.flagged) flags.push('residual_autocorrelation');
  }
  diagnostics.effectiveSampleSize = (n * (1 - full.phi)) / (1 + full.phi);

  // Stage 3: influence (leave one day out at fixed φ̂).
  let loo: ReturnType<typeof leaveOneDayOut> = null;
  if (params.influence) {
    loo = leaveOneDayOut(design.columns, t, y, full.phi, X_INDEX);
    if (!loo) return refused(['singular_design'], diagnostics, flags);
    const maxAbs = Math.max(...loo.dfbetas.map(Math.abs));
    if (!(maxAbs <= params.maxAbsDfbetas)) {
      diagnostics.influence = influenceSummary(loo, betaStd, seStd, design.sdX, null);
      return refused(['excessive_influence'], diagnostics, flags);
    }
  }

  // Stage 4: restricted parametric bootstrap under H0 (β_X = 0), φ re-estimated each time.
  const normal = normalGenerator(mulberry32(dataSeed(`${model.id}|${domain}`, rows)));
  const sigma = Math.sqrt(nul.sigma2);
  const fitted = t.map((_, i) => nullColumns.reduce((s, col, j) => s + (nul.beta[j] as number) * (col[i] as number), 0));
  const absT: number[] = [];
  let failures = 0;
  for (let r = 0; r < params.replicates; r++) {
    const e = simulateCalendarAr1(t, nul.phi, sigma, normal);
    const fit = fitFull(fitted.map((f, i) => f + (e[i] as number)));
    const se = fit?.se[X_INDEX];
    if (!fit || !(se !== undefined && se > 0) || !Number.isFinite(fit.beta[X_INDEX] as number)) failures++;
    else absT.push(Math.abs((fit.beta[X_INDEX] as number) / se));
  }
  const c90 = quantile(absT, 0.9);
  const c95 = quantile(absT, 0.95);
  diagnostics.bootstrap = { replicates: params.replicates, failures, critical90: c90 ?? NaN, critical95: c95 ?? NaN };
  if (failures > params.maxFailureShare * params.replicates || c90 === null || c95 === null) {
    return refused(['bootstrap_failure'], diagnostics, flags);
  }
  const tObs = betaStd / seStd;
  let exceed = 0;
  for (const v of absT) if (v >= Math.abs(tObs) - 1e-12) exceed++;
  const p = (1 + exceed) / (1 + absT.length);

  // Back to raw units: β per minute = β_std / sd_X.
  const perMinute = betaStd / design.sdX;
  const se30 = (30 * seStd) / design.sdX;
  const per30 = 30 * perMinute;
  const estimate = {
    perMinute,
    per30Min: per30,
    standardized: design.sdY > 0 ? betaStd / design.sdY : NaN,
    se: se30,
    ci90: [per30 - c90 * se30, per30 + c90 * se30] as [number, number],
    ci95: [per30 - c95 * se30, per30 + c95 * se30] as [number, number],
    t: tObs,
    p,
    pMcSe: Math.sqrt((p * (1 - p)) / absT.length),
  };
  if (loo) {
    diagnostics.influence = influenceSummary(loo, betaStd, seStd, design.sdX, c95);
    if (diagnostics.influence.countAboveSizeCutoff > 0) flags.push('influential_days');
    if (diagnostics.influence.signChanges) flags.push('loo_sign_change');
    if (diagnostics.influence.significanceChanges) flags.push('loo_significance_change');
  }

  // Stage 5: finiteness.
  const numbers = [estimate.perMinute, estimate.per30Min, estimate.standardized, estimate.se, ...estimate.ci90, ...estimate.ci95, estimate.t, estimate.p];
  if (!numbers.every(Number.isFinite)) return refused(['non_finite_result'], diagnostics, flags);
  return { status: 'ok', reasons: [], estimate, diagnostics, flags };
}

function lag1(a: number[], b: number[]) {
  const m = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / m;
  const mb = b.reduce((s, v) => s + v, 0) / m;
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < m; i++) {
    const da = (a[i] as number) - ma;
    const db = (b[i] as number) - mb;
    sab += da * db;
    saa += da * da;
    sbb += db * db;
  }
  const r = saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
  return { r, pairs: m, flagged: Math.abs(r) > 2 / Math.sqrt(m) };
}

function influenceSummary(
  loo: NonNullable<ReturnType<typeof leaveOneDayOut>>,
  betaStd: number,
  seStd: number,
  sdX: number,
  critical95: number | null,
) {
  const n = loo.dfbetas.length;
  const sizeCutoff = 2 / Math.sqrt(n);
  const per30 = loo.estimates.map((b) => (30 * b) / sdX);
  const significant = critical95 !== null && Math.abs(betaStd / seStd) > critical95;
  // Significance after deleting day i, with the bootstrap critical value and the full-data SE.
  const significanceChanges =
    critical95 !== null && loo.estimates.some((b) => Math.abs(b / seStd) > critical95 !== significant);
  return {
    maxAbsDfbetas: Math.max(...loo.dfbetas.map(Math.abs)),
    countAboveSizeCutoff: loo.dfbetas.filter((d) => Math.abs(d) > sizeCutoff).length,
    sizeCutoff,
    looMinPer30Min: Math.min(...per30),
    looMaxPer30Min: Math.max(...per30),
    signChanges: loo.estimates.some((b) => Math.sign(b) !== Math.sign(betaStd) && b !== 0),
    significanceChanges,
  };
}

// ---------------------------------------------------------------------------------------------
// Whole analysis
// ---------------------------------------------------------------------------------------------

function practicalOf(ci95: [number, number], negligible: number): MultivariableResult['practical'] {
  if (ci95[0] >= -negligible && ci95[1] <= negligible) return 'within_negligible_range';
  if (ci95[0] > negligible || ci95[1] < -negligible) return 'exceeds_negligible_range';
  return 'undetermined';
}

/**
 * Runs M0, M1 and M2 for the four domains on the same complete-case days per domain, and adjusts
 * p-values with BH within each model's fixed four-test family (refused tests count as p = 1).
 */
export function analyzeMultivariable(
  days: readonly AssociationDay[],
  today: string,
  params: Readonly<MultivariableParameters> = MULTIVARIABLE_PARAMETERS,
  options: { domains?: readonly DomainId[] } = {},
): MultivariableAnalysis | null {
  if (localDateToDayNumber(today) === null) return null;
  const domains = options.domains ?? DOMAIN_IDS;
  const cache: FitterCache = new Map();
  const results: MultivariableResult[] = [];
  const samples = new Map(domains.map((domain) => [domain, buildAlignedSample(days, today, domain) as AlignedSample]));
  for (const model of MULTIVARIABLE_MODELS) {
    const perDomain = domains.map((domain) => {
      const sample = samples.get(domain) as AlignedSample;
      return { domain, sample, outcome: fitMultivariableModel(sample, model, domain, params, cache) };
    });
    const pRaw = DOMAIN_IDS.map((d) => perDomain.find((r) => r.domain === d)?.outcome.estimate?.p ?? 1);
    const adjusted = benjaminiHochberg(pRaw);
    for (const { domain, sample, outcome } of perDomain) {
      const est = outcome.estimate;
      const estimate: Estimate | null = est ? { ...est, pAdjusted: adjusted[DOMAIN_IDS.indexOf(domain)] as number } : null;
      results.push({
        version: MULTIVARIABLE_VERSION,
        analysisDate: today,
        exposure: EXPOSURE,
        outcome: domain,
        model,
        sample: sample.summary,
        status: outcome.status,
        reasons: outcome.reasons,
        estimate,
        practical: estimate ? practicalOf(estimate.ci95, params.negligiblePer30Min) : null,
        diagnostics: outcome.diagnostics,
        flags: outcome.flags,
        assumptions: assumptionsFor(model),
        limitations: limitationsFor(model),
        evidence: 'exploratory_single_person_observational',
      });
    }
  }
  return { version: MULTIVARIABLE_VERSION, analysisDate: today, results };
}
