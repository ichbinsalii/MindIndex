/**
 * Inference for one temporal association — PROTOTYPE, not used by any screen.
 * Specification: docs/STATISTICAL_ENGINE_SPEC.md §3 (Phase 2). Validation:
 * docs/STATISTICAL_INFERENCE_VALIDATION.md.
 *
 * Estimand: Spearman's rank correlation between the calendar-detrended exposure (window mean)
 * and the calendar-detrended outcome, the same quantity Phase 1 and production report. It equals
 * the slope of standardized residual ranks of the outcome on those of the exposure, which is what
 * the HAC methods test.
 *
 * Primary candidates: calendar-kernel HAC with fixed-b critical values (tests and Wald
 * intervals) and the calendar moving-block bootstrap (percentile intervals). Benchmarks: the
 * independence t approximation (what production uses), HAC with a conventional bandwidth and
 * normal critical values, the calendar shift test and an effective-sample-size correction.
 */
import {
  correlationPValue,
  hashStringToSeed,
  isFiniteNumber,
  linearResiduals,
  spearman,
} from '@/core/statistics';
import {
  calendarBlockBootstrap,
  calendarHacSlope,
  calendarShiftTest,
  effectiveSampleSize,
  fixedBTwoSidedP,
  normalTwoSidedP,
  percentileInterval,
  standardizedRanks,
} from '@/core/statistics/dependent';
import { FIXED_B_BARTLETT } from '@/core/statistics/fixed-b-table';

export const INFERENCE_VERSION = 'inference-0.1.0' as const;

export interface InferenceParameters {
  /** Fixed-b HAC: bandwidth L = fixedB × calendar span (days). */
  fixedB: number;
  /** Conventional HAC benchmark: L = ⌈nwConstant · n^(1/3)⌉ with normal critical values. */
  nwConstant: number;
  /**
   * Bootstrap block length ℓ = ⌈blockConstant · span^(1/4)⌉ days. The 1/4 rate is Hall, Horowitz
   * & Jing's (1995) order for one-sided distribution functions, which equal-tailed percentile
   * intervals rely on; the constant is chosen on development seeds.
   */
  blockConstant: number;
  bootstrapReplicates: number;
  /** Fewer pairs than this: insufficient_for_inference for every method. */
  minPairsForInference: number;
  /** Fewer bootstrap blocks than this: the bootstrap refuses. */
  minBlocks: number;
  /** More failed resamples than this share: the bootstrap refuses. */
  maxBootstrapFailureShare: number;
  /** Shift test: smallest shift in days, and fewest usable shifts. */
  shiftMinDays: number;
  minShifts: number;
  /** Fewest aligned pairs for one shifted statistic. */
  minShiftPairs: number;
}

/**
 * Values to compare on development seeds (docs/STATISTICAL_ENGINE_SPEC.md §3.4). The frozen
 * choice is INFERENCE_PARAMETERS; changing it after the validation run is a method change.
 */
export const DEVELOPMENT_CANDIDATES = Object.freeze({
  fixedB: Object.freeze([0.1, 0.2, 0.3, 0.5]),
  blockConstant: Object.freeze([1, 2, 3]),
  minPairsForInference: Object.freeze([20, 30, 45, 60]),
});

/**
 * Frozen after the development run (docs/STATISTICAL_INFERENCE_VALIDATION.md). The selection
 * rules of spec §3.4 were applied mechanically: no candidate met every target, so fixedB and
 * blockConstant are the fallbacks (smallest worst-case excess / shortfall) and
 * minPairsForInference is the rule's default of 60. Changing any value is a new method version.
 */
export const INFERENCE_PARAMETERS: Readonly<InferenceParameters> = Object.freeze({
  fixedB: 0.5,
  nwConstant: 0.75,
  blockConstant: 3,
  bootstrapReplicates: 499,
  minPairsForInference: 60,
  minBlocks: 10,
  maxBootstrapFailureShare: 0.05,
  shiftMinDays: 7,
  minShifts: 19,
  minShiftPairs: 10,
});

export type InsufficientReason =
  | 'too_few_pairs'
  | 'no_variation'
  | 'degenerate_variance'
  | 'too_few_blocks'
  | 'unstable_resamples'
  | 'too_few_shifts'
  /** The caller asked to skip this method (InferenceOptions); not a statement about the data. */
  | 'skipped';

export interface Insufficient {
  status: 'insufficient_for_inference';
  reason: InsufficientReason;
}

export interface TestResult {
  status: 'ok';
  p: number;
}

export interface HacResult {
  status: 'ok';
  t: number;
  se: number;
  p: number;
  bandwidthDays: number;
  /** Wald intervals β ± c·se with the method's critical values. */
  ci90: [number, number];
  ci95: [number, number];
}

export interface BootstrapResult {
  status: 'ok';
  ci90: [number, number];
  ci95: [number, number];
  blockDays: number;
  blocks: number;
  replicates: number;
  failures: number;
}

export interface InferenceInput {
  /** Exposure summary per pair (window mean). */
  x: readonly number[];
  /** Outcome per pair. */
  y: readonly number[];
  /** Outcome day number per pair (unique). */
  t: readonly number[];
}

export interface InferenceResult {
  version: typeof INFERENCE_VERSION;
  n: number;
  spanDays: number;
  /** Spearman ρ of the detrended series (unrounded); null when no estimate exists. */
  estimate: number | null;
  naive: TestResult | Insufficient;
  hacConventional: HacResult | Insufficient;
  hacFixedB: HacResult | Insufficient;
  bootstrap: BootstrapResult | Insufficient;
  shift: (TestResult & { shifts: number }) | Insufficient;
  ess: (TestResult & { nEff: number }) | Insufficient;
}

export interface InferenceOptions {
  /** Skip the resampling methods (bootstrap, shift) — used by fast checks. */
  skipResampling?: boolean;
  /** Skip only the shift test (used when comparing bootstrap settings). */
  skipShift?: boolean;
}

const refuse = (reason: InsufficientReason): Insufficient => ({ status: 'insufficient_for_inference', reason });

/** Detrended Spearman ρ on calendar day numbers; null when undefined. */
export function detrendedSpearman(x: readonly number[], y: readonly number[], t: readonly number[]): number | null {
  const rx = linearResiduals(x, t);
  const ry = linearResiduals(y, t);
  if (!rx || !ry) return null;
  return spearman(rx, ry);
}

/** Fixed-b two-sided critical value at level alpha, by interpolating the |t| quantile table. */
function fixedBCritical(b: number, alpha: number): number | null {
  const probs = FIXED_B_BARTLETT.probs as readonly number[];
  const idx = probs.findIndex((p) => Math.abs(p - (1 - alpha)) < 1e-9);
  if (idx < 0) return null;
  const bs = FIXED_B_BARTLETT.b as readonly number[];
  const row = FIXED_B_BARTLETT.quantiles[idx] as readonly number[];
  if (b < (bs[0] as number) || b > (bs[bs.length - 1] as number)) return null;
  let k = 0;
  while (k < bs.length - 2 && b > (bs[k + 1] as number)) k++;
  const w = (b - (bs[k] as number)) / ((bs[k + 1] as number) - (bs[k] as number));
  return (row[k] as number) * (1 - w) + (row[k + 1] as number) * w;
}

function hacResult(
  h: { beta: number; se: number; t: number },
  bandwidthDays: number,
  p: number,
  c90: number,
  c95: number,
): HacResult {
  return {
    status: 'ok',
    t: h.t,
    se: h.se,
    p,
    bandwidthDays,
    ci90: [h.beta - c90 * h.se, h.beta + c90 * h.se],
    ci95: [h.beta - c95 * h.se, h.beta + c95 * h.se],
  };
}

/**
 * All methods for one association. Deterministic: the bootstrap seed is derived from the data.
 */
export function inferAssociation(
  input: InferenceInput,
  params: Readonly<InferenceParameters> = INFERENCE_PARAMETERS,
  options: InferenceOptions = {},
): InferenceResult {
  const { x, y, t } = input;
  const n = x.length;
  const span = n > 0 ? Math.max(...t) - Math.min(...t) + 1 : 0;
  const base = { version: INFERENCE_VERSION, n, spanDays: span };
  const all = (reason: InsufficientReason): InferenceResult => ({
    ...base,
    estimate: null,
    naive: refuse(reason),
    hacConventional: refuse(reason),
    hacFixedB: refuse(reason),
    bootstrap: refuse(reason),
    shift: refuse(reason),
    ess: refuse(reason),
  });
  if (n < params.minPairsForInference || y.length !== n || t.length !== n) return all('too_few_pairs');
  if (new Set(t).size !== n || ![...x, ...y, ...t].every(isFiniteNumber)) return all('too_few_pairs');

  const rx = linearResiduals(x, t);
  const ry = linearResiduals(y, t);
  const u = rx ? standardizedRanks(rx) : null;
  const v = ry ? standardizedRanks(ry) : null;
  if (!u || !v) return all('no_variation');
  let suv = 0;
  for (let i = 0; i < n; i++) suv += (u[i] as number) * (v[i] as number);
  const estimate = suv / n;

  // Benchmark: independence t approximation (production's p-value).
  const pNaive = correlationPValue(Math.max(-1, Math.min(1, estimate)), n);
  const naive: TestResult | Insufficient = pNaive === null ? refuse('no_variation') : { status: 'ok', p: pNaive };

  // Benchmark: conventional bandwidth, normal critical values.
  const nwL = Math.ceil(params.nwConstant * Math.cbrt(n));
  const nw = calendarHacSlope(u, v, t, nwL);
  const nwP = nw ? normalTwoSidedP(nw.t) : null;
  const hacConventional: HacResult | Insufficient =
    nw && nwP !== null ? hacResult(nw, nwL, nwP, 1.6449, 1.96) : refuse('degenerate_variance');

  // Primary: fixed-b bandwidth and critical values.
  const fbL = params.fixedB * span;
  const fb = calendarHacSlope(u, v, t, fbL);
  const fbP = fb ? fixedBTwoSidedP(Math.abs(fb.t), params.fixedB) : null;
  const c90 = fixedBCritical(params.fixedB, 0.1);
  const c95 = fixedBCritical(params.fixedB, 0.05);
  const hacFixedB: HacResult | Insufficient =
    fb && fbP !== null && c90 !== null && c95 !== null ? hacResult(fb, fbL, fbP, c90, c95) : refuse('degenerate_variance');

  // Benchmark: effective sample size on the residual ranks.
  const nEff = effectiveSampleSize(u, v, t);
  const pEss = nEff === null ? null : correlationPValue(Math.max(-1, Math.min(1, estimate)), nEff);
  const ess: InferenceResult['ess'] =
    nEff === null || pEss === null ? refuse('degenerate_variance') : { status: 'ok', p: pEss, nEff };

  let bootstrap: InferenceResult['bootstrap'] = refuse('skipped');
  let shift: InferenceResult['shift'] = refuse('skipped');
  if (!options.skipResampling) {
    // Primary: calendar moving-block bootstrap, percentile intervals.
    const blockDays = Math.max(1, Math.ceil(params.blockConstant * Math.pow(span, 0.25)));
    const blocks = Math.ceil(span / blockDays);
    bootstrap = refuse('too_few_blocks');
    if (blocks >= params.minBlocks) {
      const seed = hashStringToSeed(
        `${INFERENCE_VERSION}|${t.map((d, i) => `${d}:${(x[i] as number).toFixed(6)}:${(y[i] as number).toFixed(6)}`).join(',')}`,
      );
      const boot = calendarBlockBootstrap(t, blockDays, params.bootstrapReplicates, seed, (rows, newT) =>
        rows.length < 5 ? null : detrendedSpearman(rows.map((r) => x[r] as number), rows.map((r) => y[r] as number), newT),
      );
      if (boot) {
        const ci90 = percentileInterval(boot.values, 0.9);
        const ci95 = percentileInterval(boot.values, 0.95);
        bootstrap =
          boot.failures > params.maxBootstrapFailureShare * params.bootstrapReplicates || !ci90 || !ci95
            ? refuse('unstable_resamples')
            : { status: 'ok', ci90, ci95, blockDays, blocks, replicates: params.bootstrapReplicates, failures: boot.failures };
      }
    }

  }
  if (!options.skipResampling && !options.skipShift) {
    // Benchmark: calendar shift test on the pair days.
    const ex = new Map<number, number>();
    const ou = new Map<number, number>();
    t.forEach((d, i) => {
      ex.set(d, x[i] as number);
      ou.set(d, y[i] as number);
    });
    const st = calendarShiftTest(ex, ou, params.shiftMinDays, (sx, sy, stt) =>
      sx.length < params.minShiftPairs ? null : detrendedSpearman(sx, sy, stt),
    );
    shift = st && st.shifts >= params.minShifts ? { status: 'ok', p: st.p, shifts: st.shifts } : refuse('too_few_shifts');
  }

  return { ...base, estimate, naive, hacConventional, hacFixedB, bootstrap, shift, ess };
}
