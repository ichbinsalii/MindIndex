/**
 * Linear regression with stationary AR(1) errors on an integer calendar with gaps.
 * PROTOTYPE (docs/STATISTICAL_ENGINE_SPEC.md §3.6, Phase 2.1). Nothing in production calls it.
 *
 * Model: y_i = X_i·β + e_i, with Corr(e_i, e_j) = φ^|t_i − t_j| for integer days t (a discrete-time
 * AR(1) observed on a subset of days). Given φ, the exact GLS transform for sorted days is
 *   z_1 = w_1,   z_i = (w_i − φ^Δ w_{i−1}) / √(1 − φ^{2Δ}),   Δ = t_i − t_{i−1},
 * applied to y and to every column of X (Prais–Winsten with gaps). φ is estimated by maximizing,
 * over a fixed grid (step 0.01 by default), the profile Gaussian likelihood
 *   ℓ(φ) = −(n/2)·log(RSS(φ)/n) − ½·Σ_{i≥2} log(1 − φ^{2Δ_i}).
 * No clock and no Math.random(): simulation takes an explicit generator.
 */
import { isFiniteNumber } from './descriptive';
import type { Rng } from './rng';

export interface Ar1Fit {
  /** Estimated AR coefficient at a lag of one day. */
  phi: number;
  /** GLS coefficients, one per column of X. */
  beta: number[];
  /** Model-based standard errors: √(s² · (X̃ᵀX̃)⁻¹_kk), s² = RSS / (n − k). */
  se: number[];
  /** ML innovation-scale estimate RSS / n (marginal variance σ² of e). */
  sigma2: number;
  logLik: number;
  /** True when φ̂ is at the edge of the search interval. */
  atBound: boolean;
}

export interface Ar1Options {
  phiMin?: number;
  phiMax?: number;
  /** φ is estimated on the grid phiMin, phiMin + gridStep, …, phiMax. */
  gridStep?: number;
}

const DEFAULTS = { phiMin: -0.8, phiMax: 0.97, gridStep: 0.01 } as const;

/** Cholesky factor of a k×k symmetric matrix; null if not positive definite. */
function cholesky(A: number[][]): number[][] | null {
  const k = A.length;
  const L: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  for (let i = 0; i < k; i++) {
    for (let j = 0; j <= i; j++) {
      let s = (A[i] as number[])[j] as number;
      for (let m = 0; m < j; m++) s -= ((L[i] as number[])[m] as number) * ((L[j] as number[])[m] as number);
      if (i === j) {
        if (!(s > 1e-10)) return null;
        (L[i] as number[])[i] = Math.sqrt(s);
      } else {
        (L[i] as number[])[j] = s / ((L[j] as number[])[j] as number);
      }
    }
  }
  return L;
}

function choleskySolve(L: number[][], rhs: readonly number[]): number[] {
  const k = rhs.length;
  const y = new Array<number>(k).fill(0);
  for (let i = 0; i < k; i++) {
    let s = rhs[i] as number;
    for (let m = 0; m < i; m++) s -= ((L[i] as number[])[m] as number) * (y[m] as number);
    y[i] = s / ((L[i] as number[])[i] as number);
  }
  const x = new Array<number>(k).fill(0);
  for (let i = k - 1; i >= 0; i--) {
    let s = y[i] as number;
    for (let m = i + 1; m < k; m++) s -= ((L[m] as number[])[i] as number) * (x[m] as number);
    x[i] = s / ((L[i] as number[])[i] as number);
  }
  return x;
}

interface GridPoint {
  phi: number;
  coef: Float64Array;
  scale: Float64Array;
  logDet: number;
  zx: Float64Array[];
  L: number[][];
  inverseDiag: number[];
}

/**
 * Precomputes, for every φ on the grid, the GLS transform of the design and its Cholesky factor,
 * so that fitting many outcome vectors on the same design and days (a parametric bootstrap) costs
 * O(n · k) per grid point. X holds the columns (include a constant column for an intercept). Days
 * must be distinct integers; rows may come in any order. Null for invalid input or a design that
 * is singular at every φ.
 */
export function createCalendarAr1Fitter(
  X: readonly (readonly number[])[],
  t: readonly number[],
  options: Ar1Options = {},
): ((y: readonly number[]) => Ar1Fit | null) | null {
  const { phiMin, phiMax, gridStep } = { ...DEFAULTS, ...options };
  const n = t.length;
  const k = X.length;
  if (n < k + 3 || k < 1 || X.some((c) => c.length !== n) || !(phiMin < phiMax) || !(gridStep > 0)) return null;
  if (!t.every(isFiniteNumber) || !X.every((c) => c.every(isFiniteNumber))) return null;
  const order = t.map((_, i) => i).sort((a, b) => (t[a] as number) - (t[b] as number));
  const gaps = new Int32Array(n);
  for (let i = 1; i < n; i++) {
    const g = (t[order[i] as number] as number) - (t[order[i - 1] as number] as number);
    if (!Number.isInteger(g) || g < 1) return null;
    gaps[i] = g;
  }
  const cols = X.map((c) => Float64Array.from(order, (i) => c[i] as number));
  const phis: number[] = [];
  const steps = Math.round((phiMax - phiMin) / gridStep);
  for (let s = 0; s <= steps; s++) phis.push(Math.min(phiMax, phiMin + s * gridStep));
  if (phis[phis.length - 1] !== phiMax) phis.push(phiMax);

  const grid: GridPoint[] = [];
  for (const phi of phis) {
    const coef = new Float64Array(n);
    const scale = new Float64Array(n);
    scale[0] = 1;
    let logDet = 0;
    let ok = true;
    for (let i = 1; i < n; i++) {
      const a = Math.pow(phi, gaps[i] as number);
      const v = 1 - a * a;
      if (!(v > 1e-12)) {
        ok = false;
        break;
      }
      coef[i] = a;
      scale[i] = 1 / Math.sqrt(v);
      logDet += Math.log(v);
    }
    if (!ok) continue;
    const zx = cols.map((c) => {
      const z = new Float64Array(n);
      z[0] = c[0] as number;
      for (let i = 1; i < n; i++) z[i] = ((c[i] as number) - (coef[i] as number) * (c[i - 1] as number)) * (scale[i] as number);
      return z;
    });
    const A: number[][] = Array.from({ length: k }, (_, a) =>
      Array.from({ length: k }, (_, c) => {
        let s = 0;
        const za = zx[a] as Float64Array;
        const zc = zx[c] as Float64Array;
        for (let i = 0; i < n; i++) s += (za[i] as number) * (zc[i] as number);
        return s;
      }),
    );
    const L = cholesky(A);
    if (!L) continue;
    const inverseDiag = Array.from({ length: k }, (_, j) => {
      const e = new Array<number>(k).fill(0);
      e[j] = 1;
      return choleskySolve(L, e)[j] as number;
    });
    grid.push({ phi, coef, scale, logDet, zx, L, inverseDiag });
  }
  if (grid.length === 0) return null;

  return (yIn: readonly number[]) => {
    if (yIn.length !== n || !yIn.every(isFiniteNumber)) return null;
    const y = Float64Array.from(order, (i) => yIn[i] as number);
    const zy = new Float64Array(n);
    let best: { g: GridPoint; beta: number[]; rss: number; logLik: number } | null = null;
    for (const g of grid) {
      zy[0] = y[0] as number;
      let yy = (zy[0] as number) ** 2;
      for (let i = 1; i < n; i++) {
        const z = ((y[i] as number) - (g.coef[i] as number) * (y[i - 1] as number)) * (g.scale[i] as number);
        zy[i] = z;
        yy += z * z;
      }
      const b = g.zx.map((zc) => {
        let s = 0;
        for (let i = 0; i < n; i++) s += (zc[i] as number) * (zy[i] as number);
        return s;
      });
      const beta = choleskySolve(g.L, b);
      let rss = yy;
      for (let a = 0; a < k; a++) rss -= (beta[a] as number) * (b[a] as number);
      if (!(rss > 1e-12 * Math.max(1, yy))) continue;
      const logLik = -(n / 2) * Math.log(rss / n) - 0.5 * g.logDet;
      if (!best || logLik > best.logLik) best = { g, beta, rss, logLik };
    }
    if (!best) return null;
    const s2 = best.rss / (n - k);
    return {
      phi: best.g.phi,
      beta: best.beta,
      se: best.g.inverseDiag.map((v) => Math.sqrt(Math.max(0, s2 * v))),
      sigma2: best.rss / n,
      logLik: best.logLik,
      atBound: best.g.phi === phis[0] || best.g.phi === phis[phis.length - 1],
    };
  };
}

/** One fit of y = Xβ + e with calendar AR(1) errors (profile ML on the φ grid). */
export function fitCalendarAr1Regression(
  y: readonly number[],
  X: readonly (readonly number[])[],
  t: readonly number[],
  options: Ar1Options = {},
): Ar1Fit | null {
  if (y.length !== t.length) return null;
  return createCalendarAr1Fitter(X, t, options)?.(y) ?? null;
}

/** Standard normal draws from a uniform generator (Box–Muller, both values used). */
export function normalGenerator(rng: Rng): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    while (u === 0) u = rng();
    const r = Math.sqrt(-2 * Math.log(u));
    const a = 2 * Math.PI * rng();
    spare = r * Math.sin(a);
    return r * Math.cos(a);
  };
}

/**
 * Stationary Gaussian AR(1) with marginal SD `sigma` on the given integer days (any order;
 * values are returned in input order). Gaps are elapsed time: Corr = φ^Δ.
 */
export function simulateCalendarAr1(t: readonly number[], phi: number, sigma: number, normal: () => number): number[] {
  const order = t.map((_, i) => i).sort((a, b) => (t[a] as number) - (t[b] as number));
  const out = new Array<number>(t.length);
  let prev = 0;
  order.forEach((idx, k) => {
    if (k === 0) prev = sigma * normal();
    else {
      const a = Math.pow(phi, (t[idx] as number) - (t[order[k - 1] as number] as number));
      prev = a * prev + sigma * Math.sqrt(Math.max(0, 1 - a * a)) * normal();
    }
    out[idx] = prev;
  });
  return out;
}
