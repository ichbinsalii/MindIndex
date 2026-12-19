import {
  choleskyFactor,
  choleskySolveFactor,
  correlationMatrix,
  designDiagnostics,
  invertSpd,
  mulberry32,
  normalGenerator,
  symmetricEigenvalues,
} from '@/core/statistics';

describe('symmetric eigenvalues (Jacobi)', () => {
  it('matches the analytic 2×2 solution', () => {
    // [[a, b], [b, c]]: λ = (a + c)/2 ± √(((a − c)/2)² + b²)
    const [a, b, c] = [4, 1.5, 1];
    const half = Math.sqrt(((a - c) / 2) ** 2 + b * b);
    const eig = symmetricEigenvalues([[a, b], [b, c]])!;
    expect(eig[0]).toBeCloseTo((a + c) / 2 - half, 12);
    expect(eig[1]).toBeCloseTo((a + c) / 2 + half, 12);
  });

  it('recovers the spectrum of Q D Qᵀ (rotated diagonal)', () => {
    const d = [0.5, 2, 7];
    const th = 0.7;
    const ph = -1.1;
    // Q = R_z(th) · R_x(ph), orthogonal.
    const Rz = [[Math.cos(th), -Math.sin(th), 0], [Math.sin(th), Math.cos(th), 0], [0, 0, 1]];
    const Rx = [[1, 0, 0], [0, Math.cos(ph), -Math.sin(ph)], [0, Math.sin(ph), Math.cos(ph)]];
    const mul = (A: number[][], B: number[][]) => A.map((r) => B[0]!.map((_, j) => r.reduce((s, v, k) => s + v * B[k]![j]!, 0)));
    const Q = mul(Rz, Rx);
    const D = d.map((v, i) => d.map((_, j) => (i === j ? v : 0)));
    const Qt = Q[0]!.map((_, j) => Q.map((r) => r[j]!));
    const A = mul(mul(Q, D), Qt);
    const eig = symmetricEigenvalues(A)!;
    eig.forEach((v, i) => expect(v).toBeCloseTo(d[i]!, 10));
  });

  it('rejects non-square or non-finite input', () => {
    expect(symmetricEigenvalues([[1, 2]])).toBeNull();
    expect(symmetricEigenvalues([[1, NaN], [NaN, 1]])).toBeNull();
    expect(symmetricEigenvalues([])).toBeNull();
  });
});

describe('Cholesky and SPD inverse', () => {
  it('solves and inverts a known SPD matrix', () => {
    const A = [[4, 2, 0.6], [2, 5, 1], [0.6, 1, 3]];
    const L = choleskyFactor(A)!;
    const x = choleskySolveFactor(L, [1, 2, 3]);
    A.forEach((row, i) => expect(row.reduce((s, v, j) => s + v * x[j]!, 0)).toBeCloseTo([1, 2, 3][i]!, 12));
    const inv = invertSpd(A)!;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) expect(A[i]!.reduce((s, v, k) => s + v * inv[k]![j]!, 0)).toBeCloseTo(i === j ? 1 : 0, 12);
  });

  it('returns null for a singular matrix', () => {
    expect(choleskyFactor([[1, 1], [1, 1]])).toBeNull();
    expect(invertSpd([[1, 2], [2, 4]])).toBeNull();
  });
});

describe('design diagnostics', () => {
  const normal = normalGenerator(mulberry32(42));
  const n = 400;
  const a = Array.from({ length: n }, () => normal());
  const e = Array.from({ length: n }, () => normal());

  it('VIF = 1/(1 − r²) and κ = √((1 + |r|)/(1 − |r|)) for two columns', () => {
    const b = a.map((v, i) => 0.8 * v + 0.6 * e[i]!);
    const r = correlationMatrix([a, b])![0]![1]!;
    const d = designDiagnostics([a, b])!;
    expect(d.vif[0]).toBeCloseTo(1 / (1 - r * r), 10);
    expect(d.vif[1]).toBeCloseTo(1 / (1 - r * r), 10);
    expect(d.conditionNumber).toBeCloseTo(Math.sqrt((1 + Math.abs(r)) / (1 - Math.abs(r))), 10);
  });

  it('VIF of a column equals 1/(1 − R²) from regressing it on the others (independent check)', () => {
    const b = e;
    const c = a.map((v, i) => 0.5 * v - 0.4 * b[i]! + 0.3 * normal());
    const d = designDiagnostics([a, b, c])!;
    // R² of c on [1, a, b] by normal equations, computed directly.
    const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
    const ca = a.map((v) => v - mean(a));
    const cb = b.map((v) => v - mean(b));
    const cc = c.map((v) => v - mean(c));
    const dot = (u: number[], v: number[]) => u.reduce((s, x, i) => s + x * v[i]!, 0);
    const [saa, sab, sbb, sac, sbc] = [dot(ca, ca), dot(ca, cb), dot(cb, cb), dot(ca, cc), dot(cb, cc)];
    const det = saa * sbb - sab * sab;
    const g1 = (sbb * sac - sab * sbc) / det;
    const g2 = (saa * sbc - sab * sac) / det;
    const rss = cc.reduce((s, v, i) => s + (v - g1 * ca[i]! - g2 * cb[i]!) ** 2, 0);
    const r2 = 1 - rss / dot(cc, cc);
    expect(d.vif[2]).toBeCloseTo(1 / (1 - r2), 8);
  });

  it('a duplicated column is singular: κ and VIF are infinite', () => {
    const d = designDiagnostics([a, a.map((v) => 2 * v + 1)])!;
    expect(d.conditionNumber).toBe(Infinity);
    expect(d.vif.every((v) => v === Infinity)).toBe(true);
  });

  it('a single column has VIF 1 and κ 1; a constant column gives null', () => {
    const one = designDiagnostics([a])!;
    expect(one.vif[0]).toBeCloseTo(1, 12);
    expect(one.conditionNumber).toBeCloseTo(1, 12);
    expect(designDiagnostics([a, new Array(n).fill(3)])).toBeNull();
  });
});
