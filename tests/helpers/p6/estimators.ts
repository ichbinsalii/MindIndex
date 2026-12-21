/**
 * Phase 6 experimental estimators for θ_E3 (docs/phase6/05_SIMULATION_PROTOCOL_v0.1.md §6). Research only:
 * nothing in production imports this file. Pure and deterministic (resampling seeds are passed in).
 *
 * P2  OLS + fixed-b calendar HAC (Bartlett, b = 0.75 of the calendar span, gaps contribute nothing), critical
 *     values from a fixed-date i.i.d. bootstrap of whole rows (Phase 2.1 C1 extended to the multivariable slope).
 * P3  OLS + parametric sandwich: a latent AR(1) state + white noise model fitted by Kalman ML to the OLS residuals,
 *     Var(β̂) = x̃'Σ̂x̃ / (x̃'x̃)², with x̃ the residual of X on the other regressors (exact for the OLS coefficient).
 * P7  State-space regression: y = Zβ + s + n, s calendar AR(1) (ψ), n white; Kalman profile ML over (ψ, q),
 *     q = Var(s) / (Var(s) + Var(n)); GLS β at (ψ̂, q̂); Wald interval and profile-likelihood interval for θ.
 *
 * The Kalman filter handles gaps exactly: between observed days Δ apart the state moves by ψ^Δ with innovation
 * variance q(1 − ψ^{2Δ}) (units of the total variance σ²). Its innovations are linear in the data, so one pass over
 * [y, Z] gives every GLS cross-product at (ψ, q); a restricted fit with θ fixed is then closed form.
 */
import { normCdf, studentTCdf, studentTTwoSidedP } from '@/core/statistics/distributions';
import { choleskyFactor, choleskySolveFactor } from '@/core/statistics/regression-diagnostics';
import { quantile } from '@/core/statistics/descriptive';
import { mulberry32, randInt } from '@/core/statistics';
import type { E3Rows } from './rows';

export const P6_ESTIMATORS_VERSION = 'p6-estimators-0.2';

export type Refusal = 'too_few_rows' | 'singular' | 'leverage' | 'unstable_resamples' | 'no_variation';

export interface Interval {
  lo: number;
  hi: number;
}

export interface EstimateOk {
  status: 'ok';
  estimate: number;
  se: number;
  /** Two-sided p-value for H0: θ = 0. */
  p: number;
  ci95: Interval;
  ci90: Interval;
  n: number;
  /** Method-specific diagnostics. */
  info: Record<string, number | boolean>;
}
export interface EstimateRefused {
  status: 'refused';
  reason: Refusal;
  n: number;
}
export type Estimate = EstimateOk | EstimateRefused;

export const P6_DEFAULTS = {
  minRows: 30,
  maxPartialLeverage: 0.5,
  fixedB: 0.75,
  replicates: 499,
  maxFailureShare: 0.05,
  psiMin: -0.8,
  psiMax: 0.97,
  psiStep: 0.01,
  qGrid: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0] as readonly number[],
  qMin: 0.02,
  flatLogLik: 2,
} as const;

// ---------------------------------------------------------------------------------------------- linear algebra

function gram(Z: readonly (readonly number[])[], w: readonly number[]): { A: number[][]; b: number[] } {
  const k = Z.length;
  const n = w.length;
  const A = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  const b = new Array<number>(k).fill(0);
  for (let i = 0; i < k; i++) {
    const ci = Z[i] as readonly number[];
    for (let j = i; j < k; j++) {
      const cj = Z[j] as readonly number[];
      let s = 0;
      for (let r = 0; r < n; r++) s += (ci[r] as number) * (cj[r] as number);
      (A[i] as number[])[j] = s;
      (A[j] as number[])[i] = s;
    }
    let s = 0;
    for (let r = 0; r < n; r++) s += (ci[r] as number) * (w[r] as number);
    b[i] = s;
  }
  return { A, b };
}

/** Scaled Cholesky (Jacobi preconditioning) so that very different column scales do not fail the tolerance. */
function spdSolver(A: readonly (readonly number[])[]): ((b: readonly number[]) => number[]) | null {
  const d = A.map((row, i) => Math.sqrt(Math.max(row[i] as number, 1e-300)));
  const S = A.map((row, i) => row.map((v, j) => v / ((d[i] as number) * (d[j] as number))));
  const L = choleskyFactor(S, 1e-11);
  if (!L) return null;
  return (b) => {
    const x = choleskySolveFactor(
      L,
      b.map((v, i) => v / (d[i] as number)),
    );
    return x.map((v, i) => v / (d[i] as number));
  };
}

export interface OlsFit {
  beta: number[];
  residuals: number[];
  /** x̃: residual of column xIndex on the other columns. */
  xTilde: number[];
  sxx: number;
  maxPartialLeverage: number;
}

export function olsFit(Z: readonly (readonly number[])[], y: readonly number[], xIndex: number): OlsFit | null {
  const k = Z.length;
  const n = y.length;
  if (n <= k) return null;
  const { A, b } = gram(Z, y);
  const solve = spdSolver(A);
  if (!solve) return null;
  const beta = solve(b);
  const c = solve(Array.from({ length: k }, (_, j) => (j === xIndex ? 1 : 0)));
  const cx = c[xIndex] as number;
  if (!(cx > 0)) return null;
  const residuals = new Array<number>(n);
  const xTilde = new Array<number>(n);
  for (let r = 0; r < n; r++) {
    let f = 0;
    let g = 0;
    for (let j = 0; j < k; j++) {
      const z = (Z[j] as readonly number[])[r] as number;
      f += (beta[j] as number) * z;
      g += (c[j] as number) * z;
    }
    residuals[r] = (y[r] as number) - f;
    xTilde[r] = g / cx;
  }
  const sxx = 1 / cx;
  let maxLev = 0;
  for (const v of xTilde) maxLev = Math.max(maxLev, (v * v) / sxx);
  return { beta, residuals, xTilde, sxx, maxPartialLeverage: maxLev };
}

export function studentTQuantile(p: number, df: number): number {
  // Bisection on the CDF (p in (0.5, 1)).
  let lo = 0;
  let hi = 50;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if ((studentTCdf(mid, df) as number) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const Z975 = 1.959963984540054;
const Z95 = 1.6448536269514722;
const normalTwoSided = (z: number) => Math.min(1, 2 * (normCdf(-Math.abs(z)) as number));

function screen(rows: E3Rows, min: number): { ols: OlsFit } | EstimateRefused {
  const n = rows.y.length;
  if (n < min) return { status: 'refused', reason: 'too_few_rows', n };
  const ols = olsFit(rows.Z, rows.y, rows.xIndex);
  if (!ols) return { status: 'refused', reason: 'singular', n };
  if (ols.maxPartialLeverage > P6_DEFAULTS.maxPartialLeverage) return { status: 'refused', reason: 'leverage', n };
  return { ols };
}

// ---------------------------------------------------------------------------------------------- P2

/** Fixed-b HAC t statistic of the X coefficient (OLS), through calendarHacSlope on (x̃, ỹ). */
function p2Statistic(
  rows: {
    t: readonly number[];
    Z: readonly (readonly number[])[];
    y: readonly number[];
  },
  xIndex: number,
  bandwidth: number,
) {
  const ols = olsFit(rows.Z, rows.y, xIndex);
  if (!ols) return null;
  const se = sortedHacSe(ols.xTilde, ols.residuals, rows.t, bandwidth, ols.sxx);
  return se === null ? null : { beta: ols.beta[xIndex] as number, se, ols };
}

/**
 * The calendar Bartlett HAC SE of calendarHacSlope(x̃, ỹ, t, L) for days already sorted ascending, without its input
 * validation and sort (the bootstrap calls it 499 times per analysis): s_i = x̃_i ê_i,
 * V = Σ_i Σ_j k(|t_i − t_j| / L) s_i s_j, se = √V / Σx̃². Equal to calendarHacSlope up to rounding (unit test).
 */
export function sortedHacSe(xTilde: readonly number[], resid: readonly number[], t: readonly number[], bandwidth: number, sxx: number): number | null {
  const n = xTilde.length;
  const sc = new Float64Array(n);
  for (let i = 0; i < n; i++) sc[i] = (xTilde[i] as number) * (resid[i] as number);
  let V = 0;
  for (let i = 0; i < n; i++) {
    const si = sc[i] as number;
    const ti = t[i] as number;
    V += si * si;
    for (let j = i + 1; j < n; j++) {
      const w = 1 - ((t[j] as number) - ti) / bandwidth;
      if (w <= 0) break;
      V += 2 * w * si * (sc[j] as number);
    }
  }
  return V > 1e-15 ? Math.sqrt(V) / sxx : null;
}

export function p2FixedB(rows: E3Rows, seed: number, options: { replicates?: number; b?: number } = {}): Estimate {
  const s = screen(rows, P6_DEFAULTS.minRows);
  if (!('ols' in s)) return s;
  const n = rows.y.length;
  const B = options.replicates ?? P6_DEFAULTS.replicates;
  const span = (rows.t[n - 1] as number) - (rows.t[0] as number) + 1;
  const bandwidth = (options.b ?? P6_DEFAULTS.fixedB) * span;
  const obs = p2Statistic(rows, rows.xIndex, bandwidth);
  if (!obs) return { status: 'refused', reason: 'no_variation', n };
  // Columns tied to the day position (trend basis) stay; the others are resampled jointly with y.
  const dayCols = new Set(rows.names.map((nm, j) => (nm === 'intercept' || nm === 'log1p_day' || nm === 'day_100' ? j : -1)).filter((j) => j >= 0));
  const rng = mulberry32(seed);
  const tStars: number[] = [];
  let failures = 0;
  const Zs = rows.Z.map((c, j) => (dayCols.has(j) ? c : new Array<number>(n)));
  const ys = new Array<number>(n);
  for (let r = 0; r < B; r++) {
    for (let i = 0; i < n; i++) {
      const src = randInt(rng, 0, n - 1);
      ys[i] = rows.y[src] as number;
      for (let j = 0; j < Zs.length; j++) if (!dayCols.has(j)) (Zs[j] as number[])[i] = (rows.Z[j] as number[])[src] as number;
    }
    const st = p2Statistic({ t: rows.t, Z: Zs, y: ys }, rows.xIndex, bandwidth);
    if (!st || st.ols.maxPartialLeverage > P6_DEFAULTS.maxPartialLeverage) failures++;
    else tStars.push((st.beta - obs.beta) / st.se);
  }
  if (failures > P6_DEFAULTS.maxFailureShare * B || tStars.length === 0) return { status: 'refused', reason: 'unstable_resamples', n };
  const abs = tStars.map(Math.abs);
  const c95 = quantile(abs, 0.95) as number;
  const c90 = quantile(abs, 0.9) as number;
  const tObs = Math.abs(obs.beta / obs.se);
  let exceed = 0;
  for (const v of abs) if (v >= tObs - 1e-12) exceed++;
  return {
    status: 'ok',
    estimate: obs.beta,
    se: obs.se,
    p: (1 + exceed) / (1 + abs.length),
    ci95: { lo: obs.beta - c95 * obs.se, hi: obs.beta + c95 * obs.se },
    ci90: { lo: obs.beta - c90 * obs.se, hi: obs.beta + c90 * obs.se },
    n,
    info: { critical95: c95, critical90: c90, failures, span },
  };
}

// ---------------------------------------------------------------------------------------------- Kalman

/**
 * One Kalman pass for m series stored series-major in `data` (series s at data[s·n + i]) on sorted days t,
 * with Ω = q·R(ψ) + (1 − q)·I (unit total variance). Fills `cross` (m × m, row-major, full) with Σ v vᵀ / F
 * = Wᵀ Ω⁻¹ W and returns Σ log F = log |Ω|.
 */
export function kalmanCross(gaps: Int32Array, data: Float64Array, m: number, psi: number, q: number, cross: Float64Array): number {
  const n = gaps.length;
  cross.fill(0);
  const a = new Float64Array(m);
  const v = new Float64Array(m);
  let P = 0;
  let logDet = 0;
  const noise = 1 - q;
  for (let i = 0; i < n; i++) {
    let phiD = 0;
    let Ppred: number;
    if (i === 0) Ppred = q;
    else {
      const g = gaps[i] as number;
      phiD = g === 1 ? psi : Math.pow(psi, g);
      Ppred = phiD * phiD * P + q * (1 - phiD * phiD);
    }
    const F = Ppred + noise;
    const K = Ppred / F;
    logDet += Math.log(F);
    const invF = 1 / F;
    for (let s = 0; s < m; s++) {
      const pred = phiD * (a[s] as number);
      const vs = (data[s * n + i] as number) - pred;
      v[s] = vs;
      a[s] = pred + K * vs;
    }
    for (let s = 0; s < m; s++) {
      const vs = (v[s] as number) * invF;
      for (let r = s; r < m; r++) cross[s * m + r] = (cross[s * m + r] as number) + vs * (v[r] as number);
    }
    P = Ppred * noise * invF;
  }
  for (let s = 0; s < m; s++) for (let r = 0; r < s; r++) cross[s * m + r] = cross[r * m + s] as number;
  return logDet;
}

export function gapsOf(t: readonly number[]): Int32Array {
  const g = new Int32Array(t.length);
  for (let i = 1; i < t.length; i++) g[i] = (t[i] as number) - (t[i - 1] as number);
  return g;
}

/** Packs [y, Z columns…] series-major. */
function pack(y: readonly number[], Z: readonly (readonly number[])[]): Float64Array {
  const n = y.length;
  const out = new Float64Array(n * (Z.length + 1));
  out.set(y, 0);
  Z.forEach((c, j) => out.set(c, (j + 1) * n));
  return out;
}

export interface GlsAt {
  logLik: number;
  beta: number[];
  rss: number;
  /** (Z'Ω⁻¹Z)⁻¹ diagonal entry of θ, in units of σ². */
  vxx: number;
  logDetInfo: number;
}

/**
 * Profile log-likelihood at (ψ, q) from a cross matrix of [y, Z]. `fixed` holds θ0 for column xIndex (restricted fit).
 * likelihood 'ml' or 'reml'.
 */
export function glsFromCross(
  cross: Float64Array,
  m: number,
  n: number,
  logDet: number,
  xIndex: number,
  fixed: number | null,
  likelihood: 'ml' | 'reml',
): GlsAt | null {
  const k = m - 1;
  const at = (i: number, j: number) => cross[i * m + j] as number;
  // Free columns.
  const free: number[] = [];
  for (let j = 0; j < k; j++) if (fixed === null || j !== xIndex) free.push(j);
  const kf = free.length;
  const A = free.map((i) => free.map((j) => at(i + 1, j + 1)));
  const solve = spdSolver(A);
  if (!solve) return null;
  // Response: y − θ0·x.
  const yy = fixed === null ? at(0, 0) : at(0, 0) - 2 * fixed * at(0, xIndex + 1) + fixed * fixed * at(xIndex + 1, xIndex + 1);
  const b = free.map((j) => (fixed === null ? at(j + 1, 0) : at(j + 1, 0) - fixed * at(j + 1, xIndex + 1)));
  const g = solve(b);
  let rss = yy;
  for (let i = 0; i < kf; i++) rss -= (b[i] as number) * (g[i] as number);
  if (!(rss > 0)) return null;
  const beta = new Array<number>(k).fill(0);
  free.forEach((j, i) => (beta[j] = g[i] as number));
  if (fixed !== null) beta[xIndex] = fixed;
  let vxx = NaN;
  if (fixed === null) {
    const e = solve(free.map((j) => (j === xIndex ? 1 : 0)));
    vxx = e[free.indexOf(xIndex)] as number;
  }
  // log|A| from the Jacobi-scaled Cholesky would need the factor; compute directly (k small).
  const L = choleskyFactor(A, 0);
  let logDetInfo = 0;
  if (L) for (let i = 0; i < kf; i++) logDetInfo += 2 * Math.log((L[i] as number[])[i] as number);
  const df = likelihood === 'ml' ? n : n - kf;
  const logLik = -0.5 * df * Math.log(rss / df) - 0.5 * logDet - (likelihood === 'reml' ? 0.5 * logDetInfo : 0);
  return { logLik, beta, rss, vxx, logDetInfo };
}

export interface ProfileGrid {
  psi: number[];
  q: number[];
  /** cross matrices per grid point, index psiIdx * q.length + qIdx. */
  cross: Float64Array[];
  logDet: number[];
}

export type GridChoice = 'fine' | 'coarse';

/** 'fine' = protocol v0 (step 0.01, 178 values); 'coarse' = step 0.05 plus the upper bound (37 values). */
function psiGrid(choice: GridChoice): number[] {
  const step = choice === 'fine' ? P6_DEFAULTS.psiStep : 0.05;
  const out: number[] = [];
  const steps = Math.floor((P6_DEFAULTS.psiMax - P6_DEFAULTS.psiMin) / step + 1e-9);
  for (let i = 0; i <= steps; i++) out.push(Math.round((P6_DEFAULTS.psiMin + i * step) * 1000) / 1000);
  if ((out[out.length - 1] as number) < P6_DEFAULTS.psiMax - 1e-9) out.push(P6_DEFAULTS.psiMax);
  return out;
}

interface Optimum {
  psi: number;
  q: number;
  fit: GlsAt;
}

/** Coordinate pattern search from a start point; bounds ψ ∈ [psiMin, psiMax], q ∈ [qMin, 1]. */
function patternSearch(evalAt: (psi: number, q: number) => GlsAt | null, start: Optimum, psiStep0 = 0.01): { best: Optimum; evals: number } {
  let best = start;
  let sp = psiStep0;
  let sq = 0.05;
  let evals = 0;
  const clampPsi = (v: number) => Math.min(P6_DEFAULTS.psiMax, Math.max(P6_DEFAULTS.psiMin, v));
  const clampQ = (v: number) => Math.min(1, Math.max(P6_DEFAULTS.qMin, v));
  while (sp >= 0.0005 || sq >= 0.0025) {
    let moved = false;
    for (const [dp, dq] of [
      [sp, 0],
      [-sp, 0],
      [0, sq],
      [0, -sq],
    ] as const) {
      const psi = clampPsi(best.psi + dp);
      const q = clampQ(best.q + dq);
      if (psi === best.psi && q === best.q) continue;
      const fit = evalAt(psi, q);
      evals++;
      if (fit && fit.logLik > best.fit.logLik + 1e-10) {
        best = { psi, q, fit };
        moved = true;
      }
    }
    if (!moved) {
      sp /= 2;
      sq /= 2;
    }
    if (evals > 400) break;
  }
  return { best, evals };
}

export interface StateSpaceFit {
  psi: number;
  q: number;
  fit: GlsAt;
  n: number;
  k: number;
  /** max over ψ of the profile log-likelihood for each grid q. */
  logLikByQ: number[];
  evals: number;
  likelihood: 'ml' | 'reml';
  /** ψ step of the grid used (0.01 fine, 0.05 coarse). */
  gridStep: number;
  evaluate: (psi: number, q: number, fixed: number | null, likelihood?: 'ml' | 'reml') => GlsAt | null;
  grid: { psi: number; q: number; cross: Float64Array; logDet: number }[];
}

/** Profile ML (or REML) of y = Zβ + state + noise over (ψ, q): protocol grid, then pattern search. */
export function fitStateSpace(
  t: readonly number[],
  y: readonly number[],
  Z: readonly (readonly number[])[],
  xIndex: number,
  likelihood: 'ml' | 'reml' = 'ml',
  gridChoice: GridChoice = 'fine',
): StateSpaceFit | null {
  const n = y.length;
  const m = Z.length + 1;
  const gaps = gapsOf(t);
  const data = pack(y, Z);
  const crossOf = (psi: number, q: number) => {
    const cross = new Float64Array(m * m);
    const logDet = kalmanCross(gaps, data, m, psi, q, cross);
    return { cross, logDet };
  };
  const evaluate = (psi: number, q: number, fixed: number | null, lik: 'ml' | 'reml' = likelihood) => {
    const { cross, logDet } = crossOf(psi, q);
    return glsFromCross(cross, m, n, logDet, xIndex, fixed, lik);
  };
  const psis = psiGrid(gridChoice);
  const qs = P6_DEFAULTS.qGrid;
  const grid: StateSpaceFit['grid'] = [];
  let best: Optimum | null = null;
  const logLikByQ = qs.map(() => -Infinity);
  for (const psi of psis) {
    for (let qi = 0; qi < qs.length; qi++) {
      const q = qs[qi] as number;
      const { cross, logDet } = crossOf(psi, q);
      grid.push({ psi, q, cross, logDet });
      const fit = glsFromCross(cross, m, n, logDet, xIndex, null, likelihood);
      if (!fit) continue;
      logLikByQ[qi] = Math.max(logLikByQ[qi] as number, fit.logLik);
      if (!best || fit.logLik > best.fit.logLik) best = { psi, q, fit };
    }
  }
  if (!best) return null;
  const refined = patternSearch((psi, q) => evaluate(psi, q, null), best, gridChoice === 'fine' ? 0.01 : 0.025);
  return {
    ...refined.best,
    n,
    k: Z.length,
    logLikByQ,
    evals: grid.length + refined.evals,
    likelihood,
    gridStep: gridChoice === 'fine' ? P6_DEFAULTS.psiStep : 0.05,
    evaluate,
    grid,
  };
}

// ---------------------------------------------------------------------------------------------- P3

export function p3Sandwich(rows: E3Rows, gridChoice: GridChoice = 'fine'): Estimate {
  const s = screen(rows, P6_DEFAULTS.minRows);
  if (!('ols' in s)) return s;
  const { ols } = s;
  const n = rows.y.length;
  const k = rows.Z.length;
  // Error model on the OLS residuals (no regressors).
  const ss = fitStateSpace(rows.t, ols.residuals, [], -1, 'ml', gridChoice);
  if (!ss) return { status: 'refused', reason: 'singular', n };
  const sigma2 = ss.fit.rss / n;
  // x̃'Σx̃ with Σ = σ²[q R(ψ) + (1 − q) I], O(n) recursion over sorted days.
  const x = ols.xTilde;
  let S = 0;
  let quad = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const g = (rows.t[i] as number) - (rows.t[i - 1] as number);
      S = Math.pow(ss.psi, g) * (S + (x[i - 1] as number));
    }
    quad += (x[i] as number) * (x[i] as number) + 2 * (x[i] as number) * S;
  }
  const v = (sigma2 * (ss.q * quad + (1 - ss.q) * ols.sxx)) / (ols.sxx * ols.sxx);
  const se = Math.sqrt(v);
  const est = ols.beta[rows.xIndex] as number;
  const df = n - k;
  const c95 = studentTQuantile(0.975, df);
  const c90 = studentTQuantile(0.95, df);
  const range = Math.max(...ss.logLikByQ) - Math.min(...ss.logLikByQ.filter(Number.isFinite));
  return {
    status: 'ok',
    estimate: est,
    se,
    p: studentTTwoSidedP(est / se, df) as number,
    ci95: { lo: est - c95 * se, hi: est + c95 * se },
    ci90: { lo: est - c90 * se, hi: est + c90 * se },
    n,
    info: {
      psi: ss.psi,
      q: ss.q,
      boundaryQ: ss.q >= 0.999,
      boundaryPsi: ss.psi <= P6_DEFAULTS.psiMin + 1e-9 || ss.psi >= P6_DEFAULTS.psiMax - 1e-9,
      flatQ: range < P6_DEFAULTS.flatLogLik,
      pNormal: normalTwoSided(est / se),
    },
  };
}

/**
 * P3R (session 4; review S3 items 6 and 8): P7's likelihood adapted to the θ_E3 target. The point estimate is OLS, which
 * is consistent for the OLS projection θ_E3 under any error model. Its variance is x̃'Σ̂x̃ / (x̃'x̃)², with Σ̂ from the
 * state + noise regression fitted jointly by REML, the residual-df scale σ̂² = RSS_GLS / (n − k), and a t(n − k)
 * reference. The same REML fit also gives P7's GLS point estimate with its df-scaled SE (info.glsEstimate,
 * info.glsSeDf): a diagnostic, because the GLS coefficient is not θ_E3 when the exposure is reported with error.
 */
export function p3Reml(rows: E3Rows, gridChoice: GridChoice = 'fine'): Estimate {
  const s = screen(rows, P6_DEFAULTS.minRows);
  if (!('ols' in s)) return s;
  const { ols } = s;
  const n = rows.y.length;
  const k = rows.Z.length;
  const ss = fitStateSpace(rows.t, rows.y, rows.Z, rows.xIndex, 'reml', gridChoice);
  if (!ss) return { status: 'refused', reason: 'singular', n };
  const df = n - k;
  const sigma2 = ss.fit.rss / df;
  const x = ols.xTilde;
  let S = 0;
  let quad = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const g = (rows.t[i] as number) - (rows.t[i - 1] as number);
      S = Math.pow(ss.psi, g) * (S + (x[i - 1] as number));
    }
    quad += (x[i] as number) * (x[i] as number) + 2 * (x[i] as number) * S;
  }
  const se = Math.sqrt((sigma2 * (ss.q * quad + (1 - ss.q) * ols.sxx)) / (ols.sxx * ols.sxx));
  const est = ols.beta[rows.xIndex] as number;
  const c95 = studentTQuantile(0.975, df);
  const c90 = studentTQuantile(0.95, df);
  const range = Math.max(...ss.logLikByQ) - Math.min(...ss.logLikByQ.filter(Number.isFinite));
  return {
    status: 'ok',
    estimate: est,
    se,
    p: studentTTwoSidedP(est / se, df) as number,
    ci95: { lo: est - c95 * se, hi: est + c95 * se },
    ci90: { lo: est - c90 * se, hi: est + c90 * se },
    n,
    info: {
      psi: ss.psi,
      q: ss.q,
      sigma2,
      boundaryQ: ss.q >= 0.999,
      boundaryPsi: ss.psi <= P6_DEFAULTS.psiMin + 1e-9 || ss.psi >= P6_DEFAULTS.psiMax - 1e-9,
      flatQ: range < P6_DEFAULTS.flatLogLik,
      glsEstimate: ss.fit.beta[rows.xIndex] as number,
      glsSeDf: Math.sqrt(sigma2 * ss.fit.vxx),
      evals: ss.evals,
    },
  };
}

/** Exact x̃'Σx̃ by the dense matrix (test oracle for the recursion). */
export function denseQuadratic(t: readonly number[], x: readonly number[], psi: number, q: number): number {
  let s = 0;
  for (let i = 0; i < x.length; i++)
    for (let j = 0; j < x.length; j++) {
      const r = i === j ? 1 : q * Math.pow(psi, Math.abs((t[i] as number) - (t[j] as number)));
      s += (x[i] as number) * r * (x[j] as number);
    }
  return s;
}

// ---------------------------------------------------------------------------------------------- P7

export interface P7Options {
  likelihood?: 'ml' | 'reml';
  /** Compute the profile-likelihood interval (costs extra Kalman passes). */
  profile?: boolean;
  grid?: GridChoice;
}

const CHI2_1_95 = 3.841458820694124;
const CHI2_1_90 = 2.705543454095404;

export function p7StateSpace(rows: E3Rows, options: P7Options = {}): Estimate {
  const s = screen(rows, P6_DEFAULTS.minRows);
  if (!('ols' in s)) return s;
  const n = rows.y.length;
  const k = rows.Z.length;
  const likelihood = options.likelihood ?? 'ml';
  const ss = fitStateSpace(rows.t, rows.y, rows.Z, rows.xIndex, likelihood, options.grid ?? 'fine');
  if (!ss) return { status: 'refused', reason: 'singular', n };
  const est = ss.fit.beta[rows.xIndex] as number;
  const sigma2Ml = ss.fit.rss / n;
  const se = Math.sqrt(sigma2Ml * ss.fit.vxx);
  const seDf = Math.sqrt((ss.fit.rss / (n - k)) * ss.fit.vxx);
  const range = Math.max(...ss.logLikByQ) - Math.min(...ss.logLikByQ.filter(Number.isFinite));
  const info: Record<string, number | boolean> = {
    psi: ss.psi,
    q: ss.q,
    boundaryQ: ss.q >= 0.999,
    boundaryPsi: ss.psi <= P6_DEFAULTS.psiMin + 1e-9 || ss.psi >= P6_DEFAULTS.psiMax - 1e-9,
    flatQ: range < P6_DEFAULTS.flatLogLik,
    seDf,
    pT: studentTTwoSidedP(est / seDf, n - k) as number,
    evals: ss.evals,
    logLik: ss.fit.logLik,
  };
  if (options.profile) {
    const prof = profileInterval(ss, rows.xIndex, est, se);
    info.profileLo95 = prof.lo95;
    info.profileHi95 = prof.hi95;
    info.profileLo90 = prof.lo90;
    info.profileHi90 = prof.hi90;
    info.profileLr0 = prof.lr0;
    info.profileEvals = prof.evals;
    info.profileOk = prof.ok;
  }
  return {
    status: 'ok',
    estimate: est,
    se,
    p: normalTwoSided(est / se),
    ci95: { lo: est - Z975 * se, hi: est + Z975 * se },
    ci90: { lo: est - Z95 * se, hi: est + Z95 * se },
    n,
    info,
  };
}

/**
 * Profile-likelihood interval for θ: { θ0 : 2(ℓ̂ − max_{ψ,q,β₋ₓ,σ²} ℓ(θ0)) ≤ χ²₁ }. For each θ0 the stored grid gives the
 * restricted maximum over (ψ, q) in closed form; a pattern search from the grid optimum refines it. Endpoints by
 * bracketing from the Wald interval and bisection. Also returns the LR statistic at θ0 = 0.
 */
export function profileInterval(ss: StateSpaceFit, xIndex: number, est: number, se: number) {
  // Always ML: REML likelihoods with θ fixed have a different free design and are not comparable with the full fit.
  const m = ss.k + 1;
  let evals = 0;
  const maximise = (theta0: number | null): number => {
    let best: Optimum | null = null;
    for (const g of ss.grid) {
      const fit = glsFromCross(g.cross, m, ss.n, g.logDet, xIndex, theta0, 'ml');
      if (fit && (!best || fit.logLik > best.fit.logLik)) best = { psi: g.psi, q: g.q, fit };
    }
    if (!best) return -Infinity;
    const r = patternSearch((psi, q) => ss.evaluate(psi, q, theta0, 'ml'), best, ss.gridStep < 0.02 ? 0.01 : 0.025);
    evals += r.evals;
    return r.best.fit.logLik;
  };
  const restricted = (theta0: number) => maximise(theta0);
  const top = ss.likelihood === 'ml' ? ss.fit.logLik : maximise(null);
  const lr = (theta0: number) => Math.max(0, 2 * (top - restricted(theta0)));
  const endpoint = (dir: 1 | -1, crit: number): number | null => {
    let inner = est;
    let outer = est + dir * Z975 * se * Math.sqrt(crit / CHI2_1_95);
    let tries = 0;
    while (lr(outer) < crit) {
      inner = outer;
      outer = est + 2 * (outer - est);
      if (++tries > 8) return null;
    }
    for (let i = 0; i < 30 && Math.abs(outer - inner) > 1e-4 * se; i++) {
      const mid = (inner + outer) / 2;
      if (lr(mid) < crit) inner = mid;
      else outer = mid;
    }
    return (inner + outer) / 2;
  };
  const lo95 = endpoint(-1, CHI2_1_95);
  const hi95 = endpoint(1, CHI2_1_95);
  const lo90 = endpoint(-1, CHI2_1_90);
  const hi90 = endpoint(1, CHI2_1_90);
  const lr0 = lr(0);
  const ok = lo95 !== null && hi95 !== null && lo90 !== null && hi90 !== null;
  return {
    lo95: lo95 ?? NaN,
    hi95: hi95 ?? NaN,
    lo90: lo90 ?? NaN,
    hi90: hi90 ?? NaN,
    lr0,
    evals,
    ok,
  };
}

// ---------------------------------------------------------------------------------------------- dense oracle

/** Dense Gaussian profile log-likelihood and GLS β (test oracle for the Kalman path). */
export function denseGls(t: readonly number[], y: readonly number[], Z: readonly (readonly number[])[], psi: number, q: number) {
  const n = y.length;
  const k = Z.length;
  const Om = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : q * Math.pow(psi, Math.abs((t[i] as number) - (t[j] as number))))),
  );
  const L = choleskyFactor(Om, 0) as number[][];
  let logDet = 0;
  for (let i = 0; i < n; i++) logDet += 2 * Math.log((L[i] as number[])[i] as number);
  const solveOm = (b: readonly number[]) => choleskySolveFactor(L, b);
  const oy = solveOm(y);
  const oZ = Z.map((c) => solveOm(c));
  const A = Z.map((ci) => Z.map((_, j) => ci.reduce((s, v, r) => s + v * ((oZ[j] as number[])[r] as number), 0)));
  const b = Z.map((c) => c.reduce((s, v, r) => s + v * (oy[r] as number), 0));
  const solveA = spdSolver(A)!;
  const beta = k > 0 ? solveA(b) : [];
  let rss = y.reduce((s, v, r) => s + v * (oy[r] as number), 0);
  for (let i = 0; i < k; i++) rss -= (b[i] as number) * (beta[i] as number);
  return {
    beta,
    rss,
    logDet,
    logLikMl: -0.5 * n * Math.log(rss / n) - 0.5 * logDet,
  };
}
