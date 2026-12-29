/**
 * Normal and Student-t distribution functions, implemented locally so the
 * scoring engine has no runtime dependency and produces identical results on
 * every JS engine.
 */
import { isFiniteNumber } from './descriptive';

const SQRT_2PI = 2.5066282746310002;

/**
 * Standard normal CDF, Φ(x).
 * Hart (1968) algorithm 5666 as given by West (2005), double precision
 * (~1e-15 absolute). Computes the lower tail directly for x < 0 so very small
 * tail probabilities do not lose precision to 1 − Φ cancellation.
 * Relative error in the far tail is larger, about 1e-8 at worst (docs/KNOWN_ISSUES.md).
 * Returns null for non-finite input.
 */
export function normCdf(x: number): number | null {
  if (!isFiniteNumber(x)) return null;
  const ax = Math.abs(x);
  let tail: number;
  // Beyond 37.5 the tail is no longer a normal double. A cut at 37 zeroed values near 1e-300 and
  // misled the refinement step in invNormCdf.
  if (ax > 37.5) {
    tail = 0;
  } else {
    const e = Math.exp((-ax * ax) / 2);
    if (ax < 7.07106781186547) {
      let num = 3.52624965998911e-2 * ax + 0.700383064443688;
      num = num * ax + 6.37396220353165;
      num = num * ax + 33.912866078383;
      num = num * ax + 112.079291497871;
      num = num * ax + 221.213596169931;
      num = num * ax + 220.206867912376;
      let den = 8.83883476483184e-2 * ax + 1.75566716318264;
      den = den * ax + 16.064177579207;
      den = den * ax + 86.7807322029461;
      den = den * ax + 296.564248779674;
      den = den * ax + 637.333633378831;
      den = den * ax + 793.826512519948;
      den = den * ax + 440.413735824752;
      tail = (e * num) / den;
    } else {
      let b = ax + 0.65;
      b = ax + 4 / b;
      b = ax + 3 / b;
      b = ax + 2 / b;
      b = ax + 1 / b;
      tail = e / b / SQRT_2PI;
    }
  }
  return x > 0 ? 1 - tail : tail;
}

// Acklam's rational approximation coefficients (relative error < 1.15e-9).
const A = [
  -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2,
  -3.066479806614716e1, 2.506628277459239,
] as const;
const B = [
  -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1,
  -1.328068155288572e1,
] as const;
const C = [
  -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734,
  4.374664141464968, 2.938163982698783,
] as const;
const D = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416] as const;
const P_LOW = 0.02425;

function acklamLower(p: number): number {
  // Valid for 0 < p ≤ 0.5.
  if (p < P_LOW) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((C[0] * q + C[1]) * q + C[2]) * q + C[3]) * q + C[4]) * q + C[5]) /
      ((((D[0] * q + D[1]) * q + D[2]) * q + D[3]) * q + 1)
    );
  }
  const q = p - 0.5;
  const r = q * q;
  return (
    ((((((A[0] * r + A[1]) * r + A[2]) * r + A[3]) * r + A[4]) * r + A[5]) * q) /
    (((((B[0] * r + B[1]) * r + B[2]) * r + B[3]) * r + B[4]) * r + 1)
  );
}

/**
 * Inverse standard normal CDF, Φ⁻¹(p), for p in the open interval (0, 1).
 * Acklam's algorithm followed by one Halley refinement step against `normCdf`,
 * giving close to double precision. Uses symmetry for p > 0.5 (1 − p is exact
 * in floating point for p ∈ [0.5, 1]), so the refinement always runs in the
 * accurate lower tail. Returns null for p ∉ (0, 1).
 */
export function invNormCdf(p: number): number | null {
  if (!isFiniteNumber(p) || p <= 0 || p >= 1) return null;
  if (p > 0.5) {
    const v = invNormCdf(1 - p);
    return v === null ? null : -v;
  }
  let x = acklamLower(p);
  const cdf = normCdf(x);
  if (cdf !== null) {
    const e = cdf - p;
    const u = e * SQRT_2PI * Math.exp((x * x) / 2);
    const refined = x - u / (1 + (x * u) / 2);
    if (Number.isFinite(refined)) x = refined;
  }
  return x;
}

const LANCZOS_G = 7;
const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
] as const;

/** ln Γ(z) for z > 0 (Lanczos approximation, g = 7, ~15 significant digits). */
export function lnGamma(z: number): number {
  if (z < 0.5) {
    // Reflection formula keeps accuracy for small arguments.
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
  }
  const zz = z - 1;
  let x: number = LANCZOS[0];
  for (let i = 1; i < LANCZOS_G + 2; i++) x += (LANCZOS[i] as number) / (zz + i);
  const t = zz + LANCZOS_G + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zz + 0.5) * Math.log(t) - t + Math.log(x);
}

/** Continued fraction for the incomplete beta (modified Lentz). */
function betaContinuedFraction(x: number, a: number, b: number): number {
  const MAX_ITER = 500;
  const EPS = 3e-16;
  const FPMIN = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAX_ITER; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

/**
 * Regularized incomplete beta I_x(a, b) for x in [0, 1], a, b > 0.
 * Null for invalid arguments.
 */
export function regularizedIncompleteBeta(x: number, a: number, b: number): number | null {
  if (!isFiniteNumber(x) || !isFiniteNumber(a) || !isFiniteNumber(b)) return null;
  if (a <= 0 || b <= 0 || x < 0 || x > 1) return null;
  if (x === 0) return 0;
  if (x === 1) return 1;
  const lnFront =
    lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x);
  const front = Math.exp(lnFront);
  // The continued fraction converges fastest for x < (a+1)/(a+b+2); use the
  // symmetry I_x(a,b) = 1 − I_{1−x}(b,a) on the other side.
  const result =
    x < (a + 1) / (a + b + 2)
      ? (front * betaContinuedFraction(x, a, b)) / a
      : 1 - (front * betaContinuedFraction(1 - x, b, a)) / b;
  if (!Number.isFinite(result)) return null;
  return Math.min(1, Math.max(0, result));
}

/** Student-t CDF P(T ≤ t) with `df` > 0 degrees of freedom. */
export function studentTCdf(t: number, df: number): number | null {
  if (!isFiniteNumber(t) || !isFiniteNumber(df) || df <= 0) return null;
  const x = df / (df + t * t);
  const ib = regularizedIncompleteBeta(x, df / 2, 0.5);
  if (ib === null) return null;
  const tail = 0.5 * ib;
  return t > 0 ? 1 - tail : tail;
}

/** Two-sided p-value for a Student-t statistic. */
export function studentTTwoSidedP(t: number, df: number): number | null {
  if (!isFiniteNumber(t) || !isFiniteNumber(df) || df <= 0) return null;
  return regularizedIncompleteBeta(df / (df + t * t), df / 2, 0.5);
}

/**
 * Two-sided p-value for H0: ρ = 0 given a sample correlation r over n pairs,
 * using t = r·√((n−2)/(1−r²)) with n − 2 df. Because df/(df + t²) = 1 − r²,
 * p = I_{1−r²}((n−2)/2, 1/2), which avoids dividing by (1 − r²) at |r| = 1.
 * For Spearman's rho this is the usual large-sample approximation, not exact.
 * Null when n < 3 or r is not a valid correlation.
 */
export function correlationPValue(r: number, n: number): number | null {
  if (!isFiniteNumber(r) || !isFiniteNumber(n) || n < 3 || Math.abs(r) > 1) return null;
  const df = Math.floor(n) - 2;
  if (df < 1) return null;
  return regularizedIncompleteBeta(1 - r * r, df / 2, 0.5);
}
