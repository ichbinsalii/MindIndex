/**
 * GLS with calendar AR(1) errors at a given φ, with optional deletion of one day, for the Phase 3
 * prototype's diagnostics (docs/STATISTICAL_ENGINE_PHASE3.md §6). Nothing in production calls it.
 *
 * The exact transform for sorted integer days (Prais–Winsten with gaps) is
 *   z_1 = w_1,   z_i = (w_i − φ^Δ w_{i−1}) / √(1 − φ^{2Δ}),   Δ = t_i − t_{i−1},
 * applied to y and every column of X. Deleting a day simply widens the gap between its
 * neighbours, so leave-one-day-out refits keep calendar time. φ = 0 gives OLS.
 */
import { isFiniteNumber } from './descriptive';
import { choleskyFactor, choleskySolveFactor, invertSpd } from './regression-diagnostics';

export interface GlsFit {
  beta: number[];
  /** Model-based SE, s² = RSS / (n − k). */
  se: number[];
  rss: number;
  /** Rows used (n minus a deleted day). */
  n: number;
  /** Residuals of the transformed (whitened) regression, in ascending day order. */
  innovations: number[];
  /** Days of `innovations`, ascending. */
  days: number[];
}

/**
 * Fits y = Xβ + e with Corr(e_i, e_j) = φ^{|t_i − t_j|}, φ fixed. X holds columns. `drop` is an
 * input index to leave out. Null for invalid input or a singular transformed design.
 */
export function glsAtPhi(
  X: readonly (readonly number[])[],
  t: readonly number[],
  y: readonly number[],
  phi: number,
  drop: number | null = null,
): GlsFit | null {
  const k = X.length;
  const nAll = t.length;
  if (k < 1 || y.length !== nAll || X.some((c) => c.length !== nAll) || !(Math.abs(phi) < 1)) return null;
  if (!t.every(isFiniteNumber) || !y.every(isFiniteNumber) || !X.every((c) => c.every(isFiniteNumber))) return null;
  const order = t
    .map((_, i) => i)
    .filter((i) => i !== drop)
    .sort((a, b) => (t[a] as number) - (t[b] as number));
  const n = order.length;
  if (n <= k) return null;
  const zy = new Float64Array(n);
  const zx = Array.from({ length: k }, () => new Float64Array(n));
  for (let r = 0; r < n; r++) {
    const i = order[r] as number;
    if (r === 0) {
      zy[0] = y[i] as number;
      for (let j = 0; j < k; j++) (zx[j] as Float64Array)[0] = (X[j] as readonly number[])[i] as number;
      continue;
    }
    const prev = order[r - 1] as number;
    const gap = (t[i] as number) - (t[prev] as number);
    if (!Number.isInteger(gap) || gap < 1) return null;
    const a = Math.pow(phi, gap);
    const scale = 1 / Math.sqrt(1 - a * a);
    zy[r] = ((y[i] as number) - a * (y[prev] as number)) * scale;
    for (let j = 0; j < k; j++) {
      const c = X[j] as readonly number[];
      (zx[j] as Float64Array)[r] = ((c[i] as number) - a * (c[prev] as number)) * scale;
    }
  }
  const A: number[][] = Array.from({ length: k }, (_, a) =>
    Array.from({ length: k }, (_, b) => {
      let s = 0;
      const za = zx[a] as Float64Array;
      const zb = zx[b] as Float64Array;
      for (let r = 0; r < n; r++) s += (za[r] as number) * (zb[r] as number);
      return s;
    }),
  );
  const rhs = zx.map((za) => {
    let s = 0;
    for (let r = 0; r < n; r++) s += (za[r] as number) * (zy[r] as number);
    return s;
  });
  const L = choleskyFactor(A);
  if (!L) return null;
  const beta = choleskySolveFactor(L, rhs);
  const innovations = new Array<number>(n);
  let rss = 0;
  for (let r = 0; r < n; r++) {
    let fit = 0;
    for (let j = 0; j < k; j++) fit += (beta[j] as number) * ((zx[j] as Float64Array)[r] as number);
    const e = (zy[r] as number) - fit;
    innovations[r] = e;
    rss += e * e;
  }
  const inv = invertSpd(A);
  if (!inv) return null;
  const s2 = rss / (n - k);
  const se = inv.map((row, j) => Math.sqrt(Math.max(0, s2 * (row[j] as number))));
  return { beta, se, rss, n, innovations, days: order.map((i) => t[i] as number) };
}

export interface LeaveOneOut {
  /** β̂_(−i) of coefficient `index`, in input order. */
  estimates: number[];
  /** DFBETAS_i = (β̂ − β̂_(−i)) / se_(−i), in input order. */
  dfbetas: number[];
}

/**
 * Leave-one-day-out refits of coefficient `index` at fixed φ. Null if any refit fails (for
 * example, deleting a day makes the design singular).
 */
export function leaveOneDayOut(
  X: readonly (readonly number[])[],
  t: readonly number[],
  y: readonly number[],
  phi: number,
  index: number,
): LeaveOneOut | null {
  const full = glsAtPhi(X, t, y, phi);
  if (!full || index < 0 || index >= X.length) return null;
  const b = full.beta[index] as number;
  const estimates: number[] = [];
  const dfbetas: number[] = [];
  for (let i = 0; i < t.length; i++) {
    const fit = glsAtPhi(X, t, y, phi, i);
    if (!fit) return null;
    const bi = fit.beta[index] as number;
    const se = fit.se[index] as number;
    if (!(se > 0)) return null;
    estimates.push(bi);
    dfbetas.push((b - bi) / se);
  }
  return { estimates, dfbetas };
}
