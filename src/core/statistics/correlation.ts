/**
 * Ranks, correlation, OLS detrending and Theil–Sen slope.
 * Paired functions drop a pair when either member is non-finite.
 */
import { isFiniteNumber, median } from './descriptive';

/**
 * 1-based ranks with ties replaced by their average rank. Non-finite inputs are
 * not allowed here (callers filter first) because a rank for NaN is meaningless;
 * they are ranked as if absent and receive `null`.
 */
export function ranks(values: readonly number[]): (number | null)[] {
  const idx: number[] = [];
  values.forEach((v, i) => {
    if (isFiniteNumber(v)) idx.push(i);
  });
  // Stable sort by value, then index, so output is deterministic.
  idx.sort((a, b) => (values[a] as number) - (values[b] as number) || a - b);
  const out: (number | null)[] = values.map(() => null);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    const v = values[idx[i] as number] as number;
    while (j + 1 < idx.length && values[idx[j + 1] as number] === v) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[idx[k] as number] = avg;
    i = j + 1;
  }
  return out;
}

/** Ranks of an all-finite array (convenience for internal use). */
function denseRanks(values: readonly number[]): number[] {
  return ranks(values).map((r) => r ?? 0);
}

/** Returns the finite pairs of x and y. Null if lengths differ. */
export function finitePairs(
  x: readonly number[],
  y: readonly number[],
): { x: number[]; y: number[] } | null {
  if (x.length !== y.length) return null;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < x.length; i++) {
    const a = x[i];
    const b = y[i];
    if (isFiniteNumber(a) && isFiniteNumber(b)) {
      xs.push(a);
      ys.push(b);
    }
  }
  return { x: xs, y: ys };
}

function pearsonFinite(x: readonly number[], y: readonly number[]): number | null {
  const n = x.length;
  if (n < 3) return null;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i++) {
    mx += x[i] as number;
    my += y[i] as number;
  }
  mx /= n;
  my /= n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  let qx = 0;
  let qy = 0;
  for (let i = 0; i < n; i++) {
    const xi = x[i] as number;
    const yi = y[i] as number;
    const dx = xi - mx;
    const dy = yi - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
    qx += xi * xi;
    qy += yi * yi;
  }
  // Relative tolerance: a constant series such as [0.1, 0.1, 0.1] can leave a
  // ~1e-33 floating-point variance that must count as "no variance" rather than
  // produce a spurious r from rounding noise.
  if (sxx <= 1e-20 * qx || syy <= 1e-20 * qy) return null;
  const r = sxy / Math.sqrt(sxx * syy);
  if (!Number.isFinite(r)) return null;
  return Math.max(-1, Math.min(1, r));
}

/** Pearson r; null when fewer than 3 complete pairs or either series has zero variance. */
export function pearson(x: readonly number[], y: readonly number[]): number | null {
  const p = finitePairs(x, y);
  if (p === null) return null;
  return pearsonFinite(p.x, p.y);
}

/** Spearman rho = Pearson r of average ranks (handles ties correctly). */
export function spearman(x: readonly number[], y: readonly number[]): number | null {
  const p = finitePairs(x, y);
  if (p === null || p.x.length < 3) return null;
  return pearsonFinite(denseRanks(p.x), denseRanks(p.y));
}

/**
 * Residuals of the OLS fit y = a + b·x, in input order. Used to remove a linear
 * time trend (practice effect, seasonal drift) before correlating two series.
 * Requires all-finite inputs of equal length (n ≥ 2) and returns null otherwise,
 * because residuals must stay aligned with the caller's rows.
 * If x has zero variance the slope is undefined; residuals are then y − mean(y).
 */
export function linearResiduals(y: readonly number[], x: readonly number[]): number[] | null {
  const n = y.length;
  if (n < 2 || x.length !== n) return null;
  if (!y.every(isFiniteNumber) || !x.every(isFiniteNumber)) return null;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i++) {
    mx += x[i] as number;
    my += y[i] as number;
  }
  mx /= n;
  my /= n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    const dx = (x[i] as number) - mx;
    sxy += dx * ((y[i] as number) - my);
    sxx += dx * dx;
  }
  const b = sxx > 0 ? sxy / sxx : 0;
  const a = my - b * mx;
  return y.map((yi, i) => yi - (a + b * (x[i] as number)));
}

/**
 * Theil–Sen slope of y against its index (0, 1, 2, …): the median of all
 * pairwise slopes. Robust to up to ~29% outliers, which is why it is used for
 * the practice-effect estimate instead of OLS. Non-finite y are skipped but keep
 * their index position. Null when fewer than 2 finite points.
 */
export function theilSenSlope(y: readonly number[]): number | null {
  const pts: [number, number][] = [];
  y.forEach((v, i) => {
    if (isFiniteNumber(v)) pts.push([i, v]);
  });
  if (pts.length < 2) return null;
  const slopes: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const [xi, yi] = pts[i] as [number, number];
      const [xj, yj] = pts[j] as [number, number];
      slopes.push((yj - yi) / (xj - xi));
    }
  }
  return median(slopes);
}
