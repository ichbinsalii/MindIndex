/**
 * Randomized personal experiment: one estimator with its own test and interval (docs/phase6/A4_DESIGN_SPEC_v0.3.md).
 * Research only: no human-participant experiment is authorised, and nothing in production imports this file.
 *
 * Model of the statistic. F is a lower-triangular filter with unit diagonal that depends only on the days and on weights
 * (ψ, q). Fy is each outcome minus its prediction from EARLIER outcomes. With P the residual maker of the filtered trend FZ and
 * a the assignment of the day before (0/1):
 *   estimate  τ̂ = a'P(Fy) / a'P(Fa)
 *   test      |a_b'P(Fy)| / a_b'Pa_b over redraws a_b of the design
 *   interval  every τ₀ that the test of "constant effect τ₀" (same statistic on y − τ₀a) does not reject.
 * F = I gives ordinary least squares ('ols'). F from the REML working covariance gives the forward-filtered estimator ('fwd').
 * The filter looks back only. With independent daily assignment, a_{t−1} is independent of everything that enters the prediction
 * of y_t, so carryover from older assignments adds noise and no bias. GLS also filters the regressor over both directions
 * and does not have this property.
 * Exactness: the test of "no effect" is exact under the sharp null, because (ψ, q) is fitted without the assignment. For
 * τ₀ ≠ 0 the weights are not refitted and a constant effect is assumed, so the interval is approximate.
 */
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import type { P6Assignment, P6Dataset } from './generatorV3';
import { prepareRandomized } from './randomized';

const { abs, max, pow, sqrt } = Math;

/** c ↦ Fc for Ω = q·R(ψ) + (1 − q)·I: the one-step-ahead prediction errors when Ω is the true covariance. */
export function forwardFilter(t: readonly number[], psi: number, q: number): (c: ArrayLike<number>) => Float64Array {
  const n = t.length;
  if (q === 0) return (c) => Float64Array.from(c);
  const L = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = i === j ? 1 : q * pow(psi, abs((t[i] as number) - (t[j] as number)));
      for (let p = 0; p < j; p++) s -= (L[i * n + p] as number) * (L[j * n + p] as number);
      L[i * n + j] = i === j ? sqrt(s) : s / (L[j * n + j] as number);
    }
  return (c) => {
    const w = new Float64Array(n);
    const out = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let s = c[i] as number;
      for (let p = 0; p < i; p++) s -= (L[i * n + p] as number) * (w[p] as number);
      out[i] = s;
      w[i] = s / (L[i * n + i] as number);
    }
    return out;
  };
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] as number) * (b[i] as number);
  return s;
};

export interface EffectResult {
  n: number;
  /** Assigned minus not assigned. */
  est: number;
  /** Randomization p-value of the sharp null. */
  p: number;
  /** 95% interval by inverting the test; it excludes 0 exactly when p ≤ 0.05. */
  lo: number;
  hi: number;
  /** HC2 standard error; the outcome errors need not be independent when the assignment is (daily design). */
  se: number;
}

/** Estimate, randomization test and inverted interval at level 0.05. B + 1 must be a multiple of 20. */
export function assignmentEffect(y: readonly number[], a: Uint8Array, Z: readonly (readonly number[])[], filter: (c: ArrayLike<number>) => Float64Array, redraws: readonly Uint8Array[]): EffectResult {
  const n = y.length;
  const k = Z.length;
  const Q = Z.map((c) => filter(c));
  for (let i = 0; i < k; i++) {
    const v = Q[i] as Float64Array;
    for (let pass = 0; pass < 2; pass++)
      for (let j = 0; j < i; j++) {
        const u = Q[j] as Float64Array;
        const c = dot(u, v);
        for (let r = 0; r < n; r++) v[r] = (v[r] as number) - c * (u[r] as number);
      }
    const nn = sqrt(dot(v, v));
    for (let r = 0; r < n; r++) v[r] = (v[r] as number) / nn;
  }
  const residual = (c: Float64Array) => {
    for (const q of Q) {
      const s = dot(q, c);
      for (let r = 0; r < n; r++) c[r] = (c[r] as number) - s * (q[r] as number);
    }
    return c;
  };
  const py = residual(filter(y));
  const pa = residual(filter(a));
  /** [statistic on y, statistic on a, x'Px] for a binary column x. */
  const proj = new Float64Array(k);
  const stat = (x: Uint8Array): [number, number, number] => {
    let sy = 0;
    let sa = 0;
    let m = 0;
    proj.fill(0);
    for (let i = 0; i < n; i++)
      if (x[i]) {
        m++;
        sy += py[i] as number;
        sa += pa[i] as number;
        for (let j = 0; j < k; j++) proj[j] = (proj[j] as number) + (Q[j]![i] as number);
      }
    const den = m - dot(proj, proj);
    return den > 1e-9 ? [sy / den, sa / den, den] : [0, 0, den];
  };
  const [u, w, den] = stat(a);
  if (!(den > 1e-9) || !(w > 1e-9)) return { n, est: NaN, p: NaN, lo: NaN, hi: NaN, se: NaN };
  const est = u / w;
  let exceed = 0;
  const lows: number[] = [];
  const highs: number[] = [];
  for (const x of redraws) {
    const [ub, wb] = stat(x);
    if (abs(ub) >= abs(u) - 1e-12) exceed++;
    // {τ₀ : |ub − τ₀wb| ≥ |u − τ₀w|} contains est; it is an interval when |wb| < w and unbounded otherwise.
    if (abs(wb) < w - 1e-12) {
      const r1 = (u - ub) / (w - wb);
      const r2 = (u + ub) / (w + wb);
      lows.push(Math.min(r1, r2));
      highs.push(max(r1, r2));
    } else {
      lows.push(-Infinity);
      highs.push(Infinity);
    }
  }
  const B = redraws.length;
  let lo = NaN;
  let hi = NaN;
  if (B > 0) {
    if ((B + 1) % 20 !== 0) throw new Error('B + 1 must be a multiple of 20');
    // τ₀ is kept when 1 + #{covering redraws} > 0.05(B + 1).
    const m = (B + 1) / 20;
    lows.sort((p, q) => p - q);
    highs.sort((p, q) => q - p);
    lo = lows[m - 1] as number;
    hi = highs[m - 1] as number;
  }
  const ra = residual(Float64Array.from(a));
  let v = 0;
  for (let i = 0; i < n; i++) {
    let lev = (ra[i] as number) ** 2 / den;
    for (const q of Q) lev += (q[i] as number) ** 2;
    const r = (py[i] as number) - est * (pa[i] as number);
    v += ((ra[i] as number) * r) ** 2 / max(1e-6, 1 - lev);
  }
  return { n, est, p: (1 + exceed) / (1 + B), lo, hi, se: sqrt(v) / (w * den) };
}

export interface PrimaryAnalysis {
  horizon: number;
  n: number;
  /** Mean over the analysed rows of the reduction (minutes) that an assignment of the day before would cause; `reduction` per day. */
  meanReduction: number;
  domains: { ols: EffectResult; fwd: EffectResult; psi: number; q: number }[];
}

/** Both one-sided estimators for every horizon and domain, on the rows and redraws of `analyseRandomized` with the same seed. */
export function analysePrimary(ds: P6Dataset, design: P6Assignment, horizons: readonly number[], seed: number, B: number, reduction: readonly number[]): PrimaryAnalysis[] {
  const { keep, Z, ys, prefixes, shapes, lagged, redraws } = prepareRandomized(ds, design, horizons, seed, B);
  if (ys.length !== DOMAIN_IDS.length) throw new Error('unexpected domains');
  return horizons.map((horizon, h) => {
    const n = prefixes[h] as number;
    const tn = keep.slice(0, n);
    const Zn = Z.map((c) => c.slice(0, n));
    const a = lagged.subarray(0, n);
    const reds = redraws.map((x) => x.subarray(0, n));
    const none = forwardFilter(tn, 0, 0);
    return {
      horizon,
      n,
      meanReduction: tn.reduce((s, d) => s + (reduction[d - 1] as number), 0) / max(1, n),
      domains: ys.map((y, j) => {
        const yn = y.slice(0, n);
        const shape = shapes[h]![j] ?? { psi: 0, q: 0 };
        return { ols: assignmentEffect(yn, a, Zn, none, reds), fwd: assignmentEffect(yn, a, Zn, forwardFilter(tn, shape.psi, shape.q), reds), psi: shape.psi, q: shape.q };
      }),
    };
  });
}
