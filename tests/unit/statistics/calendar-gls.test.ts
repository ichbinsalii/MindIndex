import {
  createCalendarAr1Fitter,
  glsAtPhi,
  invertSpd,
  leaveOneDayOut,
  mulberry32,
  normalGenerator,
  simulateCalendarAr1,
} from '@/core/statistics';

/** Dense GLS reference, independent of the transform: β = (XᵀΣ⁻¹X)⁻¹ XᵀΣ⁻¹ y, Σ_ij = φ^|t_i − t_j|. */
function denseGls(X: number[][], t: number[], y: number[], phi: number) {
  const n = t.length;
  const S = t.map((a) => t.map((b) => Math.pow(phi, Math.abs(a - b))));
  const Si = invertSpd(S)!;
  const k = X.length;
  const SiX = X.map((c) => Array.from({ length: n }, (_, i) => Si[i]!.reduce((s, v, j) => s + v * c[j]!, 0)));
  const A = X.map((_, a) => X.map((cb) => SiX[a]!.reduce((s, v, i) => s + v * cb[i]!, 0)));
  const b = SiX.map((c) => c.reduce((s, v, i) => s + v * y[i]!, 0));
  const Ai = invertSpd(A)!;
  const beta = Ai.map((row) => row.reduce((s, v, j) => s + v * b[j]!, 0));
  // RSS = (y − Xβ)ᵀ Σ⁻¹ (y − Xβ)
  const r = y.map((v, i) => v - X.reduce((s, c, j) => s + c[i]! * beta[j]!, 0));
  const rss = r.reduce((s, v, i) => s + v * Si[i]!.reduce((ss, w, j) => ss + w * r[j]!, 0), 0);
  const se = Ai.map((row, j) => Math.sqrt((rss / (n - k)) * row[j]!));
  return { beta, se, rss };
}

function data(n: number, seed: number) {
  const normal = normalGenerator(mulberry32(seed));
  const t: number[] = [];
  let d = 100;
  for (let i = 0; i < n; i++) {
    t.push(d);
    d += 1 + (i % 7 === 3 ? 2 : 0) + (i % 11 === 5 ? 1 : 0); // gaps of 1–4 days
  }
  const x = t.map(() => normal());
  const z = t.map(() => normal());
  const e = simulateCalendarAr1(t, 0.5, 1, normal);
  const y = t.map((_, i) => 1 + 0.4 * x[i]! - 0.2 * z[i]! + e[i]!);
  return { t, X: [t.map(() => 1), t.map((v) => (v - 150) / 50), x, z], y };
}

describe('glsAtPhi', () => {
  it('equals dense GLS with calendar gaps', () => {
    const { t, X, y } = data(60, 1);
    for (const phi of [0, 0.35, 0.8, -0.3]) {
      const a = glsAtPhi(X, t, y, phi)!;
      const b = denseGls(X, t, y, phi);
      a.beta.forEach((v, j) => expect(v).toBeCloseTo(b.beta[j]!, 9));
      a.se.forEach((v, j) => expect(v).toBeCloseTo(b.se[j]!, 9));
      expect(a.rss).toBeCloseTo(b.rss, 8);
    }
  });

  it('agrees with the profile-ML fitter at its estimated φ', () => {
    const { t, X, y } = data(80, 2);
    const fit = createCalendarAr1Fitter(X, t)!(y)!;
    const a = glsAtPhi(X, t, y, fit.phi)!;
    a.beta.forEach((v, j) => expect(v).toBeCloseTo(fit.beta[j]!, 9));
    a.se.forEach((v, j) => expect(v).toBeCloseTo(fit.se[j]!, 9));
  });

  it('is invariant to row order, and dropping a row equals refitting without it', () => {
    const { t, X, y } = data(50, 3);
    const perm = t.map((_, i) => i).reverse();
    const a = glsAtPhi(X, t, y, 0.4)!;
    const b = glsAtPhi(X.map((c) => perm.map((i) => c[i]!)), perm.map((i) => t[i]!), perm.map((i) => y[i]!), 0.4)!;
    a.beta.forEach((v, j) => expect(b.beta[j]).toBeCloseTo(v, 12));
    const keep = t.map((_, i) => i).filter((i) => i !== 17);
    const c = glsAtPhi(X, t, y, 0.4, 17)!;
    const d = glsAtPhi(X.map((col) => keep.map((i) => col[i]!)), keep.map((i) => t[i]!), keep.map((i) => y[i]!), 0.4)!;
    expect(c.n).toBe(49);
    c.beta.forEach((v, j) => expect(d.beta[j]).toBeCloseTo(v, 12));
  });

  it('rejects invalid input', () => {
    const { t, X, y } = data(20, 4);
    expect(glsAtPhi(X, t, y, 1)).toBeNull();
    expect(glsAtPhi(X, [...t.slice(0, 19), t[18]!], y, 0.3)).toBeNull(); // duplicate day
    expect(glsAtPhi(X, t, y.map((v, i) => (i === 3 ? NaN : v)), 0.3)).toBeNull();
    expect(glsAtPhi([...X, X[2]!], t, y, 0.3)).toBeNull(); // singular
  });
});

describe('leaveOneDayOut', () => {
  it('reports β̂_(−i) and DFBETAS consistent with direct refits', () => {
    const { t, X, y } = data(40, 5);
    const loo = leaveOneDayOut(X, t, y, 0.3, 2)!;
    const full = glsAtPhi(X, t, y, 0.3)!;
    for (const i of [0, 13, 39]) {
      const f = glsAtPhi(X, t, y, 0.3, i)!;
      expect(loo.estimates[i]).toBeCloseTo(f.beta[2]!, 12);
      expect(loo.dfbetas[i]).toBeCloseTo((full.beta[2]! - f.beta[2]!) / f.se[2]!, 12);
    }
  });

  it('flags a planted outlier as the most influential day', () => {
    const { t, X, y } = data(60, 6);
    const x = X[2]!;
    const i = 30;
    x[i] = 8;
    y[i] = y[i]! - 10;
    const loo = leaveOneDayOut(X, t, y, 0.3, 2)!;
    const abs = loo.dfbetas.map(Math.abs);
    expect(abs.indexOf(Math.max(...abs))).toBe(i);
    expect(abs[i]).toBeGreaterThan(1);
  });
});
