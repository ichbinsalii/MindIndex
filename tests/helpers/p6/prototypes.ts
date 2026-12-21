/**
 * Phase 6 prototypes of the predictive axis (B1) and the randomized designs (R1, R2), built for correctness checks and
 * cost measurement only (docs/phase6/05_SIMULATION_PROTOCOL_v0.1.md §6, §10). Research only; not candidates yet.
 *
 * B1  Prequential comparison of one-day-ahead Gaussian forecasts of Y_t from expanding-window OLS with and without
 *     X_{t−1} (rows with Y_{t−1}). Log-score differences d_t; mean d̄ with a Bartlett HAC variance (bandwidth
 *     ⌊n^{1/3}⌋ + 1 rows, Newey–West-type) and a normal reference (Diebold–Mariano-type statistic). Forecasts start
 *     after `minTrain` rows. Positive d̄: the model with X forecasts better.
 * R1  Intention to treat: OLS of Y_t on (1, log(1 + d), d / 100, A_{t−1}); randomization test that redraws the whole
 *     assignment sequence from its known Bernoulli(p) design (sharp null: A has no effect on Y).
 * R2  Wald IV ratio ITT_Y / ITT_X with ITT_X the same regression for the recorded X_{t−1}; point estimate only.
 */
import type { DomainId } from '@/core/assessment-engine/types';
import type { AssociationDay } from '@/core/scoring-engine';
import { localDateToDayNumber } from '@/core/scoring-engine/dates';
import { normCdf } from '@/core/statistics/distributions';
import { mulberry32 } from '@/core/statistics';
import { olsFit } from './estimators';
import type { E3Rows } from './rows';

// ---------------------------------------------------------------------------------------------- B1

export interface PrequentialResult {
  status: 'ok' | 'refused';
  forecasts: number;
  meanDiff: number;
  se: number;
  z: number;
  p: number;
}

function solveSmall(A: number[][], b: number[]): number[] | null {
  const k = b.length;
  const M = A.map((row, i) => [...row, b[i] as number]);
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs((M[r] as number[])[c] as number) > Math.abs((M[p] as number[])[c] as number)) p = r;
    if (Math.abs((M[p] as number[])[c] as number) < 1e-10) return null;
    [M[c], M[p]] = [M[p] as number[], M[c] as number[]];
    for (let r = c + 1; r < k; r++) {
      const f = ((M[r] as number[])[c] as number) / ((M[c] as number[])[c] as number);
      for (let j = c; j <= k; j++) (M[r] as number[])[j] = ((M[r] as number[])[j] as number) - f * ((M[c] as number[])[j] as number);
    }
  }
  const x = new Array<number>(k).fill(0);
  for (let r = k - 1; r >= 0; r--) {
    let s = (M[r] as number[])[k] as number;
    for (let j = r + 1; j < k; j++) s -= ((M[r] as number[])[j] as number) * (x[j] as number);
    x[r] = s / ((M[r] as number[])[r] as number);
  }
  return x;
}

/** Gaussian log predictive densities of expanding-window OLS forecasts for rows minTrain … n − 1. */
function prequentialLogScores(Z: readonly (readonly number[])[], y: readonly number[], minTrain: number): (number | null)[] {
  const k = Z.length;
  const n = y.length;
  const A = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  const b = new Array<number>(k).fill(0);
  let yy = 0;
  const out: (number | null)[] = [];
  for (let i = 0; i < n; i++) {
    const z = Z.map((c) => c[i] as number);
    if (i >= minTrain) {
      const beta = solveSmall(A, b);
      if (!beta) out.push(null);
      else {
        // s² = RSS / (i − k), RSS = yy − bᵀβ; predictive variance s²(1 + zᵀ A⁻¹ z).
        const rss = yy - b.reduce((s, v, j) => s + v * (beta[j] as number), 0);
        const s2 = rss / (i - k);
        const g = solveSmall(A, z);
        const h = g ? z.reduce((s, v, j) => s + v * (g[j] as number), 0) : NaN;
        const mu = z.reduce((s, v, j) => s + v * (beta[j] as number), 0);
        const v = s2 * (1 + h);
        out.push(v > 0 ? -0.5 * Math.log(2 * Math.PI * v) - ((y[i] as number) - mu) ** 2 / (2 * v) : null);
      }
    }
    for (let p = 0; p < k; p++) {
      b[p] = (b[p] as number) + (z[p] as number) * (y[i] as number);
      for (let q = 0; q < k; q++) (A[p] as number[])[q] = ((A[p] as number[])[q] as number) + (z[p] as number) * (z[q] as number);
    }
    yy += (y[i] as number) ** 2;
  }
  return out;
}

export function b1Prequential(rows: E3Rows, minTrain = 30): PrequentialResult {
  const refused: PrequentialResult = {
    status: 'refused',
    forecasts: 0,
    meanDiff: NaN,
    se: NaN,
    z: NaN,
    p: NaN,
  };
  if (rows.y.length < minTrain + 20) return refused;
  const without = rows.Z.filter((_, j) => j !== rows.xIndex);
  const sB = prequentialLogScores(rows.Z, rows.y, minTrain);
  const sA = prequentialLogScores(without, rows.y, minTrain);
  const d: number[] = [];
  sB.forEach((v, i) => {
    const a = sA[i];
    if (v !== null && a !== null && a !== undefined) d.push(v - a);
  });
  const n = d.length;
  if (n < 20) return refused;
  const mean = d.reduce((s, v) => s + v, 0) / n;
  const L = Math.floor(Math.cbrt(n)) + 1;
  let V = 0;
  for (let h = 0; h <= L; h++) {
    let g = 0;
    for (let i = h; i < n; i++) g += ((d[i] as number) - mean) * ((d[i - h] as number) - mean);
    g /= n;
    V += (h === 0 ? 1 : 2 * (1 - h / (L + 1))) * g;
  }
  const se = Math.sqrt(Math.max(V, 1e-300) / n);
  const z = mean / se;
  return {
    status: 'ok',
    forecasts: n,
    meanDiff: mean,
    se,
    z,
    p: Math.min(1, 2 * (normCdf(-Math.abs(z)) as number)),
  };
}

// ---------------------------------------------------------------------------------------------- R1 / R2

export interface IttRows {
  y: number[];
  x: (number | null)[];
  a: number[];
  Z: number[][];
  aIndex: number;
}

/** Rows with Y_t and A_{t−1} known; X_{t−1} may be missing (needed only by R2). */
export function buildIttRows(days: readonly AssociationDay[], assignment: readonly number[], domain: DomainId): IttRows {
  const first = localDateToDayNumber(days[0]!.localDate) as number;
  const y: number[] = [];
  const x: (number | null)[] = [];
  const a: number[] = [];
  const cols: number[][] = [[], [], [], []];
  for (let i = 1; i < days.length; i++) {
    const z = days[i]!.domainZ[domain];
    if (typeof z !== 'number') continue;
    const d = (localDateToDayNumber(days[i]!.localDate) as number) - first;
    const v = days[i - 1]!.lifestyle.shortVideoMin;
    y.push(z);
    x.push(typeof v === 'number' ? v / 30 : null);
    a.push(assignment[i - 1] as number);
    [1, Math.log(1 + d), d / 100, assignment[i - 1] as number].forEach((val, j) => (cols[j] as number[]).push(val));
  }
  return { y, x, a, Z: cols, aIndex: 3 };
}

export interface IttResult {
  status: 'ok' | 'refused';
  itt: number;
  p: number;
  ivRatio: number;
  permutations: number;
}

/** R1 randomization test (B redraws of A from Bernoulli(p), seed given) and R2 point ratio. */
export function r1Randomization(rows: IttRows, p: number, seed: number, B = 999): IttResult {
  const n = rows.y.length;
  if (n < 30)
    return {
      status: 'refused',
      itt: NaN,
      p: NaN,
      ivRatio: NaN,
      permutations: 0,
    };
  const fit = olsFit(rows.Z, rows.y, rows.aIndex);
  if (!fit)
    return {
      status: 'refused',
      itt: NaN,
      p: NaN,
      ivRatio: NaN,
      permutations: 0,
    };
  const itt = fit.beta[rows.aIndex] as number;
  const rng = mulberry32(seed);
  const Zs = rows.Z.map((c) => [...c]);
  let exceed = 0;
  let done = 0;
  for (let r = 0; r < B; r++) {
    const col = Zs[rows.aIndex] as number[];
    for (let i = 0; i < n; i++) col[i] = rng() < p ? 1 : 0;
    const f = olsFit(Zs, rows.y, rows.aIndex);
    if (!f) continue;
    done++;
    if (Math.abs(f.beta[rows.aIndex] as number) >= Math.abs(itt) - 1e-12) exceed++;
  }
  // ITT on the recorded exposure (rows with X known).
  const keep = rows.x.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0);
  const fx = olsFit(
    rows.Z.map((c) => keep.map((i) => c[i] as number)),
    keep.map((i) => rows.x[i] as number),
    rows.aIndex,
  );
  const ittX = fx ? (fx.beta[rows.aIndex] as number) : NaN;
  return {
    status: 'ok',
    itt,
    p: (1 + exceed) / (1 + done),
    ivRatio: itt / ittX,
    permutations: done,
  };
}
