/**
 * Inference for serially dependent daily series observed on calendar days, possibly with gaps.
 * PROTOTYPE (docs/STATISTICAL_ENGINE_SPEC.md §3). Nothing in production calls these functions.
 *
 * Every function takes calendar day numbers `t` (integers, strictly increasing after sorting is
 * not required but duplicates are not allowed) so that gaps count as elapsed time.
 * No clock and no Math.random(): resampling takes an explicit seed.
 */
import { isFiniteNumber, quantile } from './descriptive';
import { ranks, pearson } from './correlation';
import { normCdf } from './distributions';
import { mulberry32, randInt } from './rng';
import { FIXED_B_BARTLETT } from './fixed-b-table';

/**
 * Average ranks centred to mean 0 and scaled to unit population variance (Σz² = n).
 * Null if fewer than 3 values, any value is non-finite, or the ranks have no variance.
 */
export function standardizedRanks(values: readonly number[]): number[] | null {
  const n = values.length;
  if (n < 3 || !values.every(isFiniteNumber)) return null;
  const r = ranks(values) as number[];
  const mean = (n + 1) / 2;
  let ss = 0;
  for (const v of r) ss += (v - mean) ** 2;
  if (ss <= 1e-12) return null;
  const scale = Math.sqrt(ss / n);
  return r.map((v) => (v - mean) / scale);
}

/** Bartlett (triangular) kernel weight for a non-negative scaled distance h. */
export function bartlettWeight(h: number): number {
  return h < 1 ? 1 - h : 0;
}

export interface HacSlope {
  /** OLS slope of v on u through the origin, Σuv / Σu². With standardized ranks: Spearman ρ. */
  beta: number;
  /** HAC standard error of beta. */
  se: number;
  /** beta / se. */
  t: number;
  n: number;
}

/**
 * Slope of v on u (both already centred) with a heteroskedasticity- and autocorrelation-
 * consistent standard error whose Bartlett weights use calendar distance:
 *   e = v − β u,  s_i = u_i e_i,  V = Σ_i Σ_j k(|t_i − t_j| / L) s_i s_j,  se = √V / Σu².
 * The triangular kernel is a positive definite function on the real line, so V ≥ 0 for any set
 * of days. With L ≤ 1 only i = j contributes (heteroskedasticity-robust form).
 * Null for invalid input, Σu² = 0 or V = 0.
 */
export function calendarHacSlope(
  u: readonly number[],
  v: readonly number[],
  t: readonly number[],
  bandwidthDays: number,
): HacSlope | null {
  const n = u.length;
  if (n < 3 || v.length !== n || t.length !== n || !(bandwidthDays > 0)) return null;
  if (!u.every(isFiniteNumber) || !v.every(isFiniteNumber) || !t.every(isFiniteNumber)) return null;
  let suu = 0;
  let suv = 0;
  for (let i = 0; i < n; i++) {
    suu += (u[i] as number) ** 2;
    suv += (u[i] as number) * (v[i] as number);
  }
  if (suu <= 0) return null;
  const beta = suv / suu;
  const s = u.map((ui, i) => ui * ((v[i] as number) - beta * ui));
  // Visit pairs in calendar order so the inner loop can stop once the weight reaches zero.
  const order = s.map((_, i) => i).sort((a, b) => (t[a] as number) - (t[b] as number));
  let V = 0;
  for (let a = 0; a < n; a++) {
    const i = order[a] as number;
    const si = s[i] as number;
    V += si * si;
    for (let c = a + 1; c < n; c++) {
      const j = order[c] as number;
      const w = bartlettWeight(((t[j] as number) - (t[i] as number)) / bandwidthDays);
      if (w <= 0) break;
      V += 2 * w * si * (s[j] as number);
    }
  }
  if (!(V > 1e-15)) return null;
  const se = Math.sqrt(V) / suu;
  return { beta, se, t: beta / se, n };
}

/**
 * Two-sided p-value of |t| under the fixed-b limiting distribution of the Bartlett-kernel HAC
 * t statistic (Kiefer & Vogelsang, 2005), from the simulated quantile table in fixed-b-table.ts.
 * Linear interpolation in b and in |t| between tabulated quantiles; beyond the largest tabulated
 * quantile the p-value is reported as that tail probability (an upper bound). Null for b outside
 * the table.
 */
export function fixedBTwoSidedP(absT: number, b: number): number | null {
  const table = FIXED_B_BARTLETT;
  if (!isFiniteNumber(absT) || !isFiniteNumber(b)) return null;
  const bs = table.b;
  if (b < (bs[0] as number) || b > (bs[bs.length - 1] as number)) return null;
  let k = 0;
  while (k < bs.length - 2 && b > (bs[k + 1] as number)) k++;
  const b0 = bs[k] as number;
  const b1 = bs[k + 1] as number;
  const w = b1 === b0 ? 0 : (b - b0) / (b1 - b0);
  const q = table.quantiles.map((row) => (row[k] as number) * (1 - w) + (row[k + 1] as number) * w);
  const probs = table.probs; // increasing cumulative probabilities of |t|
  const x = Math.abs(absT);
  if (x <= (q[0] as number)) {
    // Below the lowest tabulated quantile: interpolate from (0, cdf 0).
    const p0 = probs[0] as number;
    return Math.min(1, 1 - (p0 * x) / (q[0] as number));
  }
  for (let i = 0; i < q.length - 1; i++) {
    const lo = q[i] as number;
    const hi = q[i + 1] as number;
    if (x <= hi) {
      const f = hi === lo ? 1 : (x - lo) / (hi - lo);
      return 1 - ((probs[i] as number) + f * ((probs[i + 1] as number) - (probs[i] as number)));
    }
  }
  return 1 - (probs[probs.length - 1] as number);
}

/** Two-sided normal p-value for a t statistic. */
export function normalTwoSidedP(tStat: number): number | null {
  if (!isFiniteNumber(tStat)) return null;
  const lower = normCdf(-Math.abs(tStat));
  return lower === null ? null : Math.min(1, 2 * lower);
}

export interface BlockBootstrapResult {
  /** Replicate statistics that could be computed. */
  values: number[];
  /** Replicates whose statistic was undefined (for example no variation). */
  failures: number;
  /** Number of blocks drawn per replicate. */
  blocks: number;
}

/**
 * Moving-block bootstrap on the calendar. Blocks are runs of `blockDays` consecutive calendar
 * days starting anywhere in [first, last − blockDays + 1]; a missing day inside a block stays
 * missing, so the resample keeps the gap pattern. Blocks are laid end to end until the resample
 * spans as many days as the data. `statistic` receives the selected row indices (with repeats)
 * and their new consecutive day numbers. Deterministic for a given seed.
 */
export function calendarBlockBootstrap(
  t: readonly number[],
  blockDays: number,
  replicates: number,
  seed: number,
  statistic: (rows: number[], newT: number[]) => number | null,
): BlockBootstrapResult | null {
  if (t.length < 3 || !Number.isInteger(blockDays) || blockDays < 1 || !(replicates >= 1)) return null;
  const rowByDay = new Map<number, number>();
  let first = Infinity;
  let last = -Infinity;
  for (let i = 0; i < t.length; i++) {
    const d = t[i] as number;
    if (!Number.isInteger(d) || rowByDay.has(d)) return null;
    rowByDay.set(d, i);
    first = Math.min(first, d);
    last = Math.max(last, d);
  }
  const span = last - first + 1;
  if (blockDays > span) return null;
  const blocks = Math.ceil(span / blockDays);
  const rng = mulberry32(seed);
  const values: number[] = [];
  let failures = 0;
  for (let r = 0; r < replicates; r++) {
    const rows: number[] = [];
    const newT: number[] = [];
    for (let b = 0; b < blocks; b++) {
      const start = first + randInt(rng, 0, span - blockDays);
      for (let k = 0; k < blockDays; k++) {
        const pos = b * blockDays + k;
        if (pos >= span) break;
        const row = rowByDay.get(start + k);
        if (row !== undefined) {
          rows.push(row);
          newT.push(pos);
        }
      }
    }
    const stat = statistic(rows, newT);
    if (stat === null || !isFiniteNumber(stat)) failures++;
    else values.push(stat);
  }
  return { values, failures, blocks };
}

/** Equal-tailed percentile interval (Hyndman–Fan type 7 quantiles). Null if no values. */
export function percentileInterval(values: readonly number[], level: number): [number, number] | null {
  if (values.length === 0 || !(level > 0 && level < 1)) return null;
  const lo = quantile(values, (1 - level) / 2);
  const hi = quantile(values, 1 - (1 - level) / 2);
  return lo === null || hi === null ? null : [lo, hi];
}

export interface ShiftTestResult {
  observed: number;
  p: number;
  shifts: number;
}

/**
 * Calendar shift test. Each exposure value keeps its own day; the outcome series is compared with
 * the exposure series moved by s days (circularly over the combined calendar span) for every
 * s in [minShiftDays, span − minShiftDays]. A shift keeps each series' own autocorrelation and
 * breaks their alignment. p = (1 + #{|stat_s| ≥ |stat_0|}) / (1 + shifts).
 * `statistic` receives aligned (x, y, t) arrays and may return null (shift skipped).
 */
export function calendarShiftTest(
  exposure: ReadonlyMap<number, number>,
  outcome: ReadonlyMap<number, number>,
  minShiftDays: number,
  statistic: (x: number[], y: number[], t: number[]) => number | null,
): ShiftTestResult | null {
  const days = [...exposure.keys(), ...outcome.keys()];
  if (days.length === 0 || !Number.isInteger(minShiftDays) || minShiftDays < 1) return null;
  const first = Math.min(...days);
  const span = Math.max(...days) - first + 1;
  const aligned = (s: number) => {
    const x: number[] = [];
    const y: number[] = [];
    const t: number[] = [];
    for (const [d, yv] of [...outcome.entries()].sort((a, b) => a[0] - b[0])) {
      const src = first + ((((d - first - s) % span) + span) % span);
      const xv = exposure.get(src);
      if (xv !== undefined) {
        x.push(xv);
        y.push(yv);
        t.push(d);
      }
    }
    return statistic(x, y, t);
  };
  const observed = aligned(0);
  if (observed === null) return null;
  let exceed = 0;
  let shifts = 0;
  for (let s = minShiftDays; s <= span - minShiftDays; s++) {
    const v = aligned(s);
    if (v === null) continue;
    shifts++;
    if (Math.abs(v) >= Math.abs(observed) - 1e-12) exceed++;
  }
  if (shifts === 0) return null;
  return { observed, p: (1 + exceed) / (1 + shifts), shifts };
}

/** Pearson autocorrelation at an exact calendar lag (pairs d, d + lag both present). */
export function calendarAutocorrelation(
  values: readonly number[],
  t: readonly number[],
  lag: number,
  minPairs = 5,
): number | null {
  const byDay = new Map<number, number>();
  values.forEach((v, i) => byDay.set(t[i] as number, v));
  const a: number[] = [];
  const b: number[] = [];
  for (const [d, v] of byDay) {
    const w = byDay.get(d + lag);
    if (w !== undefined) {
      a.push(v);
      b.push(w);
    }
  }
  return a.length >= minPairs ? pearson(a, b) : null;
}

/**
 * Effective sample size for a correlation between two autocorrelated series (benchmark only):
 * n_eff = n / (1 + 2 Σ_{j=1..J} r_a(j) r_b(j)), J = ⌊n / 5⌋, with calendar-lag autocorrelations
 * (lags with too few pairs are skipped), clamped to [3, n]. This is the basic large-sample form;
 * the refinements in Pyper & Peterman (1998) and its erratum are not implemented.
 */
export function effectiveSampleSize(
  a: readonly number[],
  b: readonly number[],
  t: readonly number[],
): number | null {
  const n = a.length;
  if (n < 5 || b.length !== n || t.length !== n) return null;
  const J = Math.floor(n / 5);
  let sum = 0;
  for (let j = 1; j <= J; j++) {
    const ra = calendarAutocorrelation(a, t, j);
    const rb = calendarAutocorrelation(b, t, j);
    if (ra !== null && rb !== null) sum += ra * rb;
  }
  const denom = 1 + 2 * sum;
  if (!(denom > 0)) return 3;
  return Math.max(3, Math.min(n, n / denom));
}
