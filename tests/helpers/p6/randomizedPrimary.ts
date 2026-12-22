/**
 * Randomized personal experiment: one estimator with its own test and interval (docs/phase6/A4_DESIGN_SPEC_v0.4.md).
 * Research only: no human-participant experiment is authorised, and nothing in production imports this file.
 *
 * Model of the statistic. F is a lower-triangular filter with unit diagonal that depends only on the days and on weights
 * (ψ, q). Fy is each outcome minus its prediction from EARLIER outcomes. With P the residual maker of the filtered trend FZ and
 * a the assignment of the day before (0/1):
 *   estimate  τ̂ = a'P(Fy) / a'P(Fa)
 *   test      |a_b'P(Fy)| / a_b'Pa_b over redraws a_b of the design
 *   interval  every τ₀ that the test of "constant effect τ₀" (same statistic on y − τ₀a) does not reject.
 * F = I gives ordinary least squares ('ols'). F from the REML working covariance gives the forward-filtered estimator ('fwd').
 * Neither estimator is exactly unbiased for the lag-1 effect when older assignments matter: the trend is projected out over the
 * whole period and the denominator is random (A4_DESIGN_SPEC_v0.4.md §4, fwd_bias_s7.out). An earlier version of this comment
 * said that carryover "adds noise and no bias"; that was wrong (review S6, D3).
 * Exactness: the test of "no effect" is exact under the sharp null only (docs/phase6/STATISTICAL_CORRECTIONS_S8.md §1), because (ψ, q) is fitted without the assignment. For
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

export type Interval = readonly [number, number];

/**
 * All τ₀ with |ub − τ₀·wb| ≥ |u − τ₀·w|, w > 0: the constant effects that one redraw does not count against. The inequality is
 * ((w − wb)τ₀ − (u − ub)) · ((u + ub) − (w + wb)τ₀) ≥ 0, so the set is an interval if |wb| < w, two half-lines if |wb| > w, one
 * half-line if |wb| = w, and the whole line if the redraw ties with the data for every τ₀. Differences
 * below 1e-12 of `scale` count as ties (rounding in the projections).
 */
export function redrawAcceptance(u: number, w: number, ub: number, wb: number, scale = 0): Interval[] {
  const tolU = 1e-12 * max(abs(u), abs(ub), scale);
  const clean = (x: number, tol: number) => (abs(x) <= tol ? 0 : x);
  const dm = clean(w - wb, 1e-12 * w);
  const dp = clean(w + wb, 1e-12 * w);
  const nm = clean(u - ub, tolU);
  const np = clean(u + ub, tolU);
  const line: Interval[] = [[-Infinity, Infinity]];
  if (dm === 0) return nm === 0 ? line : nm > 0 ? [[np / dp, Infinity]] : [[-Infinity, np / dp]];
  if (dp === 0) return np === 0 ? line : np > 0 ? [[nm / dm, Infinity]] : [[-Infinity, nm / dm]];
  const lo = Math.min(nm / dm, np / dp);
  const hi = max(nm / dm, np / dp);
  if (dm > 0 && dp > 0) return [[lo, hi]];
  return hi > lo ? [[-Infinity, lo], [hi, Infinity]] : line;
}

/** All points that lie in at least `m` of the closed intervals, as disjoint closed intervals in increasing order. */
export function coveredAtLeast(sets: readonly Interval[], m: number): Interval[] {
  const starts = Float64Array.from(sets, (s) => s[0]).sort();
  const ends = Float64Array.from(sets, (s) => s[1]).sort();
  const points = [...new Set([...starts, ...ends])].filter(Number.isFinite).sort((a, b) => a - b);
  const out: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < starts.length && starts[i] === -Infinity) i++;
  let open: number | null = i >= m ? -Infinity : null;
  for (const v of points) {
    while (i < starts.length && (starts[i] as number) <= v) i++;
    // At v itself every interval that ends at v still counts.
    if (open === null && i - j >= m) open = v;
    while (j < ends.length && (ends[j] as number) <= v) j++;
    if (open !== null && i - j < m) {
      out.push([open, v]);
      open = null;
    }
  }
  if (open !== null) out.push([open, Infinity]);
  // Gaps of rounding size are not gaps.
  return out.reduce<[number, number][]>((acc, [lo, hi]) => {
    const last = acc[acc.length - 1];
    if (last && lo - last[1] <= 1e-10 * max(1, abs(lo))) last[1] = hi;
    else acc.push([lo, hi]);
    return acc;
  }, []);
}

export interface EffectResult {
  n: number;
  /** Assigned minus not assigned. */
  est: number;
  /** Randomization p-value of the sharp null, (1 + exceed) / (1 + B). */
  p: number;
  /** Redraws at least as extreme as the data. The decision about 0 is p ≤ alpha; it is never read from rounded limits. */
  exceed: number;
  /** Every constant effect that the test does not reject at `alpha`. It can be unbounded or, rarely, have a gap. */
  region: readonly Interval[];
  /** Hull of `region`. With a gap it can contain 0 although the test rejects 0 (spec v0.4 §5 says what is reported then). */
  lo: number;
  hi: number;
  /** HC2 standard error; the outcome errors need not be independent when the assignment is (daily design). */
  se: number;
}

/** Estimate, randomization test and the inverted test at level `alpha`; alpha·(B + 1) must be a whole number. */
export function assignmentEffect(y: readonly number[], a: Uint8Array, Z: readonly (readonly number[])[], filter: (c: ArrayLike<number>) => Float64Array, redraws: readonly Uint8Array[], alpha = 0.05): EffectResult {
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
  if (!(den > 1e-9) || !(w > 1e-9)) return { n, est: NaN, p: NaN, exceed: 0, region: [], lo: NaN, hi: NaN, se: NaN };
  const est = u / w;
  let exceed = 0;
  const sets: Interval[] = [];
  const scale = sqrt(dot(py, py) / den);
  for (const x of redraws) {
    const [ub, wb] = stat(x);
    if (abs(ub) >= abs(u) - 1e-12 * max(1, scale)) exceed++;
    sets.push(...redrawAcceptance(u, w, ub, wb, scale));
  }
  const B = redraws.length;
  let region: Interval[] = [];
  if (B > 0) {
    const m = Math.round(alpha * (B + 1));
    if (m < 1 || abs(m - alpha * (B + 1)) > 1e-9) throw new Error('alpha·(B + 1) must be a whole number');
    // τ₀ is kept when 1 + #{redraws that accept it} > m. The two half-lines of one redraw never overlap, so sets count redraws.
    region = coveredAtLeast(sets, m);
  }
  const ra = residual(Float64Array.from(a));
  let v = 0;
  for (let i = 0; i < n; i++) {
    let lev = (ra[i] as number) ** 2 / den;
    for (const q of Q) lev += (q[i] as number) ** 2;
    const r = (py[i] as number) - est * (pa[i] as number);
    v += ((ra[i] as number) * r) ** 2 / max(1e-6, 1 - lev);
  }
  return { n, est, p: (1 + exceed) / (1 + B), exceed, region, lo: region[0]?.[0] ?? NaN, hi: region[region.length - 1]?.[1] ?? NaN, se: sqrt(v) / (w * den) };
}

/**
 * The only direction that may be stated: −1, 1, or 0 for none. The test has to reject 0 at `alpha` (the level of `r`), and the hull
 * of the region must not contain 0. The second condition matters if the region has a gap or is unbounded.
 */
export function statedDirection(r: EffectResult, alpha: number): -1 | 0 | 1 {
  if (!(r.p <= alpha) || !(r.lo > 0 || r.hi < 0)) return 0;
  return r.lo > 0 ? 1 : -1;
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
