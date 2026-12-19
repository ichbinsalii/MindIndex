/**
 * Phase 3.1 multivariable longitudinal associations, protocol v2 — PROTOTYPE, not used by any
 * screen, feature or service (isolation test). Specification: docs/STATISTICAL_ENGINE_PHASE3_1.md.
 *
 * Same question and models as v1 (multivariable-association.ts, kept unchanged as 0.1.0):
 * short-form video on day d − 1 and domain performance on day d, an observational within-person
 * association. Changes in v2:
 *   - primary M1 on the M1-complete sample; M0/M1/M2 comparison block on the common sample (§1);
 *   - conflicting duplicate dates handled per field, independent of order (§1);
 *   - invalid exposure entries per the app's own D-041 rules refuse the analysis and are listed (§3.1);
 *   - outcome-independent partial leverage of the exposure, refusal above 0.5 (§3.2);
 *   - candidate W: restricted wild bootstrap test with HC3 and a separate unrestricted wild
 *     bootstrap-t interval, φ re-estimated in every replicate (§2);
 *   - leave-one-day-out influence is report-only for W (§3.3);
 *   - result contract v2 separates computation from inferential qualification (§5).
 *
 * Pure and deterministic: no clock, no Math.random(); bootstrap seeds are derived from the data.
 */
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import { DAY_MINUTES, DURATION_CEILING } from '@/core/lifestyle/durationLimits';
import { eligibleValue } from '@/core/lifestyle/eligibility';
import {
  benjaminiHochberg,
  benjaminiYekutieli,
  calendarWildTest,
  createCalendarWildFitter,
  designDiagnostics,
  hashStringToSeed,
  isFiniteNumber,
  leaveOneDayOut,
  mulberry32,
  partialLeverage,
  type CalendarWildFitter,
} from '@/core/statistics';
import type { ActiveLifestyleVariable } from '@/types/lifestyle';

import type { AssociationDay } from './analytics';
import { dayNumberToLocalDate, localDateToDayNumber } from './dates';
import {
  EXPOSURE,
  isWeekendDay,
  MULTIVARIABLE_MODELS,
  MULTIVARIABLE_PARAMETERS,
  type AlignedRow,
  type AlignedSample,
  type CovariateId,
  type CovariateSpec,
  type ModelId,
  type ModelSpec,
  type MultivariableParameters,
} from './multivariable-association';

export const MULTIVARIABLE_V2_VERSION = 'multivariable-0.2.0' as const;
export const MULTIVARIABLE_V2_PROTOCOL = 'p3-v2' as const;

export interface MultivariableV2Parameters extends MultivariableParameters {
  /** Refuse when one day carries more than this share of the adjusted exposure variation (§3.2). */
  maxPartialLeverage: number;
}

/** v1 values unchanged except where protocol v2 adds a rule. minObservations is a candidate (§11). */
export const MULTIVARIABLE_V2_PARAMETERS: Readonly<MultivariableV2Parameters> = Object.freeze({
  ...MULTIVARIABLE_PARAMETERS,
  maxPartialLeverage: 0.5,
});

export type V2Reason =
  | 'insufficient_aligned_observations'
  | 'invalid_exposure_entry'
  | 'zero_variance'
  | 'near_zero_variance'
  | 'insufficient_residual_df'
  | 'singular_design'
  | 'ill_conditioned_design'
  | 'excessive_multicollinearity'
  | 'exposure_leverage_concentrated'
  | 'fit_failed'
  | 'unstable_ar_estimate'
  | 'hc3_undefined_leverage'
  | 'bootstrap_failure'
  | 'non_finite_result';

export type V2Assumption =
  | 'linear_in_exposure'
  | 'linear_calendar_trend'
  | 'ar1_calendar_errors'
  | 'whitened_innovations_uncorrelated'
  | 'heteroskedasticity_allowed_hc3'
  | 'no_unmeasured_confounding'
  | 'covariate_timing_as_audited'
  | 'saturday_sunday_weekend'
  | 'missing_days_ignorable';

export type V2Limitation =
  | 'prototype_not_qualified'
  | 'observational_not_causal'
  | 'single_person'
  | 'self_reported_log'
  | 'repeated_looks'
  | 'ordering_ambiguous_covariates'
  | 'mediator_not_adjusted'
  | 'attenuation_not_interpretable';

export type SampleDefinition = 'model_complete' | 'common_complete';

export interface DateConflict {
  date: string;
  field: string;
}

export interface InvalidExposure {
  date: string;
  rule: 'ceiling' | 'screen_time' | 'day_length';
}

export interface SampleSummaryV2 {
  definition: SampleDefinition;
  n: number;
  firstDay: string | null;
  lastDay: string | null;
  spanDays: number;
  outcomeDays: number;
  lost: Record<string, number>;
  conflicts: DateConflict[];
  invalidExposure: InvalidExposure[];
}

export interface SampleV2 {
  rows: AlignedRow[];
  summary: SampleSummaryV2;
}

export interface EstimateV2 {
  perMinute: number;
  per30Min: number;
  standardized: number;
  /** HC3 SE per 30 min. */
  se: number;
  /** Unrestricted wild bootstrap-t intervals; null when that bootstrap failed. */
  ci90: [number, number] | null;
  ci95: [number, number] | null;
  t: number;
  /** Restricted wild bootstrap p. */
  p: number;
  pMcSe: number;
  pAdjustedBH: number;
  pAdjustedBY: number;
}

export interface DiagnosticsV2 {
  vif: Record<string, number>;
  conditionNumber: number;
  leverage?: { maxPartial: number; maxPartialDate: string; aboveTwiceMean: number; informativeDays: number };
  phi?: number;
  phiNull?: number;
  residualLag1?: { r: number; pairs: number; flagged: boolean } | null;
  descriptiveEffectiveN?: { value: number; note: 'ar1_approximation_not_a_validated_sample_size' };
  influence?: {
    maxAbsDfbetas: number;
    countAboveSizeCutoff: number;
    sizeCutoff: number;
    looMinPer30Min: number;
    looMaxPer30Min: number;
    signChanges: boolean;
    significanceChanges: boolean;
    reportOnly: true;
  } | null;
  bootstrap?: {
    test: { replicates: number; failures: number };
    interval: { replicates: number; failures: number; critical90: number; critical95: number } | null;
  };
  testIntervalAgreement?: boolean | null;
}

export interface MultivariableV2Result {
  version: typeof MULTIVARIABLE_V2_VERSION;
  protocol: typeof MULTIVARIABLE_V2_PROTOCOL;
  prototype: true;
  analysisDate: string;
  exposure: typeof EXPOSURE;
  outcome: DomainId;
  model: ModelSpec;
  role: 'primary' | 'comparison';
  sample: SampleSummaryV2;
  computation: 'completed' | 'refused';
  reasons: V2Reason[];
  /** Set when the test was computed but its interval bootstrap failed. */
  intervalReason: 'interval_bootstrap_failure' | null;
  inference: { method: 'calendar_wild_bootstrap_hc3'; qualification: 'not_qualified'; validation: 'protocol_v2_development_only' };
  uncertainty: { test: 'restricted_wild_bootstrap_hc3_t'; interval: 'unrestricted_wild_bootstrap_t_symmetric'; replicates: number };
  estimate: EstimateV2 | null;
  practical: {
    threshold: number;
    unit: 'per_30_min';
    status: 'experimental_placeholder';
    classification: 'within_threshold' | 'exceeds_threshold' | 'undetermined' | null;
  };
  diagnostics: DiagnosticsV2 | null;
  flags: string[];
  assumptions: V2Assumption[];
  limitations: V2Limitation[];
  prohibitedInterpretations: readonly ['causal', 'clinical', 'diagnostic', 'population_norm'];
  evidence: 'exploratory_single_person_observational';
}

export interface MultivariableV2Analysis {
  version: typeof MULTIVARIABLE_V2_VERSION;
  protocol: typeof MULTIVARIABLE_V2_PROTOCOL;
  analysisDate: string;
  /** Primary M1 per domain, then the comparison block M0, M1, M2 per domain. */
  results: MultivariableV2Result[];
}

// ---------------------------------------------------------------------------------------------
// Consolidation of dates (§1: conflicting duplicates)
// ---------------------------------------------------------------------------------------------

const LOG_FIELDS: readonly ActiveLifestyleVariable[] = ['shortVideoMin', 'sleepHours', 'stress', 'workHours', 'screenTimeMin'];

export interface ConsolidatedDay {
  domainZ: Partial<Record<DomainId, number>>;
  lifestyle: Partial<Record<ActiveLifestyleVariable, number>>;
}

/**
 * Per date and per field: equal non-null values merge, conflicting values become missing and are
 * listed, null never conflicts. Dates after `today` and invalid dates are ignored. The result does
 * not depend on input order.
 */
export function consolidateDays(
  days: readonly AssociationDay[],
  todayNum: number,
): { byDay: Map<number, ConsolidatedDay>; conflicts: DateConflict[] } {
  const groups = new Map<number, AssociationDay[]>();
  for (const day of days) {
    const n = localDateToDayNumber(day.localDate);
    if (n === null || n > todayNum) continue;
    const g = groups.get(n);
    if (g) g.push(day);
    else groups.set(n, [day]);
  }
  const byDay = new Map<number, ConsolidatedDay>();
  const conflicts: DateConflict[] = [];
  const merge = (values: (number | null)[], date: number, field: string): number | undefined => {
    const present = values.filter((v): v is number => v !== null);
    if (present.length === 0) return undefined;
    const first = present[0] as number;
    if (present.every((v) => v === first)) return first;
    conflicts.push({ date: dayNumberToLocalDate(date), field });
    return undefined;
  };
  for (const n of [...groups.keys()].sort((a, b) => a - b)) {
    const g = groups.get(n) as AssociationDay[];
    const domainZ: Partial<Record<DomainId, number>> = {};
    for (const k of DOMAIN_IDS) {
      const v = merge(g.map((d) => (isFiniteNumber(d.domainZ[k]) ? (d.domainZ[k] as number) : null)), n, `domainZ.${k}`);
      if (v !== undefined) domainZ[k] = v;
    }
    const lifestyle: Partial<Record<ActiveLifestyleVariable, number>> = {};
    for (const f of LOG_FIELDS) {
      const v = merge(g.map((d) => eligibleValue(f, d.lifestyle[f])), n, `lifestyle.${f}`);
      if (v !== undefined) lifestyle[f] = v;
    }
    byDay.set(n, { domainZ, lifestyle });
  }
  conflicts.sort((a, b) => (a.date === b.date ? a.field.localeCompare(b.field) : a.date.localeCompare(b.date)));
  return { byDay, conflicts };
}

/** The app's own plausibility rules for a stored exposure (D-041), in exact minutes. */
export function exposureValidity(day: ConsolidatedDay): InvalidExposure['rule'] | null {
  const video = day.lifestyle.shortVideoMin;
  if (video === undefined) return null;
  if (video < 0 || video > DURATION_CEILING.shortVideo) return 'ceiling';
  const screen = day.lifestyle.screenTimeMin;
  if (screen !== undefined && video > screen) return 'screen_time';
  const sleep = day.lifestyle.sleepHours;
  if (sleep !== undefined && video > DAY_MINUTES - sleep * 60) return 'day_length';
  return null;
}

/** Complete-case rows for one domain needing the exposure and every covariate in `covariates`. */
export function buildSampleV2(
  byDay: ReadonlyMap<number, ConsolidatedDay>,
  conflicts: readonly DateConflict[],
  domain: DomainId,
  covariates: readonly CovariateSpec[],
  definition: SampleDefinition,
): SampleV2 {
  const lost: Record<string, number> = { [EXPOSURE.id]: 0 };
  for (const c of covariates) lost[c.id] = 0;
  const rows: AlignedRow[] = [];
  const invalidExposure: InvalidExposure[] = [];
  let outcomeDays = 0;
  for (const [d, day] of byDay) {
    const y = day.domainZ[domain];
    if (y === undefined) continue;
    outcomeDays++;
    let complete = true;
    const exposureDay = byDay.get(d + EXPOSURE.dayOffset);
    const x = exposureDay?.lifestyle.shortVideoMin;
    if (x === undefined) {
      lost[EXPOSURE.id] = (lost[EXPOSURE.id] ?? 0) + 1;
      complete = false;
    }
    const cov: Partial<Record<CovariateId, number>> = {};
    for (const c of covariates) {
      const at = d + c.dayOffset;
      const v = c.source.kind === 'calendar' ? (isWeekendDay(at) ? 1 : 0) : byDay.get(at)?.lifestyle[c.source.variable];
      if (v === undefined) {
        lost[c.id] = (lost[c.id] ?? 0) + 1;
        complete = false;
      } else cov[c.id] = v;
    }
    if (!complete || x === undefined) continue;
    const rule = exposureValidity(exposureDay as ConsolidatedDay);
    if (rule) invalidExposure.push({ date: dayNumberToLocalDate(d + EXPOSURE.dayOffset), rule });
    rows.push({ t: d, y, x, covariates: cov });
  }
  const first = rows[0]?.t;
  const last = rows[rows.length - 1]?.t;
  return {
    rows,
    summary: {
      definition,
      n: rows.length,
      firstDay: first === undefined ? null : dayNumberToLocalDate(first),
      lastDay: last === undefined ? null : dayNumberToLocalDate(last),
      spanDays: first === undefined || last === undefined ? 0 : last - first + 1,
      outcomeDays,
      lost,
      conflicts: [...conflicts],
      invalidExposure,
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Fitting one model with candidate W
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

const X_INDEX = 2;

function standardize(values: readonly number[]): { z: number[]; sd: number } {
  const n = values.length;
  const m = values.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / n);
  return { z: values.map((v) => (sd > 0 ? (v - m) / sd : 0)), sd };
}

function buildDesign(rows: readonly AlignedRow[], model: ModelSpec) {
  const n = rows.length;
  const ones = new Array<number>(n).fill(1);
  const x = standardize(rows.map((r) => r.x));
  const columns = [ones, standardize(rows.map((r) => r.t)).z, x.z];
  const names = ['intercept', 'trend', EXPOSURE.id];
  for (const c of model.covariates) {
    columns.push(standardize(rows.map((r) => r.covariates[c.id] as number)).z);
    names.push(c.id);
  }
  return { columns, names, sdX: x.sd, sdY: standardize(rows.map((r) => r.y)).sd };
}

function seedFor(tag: string, rows: readonly AlignedRow[]): number {
  return hashStringToSeed(
    `${MULTIVARIABLE_V2_VERSION}|${tag}|${rows
      .map((r) => `${r.t}:${r.y.toFixed(6)}:${r.x.toFixed(6)}:${Object.values(r.covariates).map((v) => (v as number).toFixed(4)).join(':')}`)
      .join(',')}`,
  );
}

export interface W2Outcome {
  computation: 'completed' | 'refused';
  reasons: V2Reason[];
  intervalReason: 'interval_bootstrap_failure' | null;
  estimate: Omit<EstimateV2, 'pAdjustedBH' | 'pAdjustedBY'> | null;
  diagnostics: DiagnosticsV2 | null;
  flags: string[];
}

const refusedW = (reasons: V2Reason[], diagnostics: DiagnosticsV2 | null = null, flags: string[] = []): W2Outcome => ({
  computation: 'refused',
  reasons,
  intervalReason: null,
  estimate: null,
  diagnostics,
  flags,
});

/** Fitters depend only on the design and the days. */
export type WildFitterCache = Map<string, CalendarWildFitter | null>;

function cached(cache: WildFitterCache, key: string, make: () => CalendarWildFitter | null) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) ?? null;
}

/**
 * Candidate W for one model and domain (§2–§4). Stages: sample, design (incl. leverage), fit and φ,
 * test bootstrap, finiteness. All failing reasons of the first failing stage are returned.
 */
export function fitModelW(
  sample: SampleV2,
  model: ModelSpec,
  domain: DomainId,
  params: Readonly<MultivariableV2Parameters> = MULTIVARIABLE_V2_PARAMETERS,
  cache: WildFitterCache = new Map(),
): W2Outcome {
  const { rows } = sample;
  const n = rows.length;
  // Stage 1: sample.
  if (n < params.minObservations) return refusedW(['insufficient_aligned_observations']);
  if (sample.summary.invalidExposure.length > 0) return refusedW(['invalid_exposure_entry']);
  const xIssue = varianceIssue(rows.map((r) => r.x), 'continuous', params);
  const yIssue = varianceIssue(rows.map((r) => r.y), 'continuous', params);
  if (xIssue || yIssue) return refusedW([...new Set([xIssue, yIssue].filter((v): v is 'zero_variance' | 'near_zero_variance' => v !== null))]);

  // Stage 2: design.
  const reasons: V2Reason[] = [];
  const k = 3 + model.covariates.length;
  if (n - k - 1 < params.minResidualDf) reasons.push('insufficient_residual_df');
  for (const c of model.covariates) {
    const issue = varianceIssue(rows.map((r) => r.covariates[c.id] as number), c.kind, params);
    if (issue && !reasons.includes(issue)) reasons.push(issue);
  }
  if (reasons.includes('zero_variance')) return refusedW(reasons);
  const design = buildDesign(rows, model);
  const dd = designDiagnostics(design.columns.slice(1));
  const vif: Record<string, number> = {};
  design.names.slice(1).forEach((name, j) => (vif[name] = dd ? (dd.vif[j] as number) : Infinity));
  const conditionNumber = dd ? dd.conditionNumber : Infinity;
  const diagnostics: DiagnosticsV2 = { vif, conditionNumber };
  if (!(conditionNumber <= params.singularConditionNumber)) reasons.push('singular_design');
  else if (conditionNumber > params.maxConditionNumber) reasons.push('ill_conditioned_design');
  if (!((vif[EXPOSURE.id] as number) <= params.maxExposureVif)) reasons.push('excessive_multicollinearity');
  const nuisance = design.columns.filter((_, j) => j !== X_INDEX);
  const lambda = partialLeverage(design.columns[X_INDEX] as number[], nuisance);
  if (lambda) {
    let iMax = 0;
    lambda.forEach((v, i) => {
      if (v > (lambda[iMax] as number)) iMax = i;
    });
    diagnostics.leverage = {
      maxPartial: lambda[iMax] as number,
      // The exposure of outcome day t was recorded on t − 1.
      maxPartialDate: dayNumberToLocalDate((rows[iMax] as AlignedRow).t + EXPOSURE.dayOffset),
      aboveTwiceMean: lambda.filter((v) => v > 2 / n).length,
      informativeDays: 1 / lambda.reduce((s, v) => s + v * v, 0),
    };
    if (diagnostics.leverage.maxPartial > params.maxPartialLeverage) reasons.push('exposure_leverage_concentrated');
  } else if (!reasons.includes('singular_design')) reasons.push('singular_design');
  if (reasons.length > 0) return refusedW(reasons, diagnostics);
  const flags: string[] = [];
  if (Object.entries(vif).some(([name, v]) => name !== EXPOSURE.id && v > params.maxExposureVif)) flags.push('collinear_covariates');
  if ((diagnostics.leverage?.aboveTwiceMean ?? 0) > 0 && (diagnostics.leverage?.maxPartial ?? 0) > 0.2) flags.push('high_exposure_leverage_days');

  // Stage 3: fit and φ.
  const t = rows.map((r) => r.t);
  const y = rows.map((r) => r.y);
  const dayKey = t.join(',');
  const opts = { phiMin: params.phiMin, phiMax: params.phiMax };
  const fullF = cached(cache, `${model.id}|full|${dayKey}`, () => createCalendarWildFitter(design.columns, t, X_INDEX, opts));
  const nullF = cached(cache, `${model.id}|null|${dayKey}`, () => createCalendarWildFitter(nuisance, t, -1, opts));
  if (!fullF || !nullF) return refusedW(['singular_design'], diagnostics, flags);
  const full = fullF.fit(y);
  const nul = nullF.fit(y);
  if (!full || !nul) return refusedW(['fit_failed'], diagnostics, flags);
  diagnostics.phi = full.phi;
  diagnostics.phiNull = nul.phi;
  if (Math.max(full.phi, nul.phi) >= params.nearUnitRoot || Math.min(full.phi, nul.phi) <= params.phiMin) {
    return refusedW(['unstable_ar_estimate'], diagnostics, flags);
  }
  if (full.hc3Var === null || !(full.hc3Var > 0)) return refusedW(['hc3_undefined_leverage'], diagnostics, flags);

  // Whitened residuals at φ̂: lag-1 correlation over consecutive days (flag only, §2.5).
  const sd = Math.sqrt(full.residuals.reduce((s, v) => s + v * v, 0) / (n - k));
  const la: number[] = [];
  const lb: number[] = [];
  for (let i = 1; i < n; i++) {
    if ((t[i] as number) - (t[i - 1] as number) === 1) {
      la.push((full.residuals[i - 1] as number) / sd);
      lb.push((full.residuals[i] as number) / sd);
    }
  }
  diagnostics.residualLag1 = la.length >= 10 ? lag1(la, lb) : null;
  if (diagnostics.residualLag1?.flagged) flags.push('residual_autocorrelation');
  diagnostics.descriptiveEffectiveN = { value: (n * (1 - full.phi)) / (1 + full.phi), note: 'ar1_approximation_not_a_validated_sample_size' };

  // Stage 4: restricted test bootstrap, then the separate interval bootstrap.
  const w = calendarWildTest(fullF, nullF, X_INDEX, y, {
    replicates: params.replicates,
    maxFailureShare: params.maxFailureShare,
    rngTest: mulberry32(seedFor(`${model.id}|${sample.summary.definition}|${domain}|test`, rows)),
    rngInterval: mulberry32(seedFor(`${model.id}|${sample.summary.definition}|${domain}|interval`, rows)),
  });
  if (!w.ok) return refusedW([w.reason], diagnostics, flags);
  const r = w.result;

  // Leave one day out at fixed φ̂: report-only for W (§3.3).
  if (params.influence) {
    const loo = leaveOneDayOut(design.columns, t, y, r.phi, X_INDEX);
    if (loo) {
      const sizeCutoff = 2 / Math.sqrt(n);
      const per30 = loo.estimates.map((v) => (30 * v) / design.sdX);
      const c95 = r.interval?.critical95 ?? null;
      const significant = c95 !== null && Math.abs(r.t) > c95;
      diagnostics.influence = {
        maxAbsDfbetas: Math.max(...loo.dfbetas.map(Math.abs)),
        countAboveSizeCutoff: loo.dfbetas.filter((d) => Math.abs(d) > sizeCutoff).length,
        sizeCutoff,
        looMinPer30Min: Math.min(...per30),
        looMaxPer30Min: Math.max(...per30),
        signChanges: loo.estimates.some((v) => Math.sign(v) !== Math.sign(r.beta) && v !== 0),
        // With the interval's critical value and the full-data HC3 SE.
        significanceChanges: c95 !== null && loo.estimates.some((v) => Math.abs(v / r.hc3Se) > c95 !== significant),
        reportOnly: true,
      };
      if (diagnostics.influence.countAboveSizeCutoff > 0) flags.push('influential_days');
      if (diagnostics.influence.signChanges) flags.push('loo_sign_change');
      if (diagnostics.influence.significanceChanges) flags.push('loo_significance_change');
    } else diagnostics.influence = null;
  }

  diagnostics.bootstrap = { test: r.restricted, interval: r.interval };
  const perMinute = r.beta / design.sdX;
  const per30 = 30 * perMinute;
  const se30 = (30 * r.hc3Se) / design.sdX;
  const ci = (c: number): [number, number] => [per30 - c * se30, per30 + c * se30];
  const ci90 = r.interval ? ci(r.interval.critical90) : null;
  const ci95 = r.interval ? ci(r.interval.critical95) : null;
  const estimate: Omit<EstimateV2, 'pAdjustedBH' | 'pAdjustedBY'> = {
    perMinute,
    per30Min: per30,
    standardized: design.sdY > 0 ? r.beta / design.sdY : NaN,
    se: se30,
    ci90,
    ci95,
    t: r.t,
    p: r.p,
    pMcSe: Math.sqrt((r.p * (1 - r.p)) / (r.restricted.replicates - r.restricted.failures)),
  };
  diagnostics.testIntervalAgreement = ci95 ? (r.p <= 0.05) === (ci95[0] > 0 || ci95[1] < 0) : null;
  if (diagnostics.testIntervalAgreement === false) flags.push('test_interval_disagree');

  // Stage 5: finiteness.
  const numbers = [perMinute, per30, estimate.standardized, se30, r.t, r.p, ...(ci90 ?? []), ...(ci95 ?? [])];
  if (!numbers.every(Number.isFinite)) return refusedW(['non_finite_result'], diagnostics, flags);
  return { computation: 'completed', reasons: [], intervalReason: r.interval ? null : 'interval_bootstrap_failure', estimate, diagnostics, flags };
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

// ---------------------------------------------------------------------------------------------
// Whole analysis
// ---------------------------------------------------------------------------------------------

const M = (id: ModelId) => MULTIVARIABLE_MODELS.find((m) => m.id === id) as ModelSpec;

function assumptionsFor(model: ModelSpec): V2Assumption[] {
  const a: V2Assumption[] = [
    'linear_in_exposure',
    'linear_calendar_trend',
    'ar1_calendar_errors',
    'whitened_innovations_uncorrelated',
    'heteroskedasticity_allowed_hc3',
    'no_unmeasured_confounding',
    'missing_days_ignorable',
  ];
  if (model.covariates.length > 0) a.push('covariate_timing_as_audited', 'saturday_sunday_weekend');
  return a;
}

function limitationsFor(model: ModelSpec): V2Limitation[] {
  const l: V2Limitation[] = [
    'prototype_not_qualified',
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

function practicalOf(ci95: [number, number] | null, threshold: number) {
  if (!ci95) return 'undetermined' as const;
  if (ci95[0] >= -threshold && ci95[1] <= threshold) return 'within_threshold' as const;
  if (ci95[0] > threshold || ci95[1] < -threshold) return 'exceeds_threshold' as const;
  return 'undetermined' as const;
}

/** The union of the comparison models' covariates (the v1 common-sample rule). */
export function commonCovariates(): CovariateSpec[] {
  const m = new Map<CovariateId, CovariateSpec>();
  for (const model of MULTIVARIABLE_MODELS) for (const c of model.covariates) m.set(c.id, c);
  return [...m.values()];
}

export interface V2Samples {
  primary: SampleV2;
  common: SampleV2;
  /** True when both samples contain exactly the same rows. */
  identical: boolean;
}

/** Primary (M1-complete) and common-complete samples for one domain; null for an invalid `today`. */
export function buildV2Samples(days: readonly AssociationDay[], today: string, domain: DomainId): V2Samples | null {
  const todayNum = localDateToDayNumber(today);
  if (todayNum === null) return null;
  const { byDay, conflicts } = consolidateDays(days, todayNum);
  const primary = buildSampleV2(byDay, conflicts, domain, M('M1').covariates, 'model_complete');
  const common = buildSampleV2(byDay, conflicts, domain, commonCovariates(), 'common_complete');
  const identical = primary.rows.length === common.rows.length && primary.rows.every((r, i) => r.t === common.rows[i]?.t);
  return { primary, common, identical };
}

/**
 * Primary M1 (model-complete sample) for every domain, then the comparison block M0, M1, M2 on the
 * common sample. BH and BY within each fixed four-domain family; refused tests count as p = 1.
 */
export function analyzeMultivariableV2(
  days: readonly AssociationDay[],
  today: string,
  params: Readonly<MultivariableV2Parameters> = MULTIVARIABLE_V2_PARAMETERS,
  options: { domains?: readonly DomainId[]; comparison?: boolean } = {},
): MultivariableV2Analysis | null {
  if (localDateToDayNumber(today) === null) return null;
  const domains = options.domains ?? DOMAIN_IDS;
  const samples = new Map(domains.map((d) => [d, buildV2Samples(days, today, d) as V2Samples]));
  const cache: WildFitterCache = new Map();
  const results: MultivariableV2Result[] = [];

  const family = (role: 'primary' | 'comparison', model: ModelSpec, pick: (s: V2Samples) => SampleV2, reuse?: Map<DomainId, W2Outcome>) => {
    const out = domains.map((domain) => {
      const s = samples.get(domain) as V2Samples;
      const sample = pick(s);
      const shared = reuse && s.identical ? reuse.get(domain) : undefined;
      return { domain, sample, outcome: shared ?? fitModelW(sample, model, domain, params, cache) };
    });
    const pRaw = DOMAIN_IDS.map((d) => out.find((r) => r.domain === d)?.outcome.estimate?.p ?? 1);
    const bh = benjaminiHochberg(pRaw);
    const by = benjaminiYekutieli(pRaw);
    for (const { domain, sample, outcome } of out) {
      const j = DOMAIN_IDS.indexOf(domain);
      const estimate: EstimateV2 | null = outcome.estimate
        ? { ...outcome.estimate, pAdjustedBH: bh[j] as number, pAdjustedBY: by[j] as number }
        : null;
      results.push({
        version: MULTIVARIABLE_V2_VERSION,
        protocol: MULTIVARIABLE_V2_PROTOCOL,
        prototype: true,
        analysisDate: today,
        exposure: EXPOSURE,
        outcome: domain,
        model,
        role,
        sample: sample.summary,
        computation: outcome.computation,
        reasons: outcome.reasons,
        intervalReason: outcome.intervalReason,
        inference: { method: 'calendar_wild_bootstrap_hc3', qualification: 'not_qualified', validation: 'protocol_v2_development_only' },
        uncertainty: { test: 'restricted_wild_bootstrap_hc3_t', interval: 'unrestricted_wild_bootstrap_t_symmetric', replicates: params.replicates },
        estimate,
        practical: {
          threshold: params.negligiblePer30Min,
          unit: 'per_30_min',
          status: 'experimental_placeholder',
          classification: estimate ? practicalOf(estimate.ci95, params.negligiblePer30Min) : null,
        },
        diagnostics: outcome.diagnostics,
        flags: outcome.flags,
        assumptions: assumptionsFor(model),
        limitations: limitationsFor(model),
        prohibitedInterpretations: ['causal', 'clinical', 'diagnostic', 'population_norm'] as const,
        evidence: 'exploratory_single_person_observational',
      });
    }
    return new Map(out.map((r) => [r.domain, r.outcome]));
  };

  const primary = family('primary', M('M1'), (s) => s.primary);
  if (options.comparison !== false) {
    family('comparison', M('M0'), (s) => s.common);
    family('comparison', M('M1'), (s) => s.common, primary);
    family('comparison', M('M2'), (s) => s.common);
  }
  return { version: MULTIVARIABLE_V2_VERSION, protocol: MULTIVARIABLE_V2_PROTOCOL, analysisDate: today, results };
}

/** For validation runners: the v1 sample shape expected by the C2 benchmark (fitMultivariableModel). */
export function asV1Sample(sample: SampleV2): AlignedSample {
  const { definition: _d, conflicts: _c, invalidExposure: _i, ...rest } = sample.summary;
  return { rows: sample.rows, summary: rest };
}
