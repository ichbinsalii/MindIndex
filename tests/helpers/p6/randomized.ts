/**
 * Phase 6 randomized personal experiment, feasibility code (docs/phase6/A4_DESIGN_SPEC_v0.1.md). Research only: no
 * human-participant experiment is authorised, and nothing in production imports this file.
 *
 * Rows: every day t with an outcome; A_{t−1} is always known. Trend columns (1, log(1 + d), d / 100).
 * Statistics (both are the coefficient of A_{t−1}):
 *   'ols'  ordinary least squares;
 *   'gls'  generalized least squares with a working state + noise correlation (ψ̂, q̂) fitted by REML to the outcome
 *          WITHOUT the assignment. Under the sharp null the outcomes do not depend on A, so (ψ̂, q̂) and the weights are
 *          fixed across redraws and the randomization test is exact whether or not the working model is right.
 * Reference: the whole assignment sequence is redrawn from the design that generated it (daily Bernoulli or paired
 * blocks), B times; p = (1 + #{|S*| ≥ |S|}) / (1 + B).
 * Missing outcomes: complete cases. The test is exact only if missingness is unaffected by the assignment.
 * Sign: every statistic is the coefficient of A_{t−1}, that is assigned minus not assigned (A4_DESIGN_SPEC_v0.3.md §2). The
 * first stage has the same sign, so a reduction is negative there.
 * Session 6: the primary estimate, test and interval are in randomizedPrimary.ts. The GLS statistic here is secondary.
 */
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { mulberry32 } from '@/core/statistics';
import { olsFit } from './estimators';
import { remlShapePath } from './fast';
import type { P6Assignment, P6Dataset } from './generatorV3';

const { abs, log, pow, sqrt, floor } = Math;

/** One assignment sequence of T days, by the same mechanism as the generator. */
export function drawAssignment(design: Pick<P6Assignment, 'p' | 'blockDays'>, T: number, rand: () => number, out: Uint8Array): void {
  const b = design.blockDays ?? 1;
  if (b === 1) {
    for (let d = 0; d < T; d++) out[d] = rand() < design.p ? 1 : 0;
    return;
  }
  let first = 0;
  for (let d = 0; d < T; d++) {
    const pos = d % (2 * b);
    if (pos === 0) first = rand() < 0.5 ? 1 : 0;
    out[d] = pos < b ? first : 1 - first;
  }
}

/** Ω⁻¹ − Ω⁻¹Z(Z'Ω⁻¹Z)⁻¹Z'Ω⁻¹ for Ω = q·R(ψ) + (1 − q)·I, dense, row-major. */
export function projection(t: readonly number[], Z: readonly (readonly number[])[], psi: number, q: number): Float64Array {
  const n = t.length;
  const k = Z.length;
  // Gauss–Jordan on the symmetric Ω with right-hand sides I and Z would cost more; Cholesky then two solves.
  const L = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = i === j ? 1 : q * pow(psi, abs((t[i] as number) - (t[j] as number)));
      for (let p = 0; p < j; p++) s -= (L[i * n + p] as number) * (L[j * n + p] as number);
      L[i * n + j] = i === j ? sqrt(s) : s / (L[j * n + j] as number);
    }
  }
  // Li = L⁻¹ (lower), then Ω⁻¹ = Li'Li.
  const Li = new Float64Array(n * n);
  for (let c = 0; c < n; c++) {
    Li[c * n + c] = 1 / (L[c * n + c] as number);
    for (let i = c + 1; i < n; i++) {
      let s = 0;
      for (let p = c; p < i; p++) s -= (L[i * n + p] as number) * (Li[p * n + c] as number);
      Li[i * n + c] = s / (L[i * n + i] as number);
    }
  }
  // Whitened Z, orthonormalised (modified Gram–Schmidt): Q (n × k). M = Li'(I − QQ')Li.
  const Q: Float64Array[] = Z.map((c) => {
    const w = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let p = 0; p <= i; p++) s += (Li[i * n + p] as number) * (c[p] as number);
      w[i] = s;
    }
    return w;
  });
  for (let a = 0; a < k; a++) {
    const va = Q[a] as Float64Array;
    for (let pass = 0; pass < 2; pass++)
      for (let b = 0; b < a; b++) {
        const vb = Q[b] as Float64Array;
        let dot = 0;
        for (let i = 0; i < n; i++) dot += (va[i] as number) * (vb[i] as number);
        for (let i = 0; i < n; i++) va[i] = (va[i] as number) - dot * (vb[i] as number);
      }
    let nn = 0;
    for (let i = 0; i < n; i++) nn += (va[i] as number) ** 2;
    for (let i = 0; i < n; i++) va[i] = (va[i] as number) / sqrt(nn);
  }
  const G: Float64Array[] = Q.map((v) => {
    const g = new Float64Array(n);
    for (let c = 0; c < n; c++) {
      let s = 0;
      for (let i = c; i < n; i++) s += (Li[i * n + c] as number) * (v[i] as number);
      g[c] = s;
    }
    return g;
  });
  const M = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = i; j < n; j++) {
      let s = 0;
      for (let p = j; p < n; p++) s += (Li[p * n + i] as number) * (Li[p * n + j] as number);
      for (let a = 0; a < k; a++) s -= ((G[a] as Float64Array)[i] as number) * ((G[a] as Float64Array)[j] as number);
      M[i * n + j] = s;
      M[j * n + i] = s;
    }
  return M;
}

export interface RandomizedResult {
  n: number;
  est: number;
  p: number;
}

/** Coefficient of a binary column in GLS with projection M, and its randomization p-value over the given redraws. */
export function randomizationTest(M: Float64Array, y: readonly number[], a: Uint8Array, redraws: readonly Uint8Array[]): RandomizedResult {
  const n = y.length;
  const u = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) s += (M[i * n + j] as number) * (y[j] as number);
    u[i] = s;
  }
  const idx = new Int32Array(n);
  const stat = (x: Uint8Array): number => {
    let c = 0;
    let num = 0;
    for (let i = 0; i < n; i++)
      if (x[i]) {
        idx[c++] = i;
        num += u[i] as number;
      }
    let den = 0;
    for (let p = 0; p < c; p++) {
      const row = (idx[p] as number) * n;
      den += M[row + (idx[p] as number)] as number;
      for (let r = p + 1; r < c; r++) den += 2 * (M[row + (idx[r] as number)] as number);
    }
    return den > 1e-9 ? num / den : 0;
  };
  const est = stat(a);
  let exceed = 0;
  for (const x of redraws) if (abs(stat(x)) >= abs(est) - 1e-12) exceed++;
  return { n, est, p: (1 + exceed) / (1 + redraws.length) };
}

export interface A4Analysis {
  horizon: number;
  n: number;
  /** Per domain: [OLS est, OLS p, GLS est, GLS p]. */
  domains: [number, number, number, number][];
  /** First stage on recorded exposure (minutes): coefficient of A and its F statistic (OLS, homoskedastic). */
  firstStage: { minutes: number; F: number; n: number };
  /** Achieved mean true exposure difference is reported by the caller from the latent series. */
}

/** Rows, working covariance (fitted without the assignment) and redraws of one randomized dataset; shared by both analyses. */
export function prepareRandomized(ds: P6Dataset, design: P6Assignment, horizons: readonly number[], seed: number, B: number) {
  const A = ds.assignment as number[];
  const days = ds.days;
  const keep: number[] = [];
  for (let d = 1; d < days.length; d++) if (typeof days[d]!.domainZ[DOMAIN_IDS[0]!] === 'number') keep.push(d);
  const Z = [keep.map(() => 1), keep.map((d) => log(1 + d)), keep.map((d) => d / 100)];
  const ys = DOMAIN_IDS.map((k) => keep.map((d) => days[d]!.domainZ[k] as number));
  const prefixes = horizons.map((H) => keep.filter((d) => d < H).length);
  const shapes = remlShapePath({ t: keep, Z, ys, prefixes });
  const rand = mulberry32(seed);
  const T = days.length;
  const full = new Uint8Array(T);
  const lagged = new Uint8Array(keep.length);
  keep.forEach((d, i) => (lagged[i] = A[d - 1] as number));
  const redraws: Uint8Array[] = [];
  for (let b = 0; b < B; b++) {
    drawAssignment(design, T, rand, full);
    const x = new Uint8Array(keep.length);
    for (let i = 0; i < keep.length; i++) x[i] = full[(keep[i] as number) - 1] as number;
    redraws.push(x);
  }
  return { keep, Z, ys, prefixes, shapes, lagged, redraws };
}

/** Every horizon and domain of one randomized dataset. `seed` drives the redraws. */
export function analyseRandomized(ds: P6Dataset, design: P6Assignment, horizons: readonly number[], seed: number, B: number): A4Analysis[] {
  const A = ds.assignment as number[];
  const days = ds.days;
  const T = days.length;
  const { keep, Z, ys, prefixes, shapes, lagged, redraws } = prepareRandomized(ds, design, horizons, seed, B);
  return horizons.map((H, h) => {
    const n = prefixes[h] as number;
    const tn = keep.slice(0, n);
    const Zn = Z.map((c) => c.slice(0, n));
    const a = lagged.subarray(0, n);
    const reds = redraws.map((x) => x.subarray(0, n));
    const M0 = projection(tn, Zn, 0, 0);
    const domains = ys.map((y, d) => {
      const yn = y.slice(0, n);
      const o = randomizationTest(M0, yn, a, reds);
      const s = shapes[h]![d];
      const g = s ? randomizationTest(projection(tn, Zn, s.psi, s.q), yn, a, reds) : { est: NaN, p: NaN };
      return [o.est, o.p, g.est, g.p] as [number, number, number, number];
    });
    // First stage: recorded exposure of day d on A_d, days with a log.
    const fx: number[] = [];
    const fz: number[][] = [[], [], [], []];
    for (let d = 0; d < Math.min(H, T); d++) {
      const v = days[d]!.lifestyle.shortVideoMin;
      if (typeof v !== 'number') continue;
      fx.push(v);
      [1, log(1 + d), d / 100, A[d] as number].forEach((q, j) => (fz[j] as number[]).push(q));
    }
    const f = olsFit(fz, fx, 3);
    let F = NaN;
    if (f) {
      const rss = f.residuals.reduce((s, v) => s + v * v, 0);
      F = ((f.beta[3] as number) ** 2 * f.sxx) / (rss / (fx.length - 4));
    }
    return { horizon: H, n, domains, firstStage: { minutes: f ? (f.beta[3] as number) : NaN, F, n: fx.length } };
  });
}

/** Number of distinct assignment sequences of a paired-block design over T days (attainable p-values). */
export const blockSequences = (T: number, blockDays: number) => 2 ** floor((T + 2 * blockDays - 1) / (2 * blockDays));
