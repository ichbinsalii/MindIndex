/**
 * Phase 6 fast path for P3R (session 5). Research only.
 *
 * Same method as `p3Reml` (estimators.ts), computed for every look and every domain of one dataset together:
 * - the rows of an earlier look are a prefix of the rows of a later one, so one Kalman pass gives every look;
 * - the domains of a dataset share the test days, hence t and Z, so one pass carries all outcomes.
 * The (ψ, q) grid, the REML objective, the pattern search and the final fit are those of `fitStateSpace`; the final fit
 * calls `kalmanCross` / `glsFromCross` themselves. Unit tests compare the results with `p3Reml`, and
 * validation-runs/phase6/s5/regression-check4.json records the comparison on all stored Check 4 fits.
 *
 * Reference distributions computed from the same fit (session 5, Check 8):
 *  'bench' t(n − k), as P3R;
 *  'satt'  Satterthwaite-type df for V̂ = σ̂²(ψ, q)·h(ψ, q): ν = 2 / Var(log V̂),
 *          Var(log V̂) = 2/(n − k) + g'H⁻¹g, g and H the gradient of log V̂ and minus the Hessian of the profile REML
 *          log-likelihood in (ψ, q) at the optimum (numerical); refused as 'undefined' at a boundary or when H is not
 *          positive definite;
 *  'integ' integrated: the t(n − k) law with V(ψ, q) averaged over the grid with weights ∝ exp(REML log-likelihood)
 *          (uniform weight on the grid). It needs no optimum, so a flat likelihood or a boundary is not a special case.
 */
import { studentTTwoSidedP } from '@/core/statistics/distributions';
import { gapsOf, glsFromCross, kalmanCross, olsFit, P6_DEFAULTS, studentTQuantile } from './estimators';

export const P6_FAST_VERSION = 'p6-fast-1.0';

// Bound once: inside the jest sandbox every access to the global `Math` goes through the vm context and is slow.
const { sqrt, log, pow, exp, max, min, floor, round } = Math;
const NEG = Number.NEGATIVE_INFINITY;

const tq = new Map<string, number>();
/** Memoised upper quantile of t(df). */
export function tQuantile(p: number, df: number): number {
  const key = `${p}|${df}`;
  let v = tq.get(key);
  if (v === undefined) {
    v = studentTQuantile(p, df);
    tq.set(key, v);
  }
  return v;
}

const PSIS: number[] = (() => {
  const out: number[] = [];
  const steps = floor((P6_DEFAULTS.psiMax - P6_DEFAULTS.psiMin) / P6_DEFAULTS.psiStep + 1e-9);
  for (let i = 0; i <= steps; i++) out.push(round((P6_DEFAULTS.psiMin + i * P6_DEFAULTS.psiStep) * 1000) / 1000);
  if ((out[out.length - 1] as number) < P6_DEFAULTS.psiMax - 1e-9) out.push(P6_DEFAULTS.psiMax);
  return out;
})();
const QS = P6_DEFAULTS.qGrid;
const NG = PSIS.length * QS.length;

export interface PathInput {
  /** Ascending day numbers of all rows (of the last look). */
  t: readonly number[];
  Z: readonly (readonly number[])[];
  /** One outcome per domain, same rows. */
  ys: readonly (readonly number[])[];
  xIndex: number;
  /** Number of rows of each look (ascending prefixes). */
  prefixes: readonly number[];
}

export interface FastFit {
  /** 0 = refused (rows, singular design or leverage), 1 = ok. */
  ok: 0 | 1;
  reason?: 'too_few_rows' | 'singular' | 'leverage';
  n: number;
  k: number;
  est: number;
  se: number;
  psi: number;
  q: number;
  flatQ: boolean;
  glsEst: number;
  glsSe: number;
  sattDf: number | null;
  /** Integrated critical value in units of `se`, for each requested two-sided level. */
  integC: number[];
}

export interface FastOptions {
  /** Two-sided levels for the integrated reference, e.g. [0.05, 0.0032]. Empty: skip it. */
  integLevels?: readonly number[];
  satt?: boolean;
}

/** Forward filter of m series (series-major `data`, stride N) over rows [0, end), accumulating Σ v vᵀ / F (upper). */
class Filter {
  readonly a: Float64Array;
  readonly v: Float64Array;
  readonly cross: Float64Array;
  P = 0;
  logDet = 0;
  constructor(readonly m: number) {
    this.a = new Float64Array(m);
    this.v = new Float64Array(m);
    this.cross = new Float64Array(m * m);
  }
  reset() {
    this.a.fill(0);
    this.cross.fill(0);
    this.P = 0;
    this.logDet = 0;
  }
  run(gaps: Int32Array, data: Float64Array, N: number, from: number, to: number, powers: Float64Array, q: number) {
    const { m, a, v, cross } = this;
    const noise = 1 - q;
    let P = this.P;
    let logDet = this.logDet;
    for (let i = from; i < to; i++) {
      let phiD = 0;
      let Ppred = q;
      if (i > 0) {
        phiD = powers[gaps[i] as number] as number;
        Ppred = phiD * phiD * P + q * (1 - phiD * phiD);
      }
      const F = Ppred + noise;
      const K = Ppred / F;
      logDet += log(F);
      const invF = 1 / F;
      for (let s = 0, o = i; s < m; s++, o += N) {
        const pred = phiD * (a[s] as number);
        const vs = (data[o] as number) - pred;
        v[s] = vs;
        a[s] = pred + K * vs;
      }
      for (let s = 0; s < m; s++) {
        const vs = (v[s] as number) * invF;
        const base = s * m;
        for (let r = s; r < m; r++) cross[base + r] = (cross[base + r] as number) + vs * (v[r] as number);
      }
      P = Ppred * noise * invF;
    }
    this.P = P;
    this.logDet = logDet;
  }
}

/** Jacobi-scaled Cholesky of the leading k × k block (series 0 … k − 1 are Z). Returns log|A| or NaN if singular. */
function cholZ(cross: Float64Array, m: number, k: number, d: Float64Array, L: Float64Array): number {
  let logDet = 0;
  for (let i = 0; i < k; i++) {
    const di = sqrt(max(cross[i * m + i] as number, 1e-300));
    d[i] = di;
    logDet += 2 * log(di);
  }
  for (let i = 0; i < k; i++) {
    for (let j = 0; j <= i; j++) {
      let s = (cross[j * m + i] as number) / ((d[i] as number) * (d[j] as number));
      for (let p = 0; p < j; p++) s -= (L[i * k + p] as number) * (L[j * k + p] as number);
      if (i === j) {
        if (!(s > 1e-11)) return NaN;
        const l = sqrt(s);
        L[i * k + i] = l;
        logDet += 2 * log(l);
      } else L[i * k + j] = s / (L[j * k + j] as number);
    }
  }
  return logDet;
}

/** y'Ω⁻¹y − b'A⁻¹b for the outcome in series `yi`, with the factor from cholZ. */
function rssOf(cross: Float64Array, m: number, k: number, yi: number, d: Float64Array, L: Float64Array, w: Float64Array): number {
  let rss = cross[yi * m + yi] as number;
  for (let i = 0; i < k; i++) {
    let s = (cross[i * m + yi] as number) / (d[i] as number);
    for (let p = 0; p < i; p++) s -= (L[i * k + p] as number) * (w[p] as number);
    const wi = s / (L[i * k + i] as number);
    w[i] = wi;
    rss -= wi * wi;
  }
  return rss;
}

function powersOf(psi: number, maxGap: number, out: Float64Array) {
  // As kalmanCross: ψ itself for a gap of 1, Math.pow otherwise.
  for (let g = 1; g <= maxGap; g++) out[g] = g === 1 ? psi : pow(psi, g);
}

/** Σ_{i≠j} x_i x_j ψ^{|t_i − t_j|} + Σ x_i² over the first n rows (the recursion of p3Reml). */
function quadAt(x: readonly number[], gaps: Int32Array, n: number, powers: Float64Array): number {
  let S = 0;
  let quad = 0;
  for (let i = 0; i < n; i++) {
    const xi = x[i] as number;
    if (i > 0) S = (powers[gaps[i] as number] as number) * (S + (x[i - 1] as number));
    quad += xi * xi + 2 * xi * S;
  }
  return quad;
}

/** P3R at every look (row prefix) and domain. Result index [look][domain]. */
export function p3rPath(input: PathInput, options: FastOptions = {}): FastFit[][] {
  const { t, Z, ys, xIndex, prefixes } = input;
  const N = t.length;
  const k = Z.length;
  const nd = ys.length;
  const m = k + nd;
  const nl = prefixes.length;
  const levels = options.integLevels ?? [];
  const gaps = gapsOf(t);
  let maxGap = 1;
  for (let i = 1; i < N; i++) maxGap = max(maxGap, gaps[i] as number);
  const data = new Float64Array(m * N);
  Z.forEach((c, j) => data.set(c, j * N));
  ys.forEach((y, d) => data.set(y, (k + d) * N));

  const refusal: (FastFit['reason'] | null)[] = [];
  const designs: { xTilde: number[]; sxx: number }[] = [];
  const olsEst: number[][] = [];
  prefixes.forEach((n, l) => {
    refusal[l] = null;
    olsEst[l] = [];
    if (n < P6_DEFAULTS.minRows) {
      refusal[l] = 'too_few_rows';
      return;
    }
    const Zl = Z.map((c) => c.slice(0, n));
    for (let d = 0; d < nd; d++) {
      const fit = olsFit(Zl, (ys[d] as readonly number[]).slice(0, n), xIndex);
      if (!fit) {
        refusal[l] = 'singular';
        return;
      }
      if (fit.maxPartialLeverage > P6_DEFAULTS.maxPartialLeverage) {
        refusal[l] = 'leverage';
        return;
      }
      designs[l] = { xTilde: fit.xTilde, sxx: fit.sxx };
      (olsEst[l] as number[])[d] = fit.beta[xIndex] as number;
    }
  });
  const active = prefixes.map((_, l) => l).filter((l) => refusal[l] === null);
  const out: FastFit[][] = prefixes.map((n, l) =>
    ys.map(() => ({
      ok: 0 as const,
      reason: refusal[l] ?? undefined,
      n,
      k,
      est: NaN,
      se: NaN,
      psi: NaN,
      q: NaN,
      flatQ: false,
      glsEst: NaN,
      glsSe: NaN,
      sattDf: null,
      integC: [],
    })),
  );
  if (active.length === 0) return out;

  // ---- grid: one pass per (ψ, q) for every active look and domain.
  const nq = QS.length;
  const ll = active.map(() => ys.map(() => new Float64Array(NG).fill(NEG)));
  const scale = levels.length > 0 ? active.map(() => ys.map(() => new Float64Array(NG))) : null;
  const powers = new Float64Array(maxGap + 1);
  const filter = new Filter(m);
  const dd = new Float64Array(k);
  const L = new Float64Array(k * k);
  const w = new Float64Array(k);
  PSIS.forEach((psi, pi) => {
    powersOf(psi, maxGap, powers);
    const quads = scale ? active.map((l) => quadAt((designs[l] as { xTilde: number[] }).xTilde, gaps, prefixes[l] as number, powers)) : null;
    for (let qi = 0; qi < nq; qi++) {
      const q = QS[qi] as number;
      filter.reset();
      let from = 0;
      const g = pi * nq + qi;
      for (let ai = 0; ai < active.length; ai++) {
        const l = active[ai] as number;
        const n = prefixes[l] as number;
        filter.run(gaps, data, N, from, n, powers, q);
        from = n;
        const ldA = cholZ(filter.cross, m, k, dd, L);
        if (ldA !== ldA) continue;
        const df = n - k;
        for (let d = 0; d < nd; d++) {
          const rss = rssOf(filter.cross, m, k, k + d, dd, L, w);
          if (!(rss > 0)) continue;
          (ll[ai]![d] as Float64Array)[g] = -0.5 * df * log(rss / df) - 0.5 * filter.logDet - 0.5 * ldA;
          if (scale) {
            const { sxx } = designs[l] as { sxx: number };
            (scale[ai]![d] as Float64Array)[g] = sqrt(((rss / df) * (q * (quads as number[])[ai]! + (1 - q) * sxx)) / (sxx * sxx));
          }
        }
      }
    }
  });

  // ---- per look and domain: optimum, pattern search, final fit with the reference code.
  const m1 = k + 1;
  const f1 = new Filter(m1);
  const p1 = new Float64Array(maxGap + 1);
  const crossRef = new Float64Array(m1 * m1);
  active.forEach((l, ai) => {
    const n = prefixes[l] as number;
    const df = n - k;
    const { xTilde, sxx } = designs[l] as { xTilde: number[]; sxx: number };
    for (let d = 0; d < nd; d++) {
      // Series order Z…, y as in the grid filter; the reference order (y, Z…) is used for the final fit.
      const one = new Float64Array(m1 * n);
      for (let j = 0; j < k; j++) one.set(data.subarray(j * N, j * N + n), j * n);
      one.set(data.subarray((k + d) * N, (k + d) * N + n), k * n);
      const evalAt = (psi: number, q: number): { ll: number; rss: number } | null => {
        powersOf(psi, maxGap, p1);
        f1.reset();
        f1.run(gaps, one, n, 0, n, p1, q);
        const ldA = cholZ(f1.cross, m1, k, dd, L);
        if (ldA !== ldA) return null;
        const rss = rssOf(f1.cross, m1, k, k, dd, L, w);
        if (!(rss > 0)) return null;
        return { ll: -0.5 * df * log(rss / df) - 0.5 * f1.logDet - 0.5 * ldA, rss };
      };
      const lls = ll[ai]![d] as Float64Array;
      let bi = -1;
      const byQ = new Float64Array(nq).fill(NEG);
      for (let g = 0; g < NG; g++) {
        const v = lls[g] as number;
        if (v === NEG) continue;
        const qi = g % nq;
        if (v > (byQ[qi] as number)) byQ[qi] = v;
        if (bi < 0 || v > (lls[bi] as number)) bi = g;
      }
      if (bi < 0) {
        (out[l] as FastFit[])[d]!.reason = 'singular';
        continue;
      }
      const { psi, q } = search(evalAt, PSIS[floor(bi / nq)] as number, QS[bi % nq] as number, lls[bi] as number);
      const ref = new Float64Array(m1 * n);
      ref.set(one.subarray(k * n), 0);
      ref.set(one.subarray(0, k * n), n);
      const gapsN = gaps.subarray(0, n) as Int32Array;
      const logDet = kalmanCross(gapsN, ref, m1, psi, q, crossRef);
      const fit = glsFromCross(crossRef, m1, n, logDet, xIndex, null, 'reml');
      if (!fit) {
        (out[l] as FastFit[])[d]!.reason = 'singular';
        continue;
      }
      const varAt = (ps: number, qq: number, rss: number) => {
        powersOf(ps, maxGap, p1);
        return ((rss / df) * (qq * quadAt(xTilde, gaps, n, p1) + (1 - qq) * sxx)) / (sxx * sxx);
      };
      const V = varAt(psi, q, fit.rss);
      const se = sqrt(V);
      let lo = -NEG;
      let hi = NEG;
      for (const v of byQ) {
        if (v === NEG) continue;
        lo = min(lo, v);
        hi = max(hi, v);
      }
      const r: FastFit = {
        ok: 1,
        n,
        k,
        est: (olsEst[l] as number[])[d] as number,
        se,
        psi,
        q,
        flatQ: hi - lo < P6_DEFAULTS.flatLogLik,
        glsEst: fit.beta[xIndex] as number,
        glsSe: sqrt((fit.rss / df) * fit.vxx),
        sattDf: null,
        integC: [],
      };
      if (options.satt) r.sattDf = sattDf(evalAt, varAt, psi, q, df);
      if (scale) r.integC = levels.map((a) => integratedCritical(lls, scale[ai]![d] as Float64Array, df, a) / se);
      (out[l] as FastFit[])[d] = r;
    }
  });
  return out;
}

/** Pattern search with the moves, steps and stopping rule of estimators.ts `patternSearch` (first ψ step 0.01). */
function search(
  evalAt: (psi: number, q: number) => { ll: number; rss: number } | null,
  psi0: number,
  q0: number,
  ll0: number,
): { psi: number; q: number } {
  let psi = psi0;
  let q = q0;
  let best = ll0;
  let sp = 0.01;
  let sq = 0.05;
  let evals = 0;
  while (sp >= 0.0005 || sq >= 0.0025) {
    let moved = false;
    for (let mv = 0; mv < 4; mv++) {
      const psi2 = min(P6_DEFAULTS.psiMax, max(P6_DEFAULTS.psiMin, psi + (mv === 0 ? sp : mv === 1 ? -sp : 0)));
      const q2 = min(1, max(P6_DEFAULTS.qMin, q + (mv === 2 ? sq : mv === 3 ? -sq : 0)));
      if (psi2 === psi && q2 === q) continue;
      const e = evalAt(psi2, q2);
      evals++;
      if (e && e.ll > best + 1e-10) {
        psi = psi2;
        q = q2;
        best = e.ll;
        moved = true;
      }
    }
    if (!moved) {
      sp /= 2;
      sq /= 2;
    }
    if (evals > 400) break;
  }
  return { psi, q };
}

/** Satterthwaite-type df; null at a boundary of (ψ, q) or when the profile REML curvature is not positive definite. */
function sattDf(
  evalAt: (psi: number, q: number) => { ll: number; rss: number } | null,
  varAt: (psi: number, q: number, rss: number) => number,
  psi: number,
  q: number,
  df: number,
): number | null {
  const hp = 0.01;
  const hq = 0.02;
  if (psi - hp < P6_DEFAULTS.psiMin || psi + hp > P6_DEFAULTS.psiMax || q - hq < P6_DEFAULTS.qMin || q + hq > 1) return null;
  const at = (a: number, b: number) => {
    const e = evalAt(a, b);
    return e ? { ll: e.ll, lv: log(varAt(a, b, e.rss)) } : null;
  };
  const c = at(psi, q);
  const pp = at(psi + hp, q);
  const pm = at(psi - hp, q);
  const qp = at(psi, q + hq);
  const qm = at(psi, q - hq);
  const a1 = at(psi + hp, q + hq);
  const a2 = at(psi - hp, q - hq);
  const a3 = at(psi + hp, q - hq);
  const a4 = at(psi - hp, q + hq);
  if (!c || !pp || !pm || !qp || !qm || !a1 || !a2 || !a3 || !a4) return null;
  const Hpp = -(pp.ll - 2 * c.ll + pm.ll) / (hp * hp);
  const Hqq = -(qp.ll - 2 * c.ll + qm.ll) / (hq * hq);
  const Hpq = -(a1.ll + a2.ll - a3.ll - a4.ll) / (4 * hp * hq);
  const det = Hpp * Hqq - Hpq * Hpq;
  if (!(Hpp > 0) || !(det > 0)) return null;
  const gp = (pp.lv - pm.lv) / (2 * hp);
  const gq = (qp.lv - qm.lv) / (2 * hq);
  const shape = (gp * gp * Hqq - 2 * gp * gq * Hpq + gq * gq * Hpp) / det;
  return 2 / (2 / df + shape);
}

const TAIL_STEP = 0.02;
const TAIL_MAX = 40;
const tailTables = new Map<number, Float64Array>();
/** log P(|T_df| > x) by linear interpolation in a table (step 0.02; relative error of the tail below 1e-4). */
export function logTail(x: number, df: number): number {
  let tab = tailTables.get(df);
  if (!tab) {
    const n = round(TAIL_MAX / TAIL_STEP) + 1;
    tab = new Float64Array(n);
    for (let i = 0; i < n; i++) tab[i] = log(max(studentTTwoSidedP(i * TAIL_STEP, df) as number, 1e-300));
    tailTables.set(df, tab);
  }
  const u = min(x, TAIL_MAX - TAIL_STEP) / TAIL_STEP;
  const i = floor(u);
  const y0 = tab[i] as number;
  return y0 + (u - i) * ((tab[i + 1] as number) - y0);
}

/** c with Σ_g w_g · P(|T_df| > c / s_g) = level, w_g ∝ exp(ll_g). Grid points with weight below 1e-6 of the largest are dropped. */
export function integratedCritical(ll: Float64Array, s: Float64Array, df: number, level: number): number {
  let top = NEG;
  for (const v of ll) if (v > top) top = v;
  // 1% log bins of the scale: the tail is smooth in s, and this bounds the number of table look-ups.
  const wBin = new Map<number, number>();
  let tot = 0;
  let sMax = 0;
  for (let g = 0; g < ll.length; g++) {
    const wg = exp((ll[g] as number) - top);
    if (!(wg > 1e-6)) continue;
    const sg = s[g] as number;
    const b = round(log(sg) * 100);
    wBin.set(b, (wBin.get(b) ?? 0) + wg);
    tot += wg;
    if (sg > sMax) sMax = sg;
  }
  const bw: number[] = [];
  const bs: number[] = [];
  wBin.forEach((wg, b) => {
    bw.push(wg / tot);
    bs.push(exp(b / 100));
  });
  const tail = (c: number) => {
    let acc = 0;
    for (let i = 0; i < bw.length; i++) acc += (bw[i] as number) * exp(logTail(c / (bs[i] as number), df));
    return acc;
  };
  let lo = 0;
  let hi = sMax * tQuantile(1 - level / 2, df) * 1.02;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (tail(mid) > level) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * REML (ψ, q) of y = Zβ + state + noise at every prefix and outcome, by the same grid and pattern search as `p3rPath`.
 * Used by the randomized design, where the working model is fitted without the assignment.
 */
export function remlShapePath(input: Omit<PathInput, 'xIndex'>): ({ psi: number; q: number } | null)[][] {
  const { t, Z, ys, prefixes } = input;
  const N = t.length;
  const k = Z.length;
  const nd = ys.length;
  const m = k + nd;
  const gaps = gapsOf(t);
  let maxGap = 1;
  for (let i = 1; i < N; i++) maxGap = max(maxGap, gaps[i] as number);
  const data = new Float64Array(m * N);
  Z.forEach((c, j) => data.set(c, j * N));
  ys.forEach((y, d) => data.set(y, (k + d) * N));
  const nq = QS.length;
  const ll = prefixes.map(() => ys.map(() => new Float64Array(NG).fill(NEG)));
  const powers = new Float64Array(maxGap + 1);
  const filter = new Filter(m);
  const dd = new Float64Array(k);
  const L = new Float64Array(k * k);
  const w = new Float64Array(k);
  PSIS.forEach((psi, pi) => {
    powersOf(psi, maxGap, powers);
    for (let qi = 0; qi < nq; qi++) {
      filter.reset();
      let from = 0;
      prefixes.forEach((n, l) => {
        filter.run(gaps, data, N, from, n, powers, QS[qi] as number);
        from = n;
        if (n <= k + 2) return;
        const ldA = cholZ(filter.cross, m, k, dd, L);
        if (ldA !== ldA) return;
        for (let d = 0; d < nd; d++) {
          const rss = rssOf(filter.cross, m, k, k + d, dd, L, w);
          if (rss > 0) (ll[l]![d] as Float64Array)[pi * nq + qi] = -0.5 * (n - k) * log(rss / (n - k)) - 0.5 * filter.logDet - 0.5 * ldA;
        }
      });
    }
  });
  const m1 = k + 1;
  const f1 = new Filter(m1);
  return prefixes.map((n, l) =>
    ys.map((_, d) => {
      const lls = ll[l]![d] as Float64Array;
      let bi = -1;
      for (let g = 0; g < NG; g++) if ((lls[g] as number) > NEG && (bi < 0 || (lls[g] as number) > (lls[bi] as number))) bi = g;
      if (bi < 0) return null;
      const one = new Float64Array(m1 * n);
      for (let j = 0; j < k; j++) one.set(data.subarray(j * N, j * N + n), j * n);
      one.set(data.subarray((k + d) * N, (k + d) * N + n), k * n);
      const best = search(
        (psi, q) => {
          powersOf(psi, maxGap, powers);
          f1.reset();
          f1.run(gaps, one, n, 0, n, powers, q);
          const ldA = cholZ(f1.cross, m1, k, dd, L);
          if (ldA !== ldA) return null;
          const rss = rssOf(f1.cross, m1, k, k, dd, L, w);
          return rss > 0 ? { ll: -0.5 * (n - k) * log(rss / (n - k)) - 0.5 * f1.logDet - 0.5 * ldA, rss } : null;
        },
        PSIS[floor(bi / nq)] as number,
        QS[bi % nq] as number,
        lls[bi] as number,
      );
      return { psi: best.psi, q: best.q };
    }),
  );
}

/** Two-sided p-value of a fit against t(n − k). */
export const benchP = (f: FastFit, theta0 = 0) => studentTTwoSidedP((f.est - theta0) / f.se, f.n - f.k) as number;
