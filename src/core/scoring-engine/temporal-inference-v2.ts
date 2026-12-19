/**
 * Phase 2.1 inference candidates for one lagged association (docs/STATISTICAL_ENGINE_SPEC.md §3.6).
 * PROTOTYPE: no screen, feature or service imports this module (isolation test). Pure and
 * deterministic: resampling seeds are derived from the data.
 *
 * Candidate 1: fixed-b calendar HAC whose critical values come from a naive i.i.d. bootstrap with
 *   the observed calendar days held fixed (Rho & Vogelsang, 2019). It keeps the actual n and the
 *   actual gap pattern instead of the asymptotic table for equally spaced data.
 * Candidate 2: GLS regression of the outcome on the exposure summary and a linear calendar trend,
 *   with AR(1) errors on the calendar (gaps are elapsed time). Inference by a parametric bootstrap
 *   of the t statistic under the null that re-estimates φ in every replicate, so the estimation
 *   of the nuisance parameter is accounted for.
 */
import {
  calendarHacSlope,
  createCalendarAr1Fitter,
  hashStringToSeed,
  isFiniteNumber,
  linearResiduals,
  mulberry32,
  normalGenerator,
  quantile,
  randInt,
  simulateCalendarAr1,
  standardizedRanks,
} from '@/core/statistics';

import type { InferenceInput } from './temporal-inference';

export const INFERENCE_V2_VERSION = 'inference-0.2.0' as const;

export interface V2Parameters {
  /** Candidate 1: bandwidth L = fixedB × calendar span (days). */
  fixedB: number;
  /** Fewer pairs than this: insufficient_for_inference. */
  minPairsForInference: number;
  /** Bootstrap replicates for both candidates. */
  replicates: number;
  /** More failed replicates than this share: unstable_resamples. */
  maxFailureShare: number;
  /** Candidate 2: φ is estimated on a 0.01 grid over [phiMin, phiMax]; φ̂ ≥ nearUnitRoot is refused. */
  phiMin: number;
  phiMax: number;
  nearUnitRoot: number;
}

/** Values compared on development seeds (spec §3.6). */
export const DEVELOPMENT_CANDIDATES_V2 = Object.freeze({
  fixedB: Object.freeze([0.3, 0.5, 0.75, 1.0]),
  minPairsForInference: Object.freeze([30, 45, 60]),
});

/** Shared settings; fixedB and the minimum match the development-stage selection (V2_SELECTED). */
export const INFERENCE_V2_PARAMETERS: Readonly<V2Parameters> = Object.freeze({
  fixedB: 0.75,
  minPairsForInference: 30,
  replicates: 499,
  maxFailureShare: 0.05,
  phiMin: -0.8,
  phiMax: 0.97,
  nearUnitRoot: 0.95,
});

/**
 * Settings selected on development seeds by the rules of spec §3.6.5 and frozen before the
 * confirmation run (docs/STATISTICAL_INFERENCE_VALIDATION_2_1.md, Stage B). null would mean the
 * candidate was not selected. Changing a value is a new method version.
 */
export const V2_SELECTED: Readonly<{
  fixedB: Readonly<{ b: number; minPairs: number }> | null;
  ar1: Readonly<{ minPairs: number }> | null;
}> = Object.freeze({
  fixedB: Object.freeze({ b: 0.75, minPairs: 30 }),
  ar1: Object.freeze({ minPairs: 30 }),
});

export type V2Reason =
  | 'too_few_pairs'
  | 'no_variation'
  | 'degenerate_variance'
  | 'unstable_resamples'
  | 'fit_failed'
  | 'near_unit_root';

export interface V2Insufficient {
  status: 'insufficient_for_inference';
  reason: V2Reason;
}

export interface V2Result {
  status: 'ok';
  /** Candidate 1: detrended Spearman ρ. Candidate 2: GLS slope per unit of the exposure. */
  estimate: number;
  se: number;
  t: number;
  p: number;
  ci90: [number, number];
  ci95: [number, number];
  /** Bootstrap critical values of |t| at 90% and 95%. */
  critical90: number;
  critical95: number;
  replicates: number;
  failures: number;
}

export interface Ar1Result extends V2Result {
  /** φ̂ of the full model and of the null (no-exposure) model. */
  phi: number;
  phiNull: number;
}

const refuse = (reason: V2Reason): V2Insufficient => ({ status: 'insufficient_for_inference', reason });

function validInput(input: InferenceInput): boolean {
  const { x, y, t } = input;
  const n = x.length;
  return (
    y.length === n &&
    t.length === n &&
    new Set(t).size === n &&
    [...x, ...y, ...t].every(isFiniteNumber) &&
    t.every((d) => Number.isInteger(d))
  );
}

function dataSeed(tag: string, input: InferenceInput): number {
  const { x, y, t } = input;
  return hashStringToSeed(
    `${INFERENCE_V2_VERSION}|${tag}|${t.map((d, i) => `${d}:${(x[i] as number).toFixed(6)}:${(y[i] as number).toFixed(6)}`).join(',')}`,
  );
}

function bootstrapSummary(
  observed: { estimate: number; se: number; t: number },
  tStars: number[],
  failures: number,
  replicates: number,
  maxFailureShare: number,
): V2Result | V2Insufficient {
  if (failures > maxFailureShare * replicates || tStars.length === 0) return refuse('unstable_resamples');
  const abs = tStars.map(Math.abs);
  const c90 = quantile(abs, 0.9);
  const c95 = quantile(abs, 0.95);
  if (c90 === null || c95 === null) return refuse('unstable_resamples');
  let exceed = 0;
  const absT = Math.abs(observed.t);
  for (const v of abs) if (v >= absT - 1e-12) exceed++;
  const { estimate, se } = observed;
  return {
    status: 'ok',
    estimate,
    se,
    t: observed.t,
    p: (1 + exceed) / (1 + abs.length),
    ci90: [estimate - c90 * se, estimate + c90 * se],
    ci95: [estimate - c95 * se, estimate + c95 * se],
    critical90: c90,
    critical95: c95,
    replicates,
    failures,
  };
}

/**
 * Candidate 1 for several bandwidth fractions at once (they share the resamples). Each replicate
 * draws n pairs with replacement, places them on the observed days, repeats the full statistic
 * (detrend → standardized ranks → calendar HAC) and records t* = (ρ̂* − ρ̂) / se*.
 */
export function fixedBIidBootstrap(
  input: InferenceInput,
  bValues: readonly number[],
  params: Readonly<V2Parameters> = INFERENCE_V2_PARAMETERS,
): Map<number, V2Result | V2Insufficient> {
  const out = new Map<number, V2Result | V2Insufficient>();
  const all = (reason: V2Reason) => {
    for (const b of bValues) out.set(b, refuse(reason));
    return out;
  };
  const { x, y, t } = input;
  const n = x.length;
  if (n < params.minPairsForInference || !validInput(input)) return all('too_few_pairs');
  const span = Math.max(...t) - Math.min(...t) + 1;
  const rx = linearResiduals(x, t);
  const ry = linearResiduals(y, t);
  const u = rx ? standardizedRanks(rx) : null;
  const v = ry ? standardizedRanks(ry) : null;
  if (!u || !v) return all('no_variation');

  const observed = new Map<number, { estimate: number; se: number; t: number }>();
  for (const b of bValues) {
    const h = calendarHacSlope(u, v, t, b * span);
    if (h) observed.set(b, { estimate: h.beta, se: h.se, t: h.t });
    else out.set(b, refuse('degenerate_variance'));
  }
  const active = bValues.filter((b) => observed.has(b));
  const tStars = new Map<number, number[]>(active.map((b) => [b, []]));
  const failures = new Map<number, number>(active.map((b) => [b, 0]));
  const rng = mulberry32(dataSeed('iid', input));
  for (let r = 0; r < params.replicates && active.length > 0; r++) {
    const xs = new Array<number>(n);
    const ys = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      const j = randInt(rng, 0, n - 1);
      xs[i] = x[j] as number;
      ys[i] = y[j] as number;
    }
    const rxs = linearResiduals(xs, t);
    const rys = linearResiduals(ys, t);
    const us = rxs ? standardizedRanks(rxs) : null;
    const vs = rys ? standardizedRanks(rys) : null;
    for (const b of active) {
      const h = us && vs ? calendarHacSlope(us, vs, t, b * span) : null;
      if (!h) failures.set(b, (failures.get(b) as number) + 1);
      else (tStars.get(b) as number[]).push((h.beta - (observed.get(b) as { estimate: number }).estimate) / h.se);
    }
  }
  for (const b of active)
    out.set(
      b,
      bootstrapSummary(observed.get(b)!, tStars.get(b)!, failures.get(b)!, params.replicates, params.maxFailureShare),
    );
  return out;
}

/** Candidate 1 with the configured bandwidth. */
export function fixedBBootstrapTest(
  input: InferenceInput,
  params: Readonly<V2Parameters> = INFERENCE_V2_PARAMETERS,
): V2Result | V2Insufficient {
  return fixedBIidBootstrap(input, [params.fixedB], params).get(params.fixedB)!;
}

/**
 * Candidate 2. The exposure is standardized internally; the slope, SE and interval are reported
 * per unit of the original exposure. The null model (intercept and trend only) supplies φ̂₀ and σ̂₀
 * for the parametric bootstrap; each replicate refits the full model, φ included.
 */
export function calendarAr1Test(
  input: InferenceInput,
  params: Readonly<V2Parameters> = INFERENCE_V2_PARAMETERS,
): Ar1Result | V2Insufficient {
  const { x, y, t } = input;
  const n = x.length;
  if (n < params.minPairsForInference || !validInput(input)) return refuse('too_few_pairs');
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const sx = Math.sqrt(x.reduce((a, b) => a + (b - mx) ** 2, 0) / n);
  if (!(sx > 1e-12) || new Set(y).size < 3) return refuse('no_variation');
  const mt = t.reduce((a, b) => a + b, 0) / n;
  const span = Math.max(...t) - Math.min(...t) + 1;
  const ones = new Array<number>(n).fill(1);
  const trend = t.map((d) => (d - mt) / span);
  const xs = x.map((v) => (v - mx) / sx);
  const opts = { phiMin: params.phiMin, phiMax: params.phiMax };

  const fitFull = createCalendarAr1Fitter([ones, trend, xs], t, opts);
  const fitNull = createCalendarAr1Fitter([ones, trend], t, opts);
  const full = fitFull?.(y) ?? null;
  const nul = fitNull?.(y) ?? null;
  if (!fitFull || !full || !nul) return refuse('fit_failed');
  if (full.phi >= params.nearUnitRoot || nul.phi >= params.nearUnitRoot) return refuse('near_unit_root');
  const beta = full.beta[2] as number;
  const se = full.se[2] as number;
  if (!(se > 0)) return refuse('degenerate_variance');

  const normal = normalGenerator(mulberry32(dataSeed('ar1', input)));
  const sigma = Math.sqrt(nul.sigma2);
  const fitted = trend.map((tr) => (nul.beta[0] as number) + (nul.beta[1] as number) * tr);
  const tStars: number[] = [];
  let failures = 0;
  for (let r = 0; r < params.replicates; r++) {
    const e = simulateCalendarAr1(t, nul.phi, sigma, normal);
    const ys = fitted.map((f, i) => f + (e[i] as number));
    const fit = fitFull(ys);
    if (!fit || !((fit.se[2] as number) > 0)) failures++;
    else tStars.push((fit.beta[2] as number) / (fit.se[2] as number));
  }
  const summary = bootstrapSummary(
    { estimate: beta / sx, se: se / sx, t: beta / se },
    tStars,
    failures,
    params.replicates,
    params.maxFailureShare,
  );
  return summary.status === 'ok' ? { ...summary, phi: full.phi, phiNull: nul.phi } : summary;
}
