/**
 * Calendar AR(1) GLS with HC3 studentization and a calendar-aware wild bootstrap.
 * PROTOTYPE (docs/STATISTICAL_ENGINE_PHASE3_1.md §2, candidate W). Nothing in production calls it.
 *
 * Whitening with calendar gaps (exact Prais–Winsten, as in calendar-ar1.ts), for sorted days with
 * Δ_i = t_i − t_{i−1} and a_i = φ^{Δ_i}:
 *   z_1 = w_1,   z_i = (w_i − a_i·w_{i−1}) / √(1 − a_i²);
 * inverse (reconstruction with the actual gaps):
 *   w_1 = z_1,   w_i = a_i·w_{i−1} + √(1 − a_i²)·z_i.
 * φ is the profile-ML estimate on a fixed grid (same objective as calendar-ar1.ts). In the whitened
 * space Z = P_φ X, the HC3 covariance is (Z'Z)⁻¹ [Σ Z_i'Z_i ê_i²/(1 − h_i)²] (Z'Z)⁻¹.
 *
 * Assumptions are stated separately (§2.5): serial dependence is a calendar AR(1), so whitened
 * innovations are serially uncorrelated; their variance may differ by observation (HC3 and the
 * wild multipliers preserve it). Independent multipliers do NOT reproduce dependence that the
 * whitening leaves behind.
 *
 * Pure: no clock, no Math.random(); bootstrap draws come from an explicit generator.
 */
import { isFiniteNumber } from './descriptive';
import { choleskyFactor, choleskySolveFactor } from './regression-diagnostics';
import type { Rng } from './rng';

export interface WildFitterOptions {
  phiMin?: number;
  phiMax?: number;
  gridStep?: number;
}

const DEFAULTS = { phiMin: -0.8, phiMax: 0.97, gridStep: 0.01 } as const;

/** Leverage at or above this makes HC3 undefined (division by (1 − h)²). */
export const HC3_MAX_LEVERAGE = 1 - 1e-8;

/** a_i = φ^{Δ_i} and √(1 − a_i²) for strictly increasing integer days; null otherwise. */
export function whiteningCoefficients(t: readonly number[], phi: number): { a: Float64Array; root: Float64Array } | null {
  const n = t.length;
  if (n === 0 || !(Math.abs(phi) < 1)) return null;
  const a = new Float64Array(n);
  const root = new Float64Array(n);
  root[0] = 1;
  for (let i = 1; i < n; i++) {
    const g = (t[i] as number) - (t[i - 1] as number);
    if (!Number.isInteger(g) || g < 1) return null;
    const ai = Math.pow(phi, g);
    const v = 1 - ai * ai;
    if (!(v > 1e-12)) return null;
    a[i] = ai;
    root[i] = Math.sqrt(v);
  }
  return { a, root };
}

/** z = P_φ w (sorted days). */
export function whiten(w: readonly number[], a: Float64Array, root: Float64Array): number[] {
  const z = new Array<number>(w.length);
  z[0] = w[0] as number;
  for (let i = 1; i < w.length; i++) z[i] = ((w[i] as number) - (a[i] as number) * (w[i - 1] as number)) / (root[i] as number);
  return z;
}

/** w = P_φ⁻¹ z (sorted days), reconstruction with the actual gaps. */
export function unwhiten(z: readonly number[], a: Float64Array, root: Float64Array): number[] {
  const w = new Array<number>(z.length);
  w[0] = z[0] as number;
  for (let i = 1; i < z.length; i++) w[i] = (a[i] as number) * (w[i - 1] as number) + (root[i] as number) * (z[i] as number);
  return w;
}

/**
 * Partial leverage of column x after OLS residualization on the nuisance columns (no outcome, no φ):
 * λ_i = r_i² / Σ r_j². Null when the nuisance design is singular or x is in its span.
 */
export function partialLeverage(x: readonly number[], nuisance: readonly (readonly number[])[]): number[] | null {
  const n = x.length;
  const k = nuisance.length;
  let r: number[];
  if (k === 0) r = [...x];
  else {
    const A = nuisance.map((ci) => nuisance.map((cj) => ci.reduce((s, v, i) => s + v * (cj[i] as number), 0)));
    const L = choleskyFactor(A, 1e-12);
    if (!L) return null;
    const b = nuisance.map((c) => c.reduce((s, v, i) => s + v * (x[i] as number), 0));
    const g = choleskySolveFactor(L, b);
    r = x.map((v, i) => v - nuisance.reduce((s, c, j) => s + (g[j] as number) * (c[i] as number), 0));
  }
  const ss = r.reduce((s, v) => s + v * v, 0);
  const scale = x.reduce((s, v) => s + v * v, 0);
  if (!(ss > 1e-12 * Math.max(1, scale)) || n === 0) return null;
  return r.map((v) => (v * v) / ss);
}

/** Full HC3 covariance for a whitened design Z (columns) and residuals e. Null if singular or h ≥ HC3_MAX_LEVERAGE. */
export function hc3Covariance(Z: readonly (readonly number[])[], e: readonly number[]): { cov: number[][]; leverage: number[] } | null {
  const k = Z.length;
  const n = e.length;
  const A = Z.map((ci) => Z.map((cj) => ci.reduce((s, v, i) => s + v * (cj[i] as number), 0)));
  const L = choleskyFactor(A, 1e-12);
  if (!L) return null;
  const inv = Array.from({ length: k }, (_, j) => choleskySolveFactor(L, Array.from({ length: k }, (_, m) => (m === j ? 1 : 0))));
  const leverage = new Array<number>(n);
  const meat: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  for (let i = 0; i < n; i++) {
    const zi = Z.map((c) => c[i] as number);
    const q = inv.map((row) => row.reduce((s, v, m) => s + v * (zi[m] as number), 0));
    const h = zi.reduce((s, v, m) => s + v * (q[m] as number), 0);
    if (!(h < HC3_MAX_LEVERAGE)) return null;
    leverage[i] = h;
    const w = (e[i] as number) ** 2 / (1 - h) ** 2;
    for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) (meat[a] as number[])[b] = ((meat[a] as number[])[b] as number) + w * (zi[a] as number) * (zi[b] as number);
  }
  const left = inv.map((row) => Array.from({ length: k }, (_, b) => row.reduce((s, v, m) => s + v * ((meat[m] as number[])[b] as number), 0)));
  const cov = left.map((row) => Array.from({ length: k }, (_, b) => row.reduce((s, v, m) => s + v * ((inv[m] as number[])[b] as number), 0)));
  return { cov, leverage };
}

export interface WildFit {
  phi: number;
  /** Index of φ on the grid. */
  grid: number;
  beta: number[];
  /** Whitened residuals at φ̂ (sorted days). */
  residuals: number[];
  /** Fitted values X·β̂ in the original (unwhitened) space. */
  fitted: number[];
  /** HC3 variance of the focus coefficient; null when HC3 is undefined (h ≥ HC3_MAX_LEVERAGE). */
  hc3Var: number | null;
  /** Model-based variance s²·(Z'Z)⁻¹ of the focus coefficient, s² = RSS/(n − k). */
  modelVar: number;
  maxLeverage: number;
  logLik: number;
  atBound: boolean;
}

interface GridPoint {
  phi: number;
  a: Float64Array;
  root: Float64Array;
  logDet: number;
  zx: Float64Array[];
  L: number[][];
  /** Row `focus` of (Z'Z)⁻¹Z' (n values), for β_focus and its HC3 variance. */
  cFocus: Float64Array;
  invFocus: number;
  leverage: Float64Array;
  maxLeverage: number;
}

export interface CalendarWildFitter {
  n: number;
  k: number;
  /** Sorted days. */
  t: readonly number[];
  /** Fit y (aligned with the sorted days). */
  fit(y: readonly number[]): WildFit | null;
  /** Leverages of the whitened design at grid point g. */
  leverageAt(g: number): Float64Array;
  coefficientsAt(g: number): { a: Float64Array; root: Float64Array };
  phiAt(g: number): number;
}

/**
 * Precomputes, for every φ on the grid, the whitened design, its Cholesky factor, the leverages and
 * the focus row of (Z'Z)⁻¹Z', so that each refit costs O(n·k) per grid point. Days must be strictly
 * increasing integers (callers sort). `focus` is the column whose coefficient is tested (or −1 for
 * none: then hc3Var and modelVar refer to column 0). Null for invalid input or a design singular at
 * every φ.
 */
export function createCalendarWildFitter(
  X: readonly (readonly number[])[],
  t: readonly number[],
  focus: number,
  options: WildFitterOptions = {},
): CalendarWildFitter | null {
  const { phiMin, phiMax, gridStep } = { ...DEFAULTS, ...options };
  const n = t.length;
  const k = X.length;
  if (n < k + 3 || k < 1 || X.some((c) => c.length !== n) || !(phiMin <= phiMax) || !(gridStep > 0)) return null;
  if (!t.every(isFiniteNumber) || !X.every((c) => c.every(isFiniteNumber))) return null;
  for (let i = 1; i < n; i++) if (!((t[i] as number) > (t[i - 1] as number)) || !Number.isInteger((t[i] as number) - (t[i - 1] as number))) return null;
  const f = focus >= 0 && focus < k ? focus : 0;
  const phis: number[] = [];
  const steps = Math.round((phiMax - phiMin) / gridStep);
  for (let s = 0; s <= steps; s++) phis.push(Math.min(phiMax, phiMin + s * gridStep));
  if (phis[phis.length - 1] !== phiMax) phis.push(phiMax);

  const grid: GridPoint[] = [];
  for (const phi of phis) {
    const wc = whiteningCoefficients(t, phi);
    if (!wc) continue;
    let logDet = 0;
    for (let i = 1; i < n; i++) logDet += 2 * Math.log(wc.root[i] as number);
    const zx = X.map((c) => Float64Array.from(whiten(c, wc.a, wc.root)));
    const A = zx.map((ci) => zx.map((cj) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += (ci[i] as number) * (cj[i] as number);
      return s;
    }));
    const L = choleskyFactor(A, 1e-10);
    if (!L) continue;
    const inv = Array.from({ length: k }, (_, j) => choleskySolveFactor(L, Array.from({ length: k }, (_, m) => (m === j ? 1 : 0))));
    const cFocus = new Float64Array(n);
    const leverage = new Float64Array(n);
    let maxLeverage = 0;
    for (let i = 0; i < n; i++) {
      let c = 0;
      let h = 0;
      for (let a = 0; a < k; a++) {
        let q = 0;
        for (let b = 0; b < k; b++) q += ((inv[a] as number[])[b] as number) * ((zx[b] as Float64Array)[i] as number);
        if (a === f) c = q;
        h += ((zx[a] as Float64Array)[i] as number) * q;
      }
      cFocus[i] = c;
      leverage[i] = h;
      if (h > maxLeverage) maxLeverage = h;
    }
    grid.push({ phi, a: wc.a, root: wc.root, logDet, zx, L, cFocus, invFocus: (inv[f] as number[])[f] as number, leverage, maxLeverage });
  }
  if (grid.length === 0) return null;
  const tt = [...t];
  const zy = new Float64Array(n);

  const fit = (y: readonly number[]): WildFit | null => {
    if (y.length !== n || !y.every(isFiniteNumber)) return null;
    let best: { gi: number; beta: number[]; rss: number; logLik: number } | null = null;
    for (let gi = 0; gi < grid.length; gi++) {
      const g = grid[gi] as GridPoint;
      zy[0] = y[0] as number;
      let yy = (zy[0] as number) ** 2;
      for (let i = 1; i < n; i++) {
        const z = ((y[i] as number) - (g.a[i] as number) * (y[i - 1] as number)) / (g.root[i] as number);
        zy[i] = z;
        yy += z * z;
      }
      const b = g.zx.map((zc) => {
        let s = 0;
        for (let i = 0; i < n; i++) s += (zc[i] as number) * (zy[i] as number);
        return s;
      });
      const beta = choleskySolveFactor(g.L, b);
      let rss = yy;
      for (let a = 0; a < k; a++) rss -= (beta[a] as number) * (b[a] as number);
      if (!(rss > 1e-12 * Math.max(1, yy))) continue;
      const logLik = -(n / 2) * Math.log(rss / n) - 0.5 * g.logDet;
      if (!best || logLik > best.logLik) best = { gi, beta, rss, logLik };
    }
    if (!best) return null;
    const g = grid[best.gi] as GridPoint;
    const wy = whiten(y, g.a, g.root);
    const residuals = wy.map((v, i) => v - g.zx.reduce((s, zc, a) => s + (best!.beta[a] as number) * (zc[i] as number), 0));
    let hcv = 0;
    for (let i = 0; i < n; i++) {
      const c = g.cFocus[i] as number;
      hcv += (c * c * (residuals[i] as number) ** 2) / (1 - (g.leverage[i] as number)) ** 2;
    }
    const fitted = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let a = 0; a < k; a++) s += (best.beta[a] as number) * ((X[a] as readonly number[])[i] as number);
      fitted[i] = s;
    }
    return {
      phi: g.phi,
      grid: best.gi,
      beta: best.beta,
      residuals,
      fitted,
      hc3Var: g.maxLeverage < HC3_MAX_LEVERAGE && Number.isFinite(hcv) ? hcv : null,
      modelVar: (best.rss / (n - k)) * g.invFocus,
      maxLeverage: g.maxLeverage,
      logLik: best.logLik,
      atBound: g.phi === phis[0] || g.phi === phis[phis.length - 1],
    };
  };

  return {
    n,
    k,
    t: tt,
    fit,
    leverageAt: (g) => (grid[g] as GridPoint).leverage,
    coefficientsAt: (g) => ({ a: (grid[g] as GridPoint).a, root: (grid[g] as GridPoint).root }),
    phiAt: (g) => (grid[g] as GridPoint).phi,
  };
}

/** Rademacher multipliers (±1 with probability ½) from a uniform generator. */
export function rademacher(rng: Rng): () => number {
  return () => (rng() < 0.5 ? -1 : 1);
}

/**
 * One wild-bootstrap outcome vector: fitted + P_φ⁻¹(v ⊙ e / √(1 − h)), with the residuals, leverages
 * and gaps of the fit that generates it (§2.3 restricted, §2.4 unrestricted).
 */
export function wildBootstrapSample(
  fitted: readonly number[],
  residuals: readonly number[],
  leverage: Float64Array,
  coefficients: { a: Float64Array; root: Float64Array },
  draw: () => number,
): number[] {
  const z = residuals.map((e, i) => (draw() * e) / Math.sqrt(Math.max(1e-12, 1 - (leverage[i] as number))));
  const w = unwhiten(z, coefficients.a, coefficients.root);
  return fitted.map((f, i) => f + (w[i] as number));
}

export interface WildTestResult {
  /** Observed HC3 t of the focus coefficient. */
  t: number;
  beta: number;
  hc3Se: number;
  phi: number;
  phiNull: number;
  /** Restricted bootstrap p = (1 + #|t*| ≥ |t|)/(1 + B_ok). */
  p: number;
  restricted: { replicates: number; failures: number };
  /** Unrestricted bootstrap-t critical values of |t*_u|; null if that bootstrap failed. */
  interval: { replicates: number; failures: number; critical90: number; critical95: number } | null;
}

function quantileSorted(sorted: readonly number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return (sorted[lo] as number) + ((sorted[hi] as number) - (sorted[lo] as number)) * (pos - lo);
}

/**
 * Candidate W for one outcome: restricted wild bootstrap test of β_focus = 0 and unrestricted wild
 * bootstrap-t critical values, φ re-estimated in every replicate. `fullFitter` must have the focus
 * column; `nullFitter` is the same design without it, on the same days. Returns a string reason
 * when the observed fit cannot be studentized or the test bootstrap fails.
 */
export function calendarWildTest(
  fullFitter: CalendarWildFitter,
  nullFitter: CalendarWildFitter,
  focus: number,
  y: readonly number[],
  options: { replicates: number; maxFailureShare: number; rngTest: Rng; rngInterval: Rng },
):
  | { ok: true; result: WildTestResult }
  | { ok: false; reason: 'fit_failed' | 'hc3_undefined_leverage' | 'bootstrap_failure'; full?: WildFit; nul?: WildFit } {
  const full = fullFitter.fit(y);
  const nul = nullFitter.fit(y);
  if (!full || !nul) return { ok: false, reason: 'fit_failed' };
  if (full.hc3Var === null || !(full.hc3Var > 0)) return { ok: false, reason: 'hc3_undefined_leverage', full, nul };
  const beta = full.beta[focus] as number;
  const se = Math.sqrt(full.hc3Var);
  const tObs = beta / se;
  const B = options.replicates;

  // Restricted (H0) wild bootstrap.
  const drawT = rademacher(options.rngTest);
  const levNull = nullFitter.leverageAt(nul.grid);
  const coefNull = nullFitter.coefficientsAt(nul.grid);
  let exceed = 0;
  let okT = 0;
  let failT = 0;
  for (let b = 0; b < B; b++) {
    const ys = wildBootstrapSample(nul.fitted, nul.residuals, levNull, coefNull, drawT);
    const f = fullFitter.fit(ys);
    if (!f || f.hc3Var === null || !(f.hc3Var > 0) || !Number.isFinite(f.beta[focus] as number)) {
      failT++;
      continue;
    }
    okT++;
    if (Math.abs((f.beta[focus] as number) / Math.sqrt(f.hc3Var)) >= Math.abs(tObs) - 1e-12) exceed++;
  }
  if (failT > options.maxFailureShare * B || okT === 0) return { ok: false, reason: 'bootstrap_failure', full, nul };
  const p = (1 + exceed) / (1 + okT);

  // Unrestricted wild bootstrap-t for the interval (separate construction, §2.4).
  const drawI = rademacher(options.rngInterval);
  const levFull = fullFitter.leverageAt(full.grid);
  const coefFull = fullFitter.coefficientsAt(full.grid);
  const absTu: number[] = [];
  let failI = 0;
  for (let b = 0; b < B; b++) {
    const ys = wildBootstrapSample(full.fitted, full.residuals, levFull, coefFull, drawI);
    const f = fullFitter.fit(ys);
    if (!f || f.hc3Var === null || !(f.hc3Var > 0) || !Number.isFinite(f.beta[focus] as number)) {
      failI++;
      continue;
    }
    absTu.push(Math.abs(((f.beta[focus] as number) - beta) / Math.sqrt(f.hc3Var)));
  }
  absTu.sort((a, b) => a - b);
  const interval =
    failI > options.maxFailureShare * B || absTu.length === 0
      ? null
      : { replicates: B, failures: failI, critical90: quantileSorted(absTu, 0.9), critical95: quantileSorted(absTu, 0.95) };
  return {
    ok: true,
    result: { t: tObs, beta, hc3Se: se, phi: full.phi, phiNull: nul.phi, p, restricted: { replicates: B, failures: failT }, interval },
  };
}
