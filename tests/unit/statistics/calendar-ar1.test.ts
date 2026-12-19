import { describe, expect, it } from '@jest/globals';

import {
  createCalendarAr1Fitter,
  fitCalendarAr1Regression,
  mulberry32,
  normalGenerator,
  simulateCalendarAr1,
} from '@/core/statistics';

/** Dense GLS by explicit Σ⁻¹ (Gauss–Jordan), independent of the gap transform. */
function denseGls(y: number[], X: number[][], t: number[], phi: number): number[] {
  const n = y.length;
  const k = X.length;
  const S = t.map((ti) => t.map((tj) => Math.pow(phi, Math.abs(ti - tj))));
  const inv = t.map((_, i) => t.map((__, j) => (i === j ? 1 : 0)));
  const A = S.map((r) => [...r]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    [A[c], A[p]] = [A[p]!, A[c]!];
    [inv[c], inv[p]] = [inv[p]!, inv[c]!];
    const d = A[c]![c]!;
    for (let j = 0; j < n; j++) {
      A[c]![j]! /= d;
      inv[c]![j]! /= d;
    }
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r]![c]!;
      for (let j = 0; j < n; j++) {
        A[r]![j]! -= f * A[c]![j]!;
        inv[r]![j]! -= f * inv[c]![j]!;
      }
    }
  }
  const quad = (a: number[], b: number[]) => {
    let s = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += a[i]! * inv[i]![j]! * b[j]!;
    return s;
  };
  const M = X.map((a) => X.map((b) => quad(a, b)));
  const v = X.map((a) => quad(a, y));
  // Solve the k×k system (k ≤ 3) by Cramer's rule for k = 2.
  expect(k).toBe(2);
  const det = M[0]![0]! * M[1]![1]! - M[0]![1]! * M[1]![0]!;
  return [(v[0]! * M[1]![1]! - M[0]![1]! * v[1]!) / det, (M[0]![0]! * v[1]! - M[1]![0]! * v[0]!) / det];
}

describe('calendar AR(1) GLS', () => {
  const t = [0, 1, 2, 4, 5, 8, 9, 10, 13, 14, 15, 16];
  const x = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8];
  const y = x.map((v, i) => 0.5 * v + Math.sin(i));
  const ones = t.map(() => 1);

  it('matches dense GLS with Σ = φ^|Δt| at the selected φ, gaps included', () => {
    for (const phi of [0, 0.4, 0.8, -0.3]) {
      const fit = fitCalendarAr1Regression(y, [ones, x], t, { phiMin: phi, phiMax: phi + 1e-3, gridStep: 1 })!;
      // The grid is {φ, φ + 0.001}; compare with dense GLS at whichever point was selected.
      expect(Math.abs(fit.phi - phi)).toBeLessThanOrEqual(1e-3 + 1e-12);
      const dense = denseGls(y, [ones, x], t, fit.phi);
      expect(fit.beta[0]).toBeCloseTo(dense[0]!, 8);
      expect(fit.beta[1]).toBeCloseTo(dense[1]!, 8);
    }
  });

  it('does not depend on the order of the rows', () => {
    const perm = t.map((_, i) => (i * 5) % t.length);
    const a = fitCalendarAr1Regression(y, [ones, x], t)!;
    const b = fitCalendarAr1Regression(perm.map((i) => y[i]!), [ones, perm.map((i) => x[i]!)], perm.map((i) => t[i]!))!;
    expect(b.phi).toBe(a.phi);
    expect(b.beta[1]).toBeCloseTo(a.beta[1]!, 10);
    expect(b.se[1]).toBeCloseTo(a.se[1]!, 10);
  });

  it('recovers φ, the slope and the marginal variance from a long gapped series', () => {
    const normal = normalGenerator(mulberry32(42));
    const days: number[] = [];
    for (let d = 0; days.length < 1500; d++) if (d % 7 !== 3) days.push(d);
    const e = simulateCalendarAr1(days, 0.6, 2, normal);
    const xs = days.map(() => normal());
    const ys = xs.map((v, i) => 1 + 0.3 * v + e[i]!);
    const fit = fitCalendarAr1Regression(ys, [days.map(() => 1), xs], days)!;
    expect(Math.abs(fit.phi - 0.6)).toBeLessThan(0.05);
    expect(Math.abs(fit.beta[1]! - 0.3)).toBeLessThan(4 * fit.se[1]!);
    expect(fit.sigma2).toBeGreaterThan(3.4);
    expect(fit.sigma2).toBeLessThan(4.6);
    expect(fit.atBound).toBe(false);
  });

  it('reuses one fitter for many outcomes with the same result as single fits', () => {
    const fitter = createCalendarAr1Fitter([ones, x], t)!;
    const y2 = y.map((v, i) => v + (i % 3));
    expect(fitter(y2)).toEqual(fitCalendarAr1Regression(y2, [ones, x], t));
  });

  it('rejects invalid input', () => {
    expect(fitCalendarAr1Regression(y, [ones, x], t.map((d, i) => (i === 3 ? t[2]! : d)))).toBeNull();
    expect(fitCalendarAr1Regression(y.slice(0, 4), [ones.slice(0, 4), x.slice(0, 4)], t.slice(0, 4))).toBeNull();
    expect(fitCalendarAr1Regression(y, [ones, ones], t)).toBeNull(); // singular design
    expect(fitCalendarAr1Regression([...y.slice(0, 11), Number.NaN], [ones, x], t)).toBeNull();
  });
});

describe('simulateCalendarAr1', () => {
  it('has autocorrelation φ^Δ at calendar lags and the requested marginal SD', () => {
    const days = Array.from({ length: 20000 }, (_, i) => i);
    const e = simulateCalendarAr1(days, 0.5, 1.5, normalGenerator(mulberry32(7)));
    const corr = (lag: number) => {
      let s = 0;
      let ss = 0;
      for (let i = 0; i + lag < e.length; i++) {
        s += e[i]! * e[i + lag]!;
        ss += e[i]! * e[i]!;
      }
      return s / ss;
    };
    expect(corr(1)).toBeCloseTo(0.5, 1);
    expect(corr(2)).toBeCloseTo(0.25, 1);
    const sd = Math.sqrt(e.reduce((a, v) => a + v * v, 0) / e.length);
    expect(sd).toBeCloseTo(1.5, 1);
  });
  it('returns values in input order and is deterministic', () => {
    const days = [5, 1, 3, 2];
    const a = simulateCalendarAr1(days, 0.7, 1, normalGenerator(mulberry32(1)));
    const b = simulateCalendarAr1(days, 0.7, 1, normalGenerator(mulberry32(1)));
    expect(a).toEqual(b);
    expect(a).toHaveLength(4);
  });
});
