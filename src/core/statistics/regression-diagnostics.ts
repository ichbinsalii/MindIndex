/**
 * Small dense linear algebra and design diagnostics for the Phase 3 multivariable prototype
 * (docs/STATISTICAL_ENGINE_PHASE3.md §6). Pure TypeScript, no dependency. Nothing in production
 * calls it.
 *
 * Diagnostics are computed on the untransformed design, as is usual for OLS diagnostics:
 * - VIF_j = (R⁻¹)_jj, with R the correlation matrix of the non-intercept columns;
 * - κ = √(λ_max / λ_min) of R (the condition number of the standardized design).
 */
import { isFiniteNumber } from './descriptive';

/** Lower Cholesky factor of a symmetric matrix; null unless positive definite (pivot > tol). */
export function choleskyFactor(A: readonly (readonly number[])[], tol = 1e-10): number[][] | null {
  const k = A.length;
  const L: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  for (let i = 0; i < k; i++) {
    const Li = L[i] as number[];
    for (let j = 0; j <= i; j++) {
      const Lj = L[j] as number[];
      let s = (A[i] as readonly number[])[j] as number;
      for (let m = 0; m < j; m++) s -= (Li[m] as number) * (Lj[m] as number);
      if (i === j) {
        if (!(s > tol)) return null;
        Li[i] = Math.sqrt(s);
      } else {
        Li[j] = s / (Lj[j] as number);
      }
    }
  }
  return L;
}

/** Solves (L Lᵀ) x = b. */
export function choleskySolveFactor(L: readonly (readonly number[])[], b: readonly number[]): number[] {
  const k = b.length;
  const y = new Array<number>(k).fill(0);
  for (let i = 0; i < k; i++) {
    const Li = L[i] as readonly number[];
    let s = b[i] as number;
    for (let m = 0; m < i; m++) s -= (Li[m] as number) * (y[m] as number);
    y[i] = s / (Li[i] as number);
  }
  const x = new Array<number>(k).fill(0);
  for (let i = k - 1; i >= 0; i--) {
    let s = y[i] as number;
    for (let m = i + 1; m < k; m++) s -= ((L[m] as readonly number[])[i] as number) * (x[m] as number);
    x[i] = s / ((L[i] as readonly number[])[i] as number);
  }
  return x;
}

/** Inverse of a symmetric positive definite matrix; null if not positive definite. */
export function invertSpd(A: readonly (readonly number[])[]): number[][] | null {
  const L = choleskyFactor(A, 1e-14);
  if (!L) return null;
  const k = A.length;
  const inv = Array.from({ length: k }, (_, j) => {
    const e = new Array<number>(k).fill(0);
    e[j] = 1;
    return choleskySolveFactor(L, e);
  });
  // Columns of the inverse; symmetric, so rows equal columns.
  return inv;
}

/**
 * Eigenvalues of a real symmetric matrix by cyclic Jacobi rotations, ascending. Suitable for the
 * small matrices here (k ≤ 20). Null for invalid input or no convergence.
 */
export function symmetricEigenvalues(A: readonly (readonly number[])[], maxSweeps = 100): number[] | null {
  const k = A.length;
  if (k === 0 || A.some((r) => r.length !== k || !r.every(isFiniteNumber))) return null;
  const a = A.map((r) => [...r]);
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let off = 0;
    for (let p = 0; p < k; p++) for (let q = p + 1; q < k; q++) off += ((a[p] as number[])[q] as number) ** 2;
    if (off < 1e-24) return a.map((r, i) => r[i] as number).sort((x, y) => x - y);
    for (let p = 0; p < k; p++) {
      for (let q = p + 1; q < k; q++) {
        const ap = a[p] as number[];
        const aq = a[q] as number[];
        const apq = ap[q] as number;
        if (Math.abs(apq) < 1e-300) continue;
        const theta = ((aq[q] as number) - (ap[p] as number)) / (2 * apq);
        const tt = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(tt * tt + 1);
        const s = tt * c;
        for (let r = 0; r < k; r++) {
          const ar = a[r] as number[];
          const arp = ar[p] as number;
          const arq = ar[q] as number;
          ar[p] = c * arp - s * arq;
          ar[q] = s * arp + c * arq;
        }
        for (let r = 0; r < k; r++) {
          const apr = ap[r] as number;
          const aqr = aq[r] as number;
          ap[r] = c * apr - s * aqr;
          aq[r] = s * apr + c * aqr;
        }
      }
    }
  }
  return null;
}

/** Correlation matrix of columns; null if a column is constant or values are non-finite. */
export function correlationMatrix(columns: readonly (readonly number[])[]): number[][] | null {
  const k = columns.length;
  const n = columns[0]?.length ?? 0;
  if (k === 0 || n < 2 || columns.some((c) => c.length !== n || !c.every(isFiniteNumber))) return null;
  const z = columns.map((c) => {
    const m = c.reduce((s, v) => s + v, 0) / n;
    const ss = c.reduce((s, v) => s + (v - m) ** 2, 0);
    if (!(ss > 1e-300)) return null;
    const sd = Math.sqrt(ss);
    return c.map((v) => (v - m) / sd);
  });
  if (z.some((c) => c === null)) return null;
  const zs = z as number[][];
  return zs.map((a) =>
    zs.map((b) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += (a[i] as number) * (b[i] as number);
      return s;
    }),
  );
}

export interface DesignDiagnostics {
  /** One VIF per column, in input order; Infinity when the correlation matrix is singular. */
  vif: number[];
  /** Condition number of the standardized design; Infinity when singular. */
  conditionNumber: number;
}

/**
 * VIF and standardized condition number of the non-intercept columns. Null if any column is
 * constant or non-finite (zero variance is a separate refusal). A single column has VIF 1, κ 1.
 */
export function designDiagnostics(columns: readonly (readonly number[])[]): DesignDiagnostics | null {
  const R = correlationMatrix(columns);
  if (!R) return null;
  const eig = symmetricEigenvalues(R);
  if (!eig) return null;
  const lo = eig[0] as number;
  const hi = eig[eig.length - 1] as number;
  const conditionNumber = lo > 1e-12 * Math.max(1, hi) ? Math.sqrt(hi / lo) : Infinity;
  const inv = conditionNumber === Infinity ? null : invertSpd(R);
  const vif = R.map((_, j) => (inv ? Math.max(1, (inv[j] as number[])[j] as number) : Infinity));
  return { vif, conditionNumber };
}
