/**
 * Descriptive statistics. Every function ignores non-finite inputs (NaN,
 * ±Infinity) and returns `null` instead of NaN/Infinity when the statistic is
 * undefined for the remaining data. Callers must handle `null` explicitly.
 */

/** Consistency constant that makes MAD estimate the SD under normality (Leys et al., 2013). */
export const MAD_SCALE_FACTOR = 1.4826;

export function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Returns a new array containing only finite numbers, original order preserved. */
export function finiteValues(values: readonly (number | null | undefined)[]): number[] {
  const out: number[] = [];
  for (const v of values) if (isFiniteNumber(v)) out.push(v);
  return out;
}

function sortedFinite(values: readonly number[]): number[] {
  return finiteValues(values).sort((a, b) => a - b);
}

export function sum(values: readonly number[]): number {
  // Kahan summation: cheap, and keeps results bit-stable regardless of input
  // magnitude mix, which matters for reproducibility of stored scores.
  let s = 0;
  let c = 0;
  for (const v of finiteValues(values)) {
    const y = v - c;
    const t = s + y;
    c = t - s - y;
    s = t;
  }
  return s;
}

export function mean(values: readonly number[]): number | null {
  const xs = finiteValues(values);
  if (xs.length === 0) return null;
  const m = sum(xs) / xs.length;
  return Number.isFinite(m) ? m : null;
}

/** Sample standard deviation (n − 1 denominator); null when fewer than 2 values. */
export function sampleSd(values: readonly number[]): number | null {
  const xs = finiteValues(values);
  if (xs.length < 2) return null;
  const m = sum(xs) / xs.length;
  let ss = 0;
  for (const x of xs) ss += (x - m) * (x - m);
  const sd = Math.sqrt(ss / (xs.length - 1));
  return Number.isFinite(sd) ? sd : null;
}

function quantileSorted(xs: readonly number[], p: number): number | null {
  const n = xs.length;
  if (n === 0) return null;
  // Hyndman & Fan type 7 (R / NumPy default): linear interpolation between order statistics.
  const h = (n - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.min(lo + 1, n - 1);
  const a = xs[lo];
  const b = xs[hi];
  if (a === undefined || b === undefined) return null;
  return a + (h - lo) * (b - a);
}

/** Type-7 quantile, p in [0, 1]; null for empty input or invalid p. */
export function quantile(values: readonly number[], p: number): number | null {
  if (!isFiniteNumber(p) || p < 0 || p > 1) return null;
  return quantileSorted(sortedFinite(values), p);
}

export function median(values: readonly number[]): number | null {
  return quantileSorted(sortedFinite(values), 0.5);
}

/** Raw median absolute deviation around the median (no consistency constant). */
export function mad(values: readonly number[]): number | null {
  const xs = finiteValues(values);
  const med = median(xs);
  if (med === null) return null;
  return median(xs.map((x) => Math.abs(x - med)));
}

/** MAD × 1.4826, a robust SD estimate. May be 0 when most values are identical. */
export function scaledMad(values: readonly number[]): number | null {
  const m = mad(values);
  return m === null ? null : m * MAD_SCALE_FACTOR;
}

/**
 * Coefficient of variation = sample SD / mean. Only defined here for a strictly
 * positive mean (the use-case is reaction times); null otherwise, because a CV
 * around a zero or negative mean is not interpretable.
 */
export function coefficientOfVariation(values: readonly number[]): number | null {
  const sd = sampleSd(values);
  const m = mean(values);
  if (sd === null || m === null || m <= 0) return null;
  return sd / m;
}

/** Interquartile range (type-7 quartiles). */
export function iqr(values: readonly number[]): number | null {
  const xs = sortedFinite(values);
  const q1 = quantileSorted(xs, 0.25);
  const q3 = quantileSorted(xs, 0.75);
  if (q1 === null || q3 === null) return null;
  return q3 - q1;
}

/** Round half away from zero to `dp` decimals, normalising −0 to 0. */
export function roundTo(value: number, dp: number): number {
  const f = 10 ** dp;
  const r = (Math.sign(value) * Math.round(Math.abs(value) * f)) / f;
  return r === 0 ? 0 : r;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
