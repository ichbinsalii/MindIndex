/**
 * Multiple-comparison control, signal detection and rank tests.
 */
import { isFiniteNumber } from './descriptive';
import { invNormCdf, normCdf } from './distributions';
import { ranks } from './correlation';

/**
 * Benjamini–Hochberg (1995) adjusted p-values ("q-values"), returned in the
 * original order. q_(k) = min_{j ≥ k} (m / j) · p_(j), capped at 1, which makes
 * them monotone in p.
 *
 * Invalid entries (non-finite or outside [0, 1]) are treated as p = 1: they
 * still count towards m (conservative: an unusable test never makes the others
 * look more significant) and receive q = 1.
 */
export function benjaminiHochberg(pValues: readonly number[]): number[] {
  const m = pValues.length;
  if (m === 0) return [];
  const ps = pValues.map((p) => (isFiniteNumber(p) && p >= 0 && p <= 1 ? p : 1));
  const order = ps.map((_, i) => i).sort((a, b) => (ps[a] as number) - (ps[b] as number) || a - b);
  const q = new Array<number>(m).fill(1);
  let running = 1;
  for (let k = m - 1; k >= 0; k--) {
    const i = order[k] as number;
    const adj = ((ps[i] as number) * m) / (k + 1);
    running = Math.min(running, adj);
    q[i] = Math.min(1, running);
  }
  return q;
}

/**
 * Benjamini–Yekutieli (2001) adjusted p-values: BH with m replaced by m · Σ_{i=1..m} 1/i.
 * Controls the false discovery rate under any dependence between the tests, at the price of
 * power, provided every p-value is valid on its own (not smaller than uniform under its null).
 * It does not repair p-values that are themselves miscalibrated, for example by autocorrelation. Same conventions as `benjaminiHochberg` (invalid p count as 1, original order).
 */
export function benjaminiYekutieli(pValues: readonly number[]): number[] {
  const m = pValues.length;
  let harmonic = 0;
  for (let i = 1; i <= m; i++) harmonic += 1 / i;
  // BH q values are monotone, so scaling by the constant c(m) keeps them monotone.
  return benjaminiHochberg(pValues).map((q) => Math.min(1, q * harmonic));
}

function isCount(v: number): boolean {
  return Number.isInteger(v) && v >= 0;
}

/**
 * Sensitivity index d′ = z(H) − z(F) with the log-linear correction of
 * Hautus (1995): H = (hits + 0.5) / (signal trials + 1),
 * F = (false alarms + 0.5) / (noise trials + 1). The correction keeps d′ finite
 * for perfect (0 or 1) rates and is applied to every session, not only extreme
 * ones, so values stay comparable across sessions.
 * Null when there are no signal or no noise trials, or counts are invalid.
 */
export function dPrime(
  hits: number,
  misses: number,
  falseAlarms: number,
  correctRejections: number,
): number | null {
  if (![hits, misses, falseAlarms, correctRejections].every(isCount)) return null;
  const signal = hits + misses;
  const noise = falseAlarms + correctRejections;
  if (signal === 0 || noise === 0) return null;
  const zH = invNormCdf((hits + 0.5) / (signal + 1));
  const zF = invNormCdf((falseAlarms + 0.5) / (noise + 1));
  if (zH === null || zF === null) return null;
  return zH - zF;
}

export interface MannWhitneyResult {
  /** U statistic for sample `a`: number of (a, b) pairs with a > b, ties counting ½. */
  u: number;
  /** Normal-approximation z (tie-corrected variance, continuity-corrected). */
  z: number;
  /** Two-sided p-value from the normal approximation. */
  p: number;
  /** Rank-biserial correlation 2U/(n₁n₂) − 1 in [−1, 1]; positive = `a` tends to be larger. */
  rankBiserial: number;
  nA: number;
  nB: number;
}

/**
 * Mann–Whitney U test of `a` vs `b` (non-finite values dropped).
 * Uses the normal approximation with tie-corrected variance and a 0.5
 * continuity correction; with small samples this p is approximate, which is
 * acceptable because results are only ever presented as exploratory.
 * Null when either sample has fewer than 3 finite values.
 */
export function mannWhitney(a: readonly number[], b: readonly number[]): MannWhitneyResult | null {
  const xa = a.filter(isFiniteNumber);
  const xb = b.filter(isFiniteNumber);
  const n1 = xa.length;
  const n2 = xb.length;
  if (n1 < 3 || n2 < 3) return null;
  const all = [...xa, ...xb];
  const r = ranks(all);
  let r1 = 0;
  for (let i = 0; i < n1; i++) r1 += r[i] ?? 0;
  const u = r1 - (n1 * (n1 + 1)) / 2;
  const nTot = n1 + n2;

  // Tie correction: Σ(t³ − t) over tie groups.
  const counts = new Map<number, number>();
  for (const v of all) counts.set(v, (counts.get(v) ?? 0) + 1);
  let tieSum = 0;
  for (const t of counts.values()) tieSum += t * t * t - t;

  const mu = (n1 * n2) / 2;
  const variance = ((n1 * n2) / 12) * (nTot + 1 - tieSum / (nTot * (nTot - 1)));
  let z = 0;
  let p = 1;
  if (variance > 0) {
    const diff = u - mu;
    const corrected = Math.abs(diff) <= 0.5 ? 0 : diff - 0.5 * Math.sign(diff);
    z = corrected / Math.sqrt(variance);
    const lower = normCdf(-Math.abs(z));
    p = lower === null ? 1 : Math.min(1, 2 * lower);
  }
  return {
    u,
    z: z === 0 ? 0 : z,
    p,
    rankBiserial: (2 * u) / (n1 * n2) - 1,
    nA: n1,
    nB: n2,
  };
}
