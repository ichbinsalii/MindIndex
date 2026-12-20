/**
 * Candidate W primitives (docs/STATISTICAL_ENGINE_PHASE3_1.md §2) against independent references:
 * a numpy fixture built from the dense AR(1) correlation matrix and its inverse Cholesky factor
 * (scripts/validation/calendar_wild_reference.py), dense hat-matrix identities, and exact
 * reconstruction properties.
 */
import {
  calendarWildTest,
  createCalendarWildFitter,
  hc3Covariance,
  mulberry32,
  normalGenerator,
  partialLeverage,
  unwhiten,
  whiten,
  whiteningCoefficients,
  wildBootstrapSample,
} from '@/core/statistics';

import ref from './fixtures/calendar-wild-reference.json';

const close = (a: readonly number[], b: readonly number[], tol: number) => {
  expect(a.length).toBe(b.length);
  a.forEach((v, i) => expect(Math.abs(v - (b[i] as number))).toBeLessThan(tol));
};

const design = () => {
  const n = ref.days.length;
  return [new Array<number>(n).fill(1), ref.days.map(Number), ref.x, ref.c];
};

describe('calendar whitening', () => {
  it('matches the inverse Cholesky factor of the dense AR(1) correlation matrix (numpy), with gaps', () => {
    for (const c of ref.cases) {
      const wc = whiteningCoefficients(ref.days, c.phi)!;
      close(whiten(ref.x, wc.a, wc.root), c.whitened_first_col_x, 1e-10);
    }
  });

  it('reconstructs exactly with the actual gaps (unwhiten ∘ whiten = identity)', () => {
    const wc = whiteningCoefficients(ref.days, 0.83)!;
    close(unwhiten(whiten(ref.y, wc.a, wc.root), wc.a, wc.root), ref.y, 1e-10);
    close(whiten(unwhiten(ref.y, wc.a, wc.root), wc.a, wc.root), ref.y, 1e-10);
  });

  it('rejects unsorted or duplicated days and |φ| ≥ 1', () => {
    expect(whiteningCoefficients([0, 2, 1], 0.5)).toBeNull();
    expect(whiteningCoefficients([0, 1, 1], 0.5)).toBeNull();
    expect(whiteningCoefficients([0, 1, 2], 1)).toBeNull();
  });
});

describe('GLS, leverage and HC3', () => {
  it('fixed-φ fit matches the numpy reference: β, residuals, leverages, HC3 variance, profile log-likelihood', () => {
    for (const c of ref.cases) {
      const fitter = createCalendarWildFitter(design(), ref.days, 2, { phiMin: c.phi, phiMax: c.phi })!;
      const f = fitter.fit(ref.y)!;
      close(f.beta, c.beta, 1e-9);
      close(f.residuals, c.residuals, 1e-9);
      close(Array.from(fitter.leverageAt(f.grid)), c.leverage, 1e-9);
      expect(f.hc3Var!).toBeCloseTo((c.hc3[2] as number[])[2] as number, 10);
      expect(f.logLik).toBeCloseTo(c.profileLogLik, 9);
    }
  });

  it('hc3Covariance reproduces the full numpy HC3 matrix and the hat diagonal sums to k', () => {
    for (const c of ref.cases) {
      const wc = whiteningCoefficients(ref.days, c.phi)!;
      const Z = design().map((col) => whiten(col, wc.a, wc.root));
      const out = hc3Covariance(Z, c.residuals)!;
      out.cov.forEach((row, a) => close(row, c.hc3[a] as number[], 1e-10));
      expect(out.leverage.reduce((s, v) => s + v, 0)).toBeCloseTo(4, 10);
    }
  });

  it('partial leverage matches numpy and satisfies h_full = h_nuisance + λ (hat-matrix identity)', () => {
    const X = design();
    const lam = partialLeverage(ref.x, [X[0]!, X[1]!, X[3]!])!;
    close(lam, ref.cases[0]!.partialLeverage, 1e-10);
    const zeros = new Array<number>(ref.x.length).fill(0);
    const hFull = hc3Covariance(X, zeros)!.leverage;
    const hNuis = hc3Covariance([X[0]!, X[1]!, X[3]!], zeros)!.leverage;
    hFull.forEach((h, i) => expect(h).toBeCloseTo((hNuis[i] as number) + (lam[i] as number), 10));
    expect(lam.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
    expect(partialLeverage(X[1]!.map((v) => 2 * v + 1), [X[0]!, X[1]!])).toBeNull();
  });

  it('profile φ is the grid maximizer of the exact likelihood (brute force over single-point fits)', () => {
    const fitter = createCalendarWildFitter(design(), ref.days, 2, { phiMin: -0.5, phiMax: 0.9, gridStep: 0.05 })!;
    const f = fitter.fit(ref.y)!;
    let best = { phi: NaN, ll: -Infinity };
    for (let s = 0; s <= 28; s++) {
      const phi = Math.round((-0.5 + 0.05 * s) * 1e9) / 1e9;
      const g = createCalendarWildFitter(design(), ref.days, 2, { phiMin: phi, phiMax: phi })!.fit(ref.y)!;
      if (g.logLik > best.ll) best = { phi, ll: g.logLik };
    }
    expect(f.phi).toBeCloseTo(best.phi, 9);
    expect(f.logLik).toBeCloseTo(best.ll, 9);
  });

  it('HC3 is undefined (null) when one whitened row has leverage 1', () => {
    const X = design();
    // At φ = 0 a raw single-day indicator is a whitened indicator. At φ ≠ 0 whitening spreads it
    // to the next day, except on the last day, which stays a pure indicator at every φ.
    const middle = ref.days.map((_, i) => (i === 7 ? 1 : 0));
    expect(createCalendarWildFitter([...X, middle], ref.days, 2, { phiMin: 0, phiMax: 0 })!.fit(ref.y)!.hc3Var).toBeNull();
    expect(createCalendarWildFitter([...X, middle], ref.days, 2, { phiMin: 0.3, phiMax: 0.3 })!.fit(ref.y)!.hc3Var).not.toBeNull();
    const last = ref.days.map((_, i) => (i === ref.days.length - 1 ? 1 : 0));
    expect(createCalendarWildFitter([...X, last], ref.days, 2, { phiMin: 0.3, phiMax: 0.3 })!.fit(ref.y)!.hc3Var).toBeNull();
  });
});

describe('wild bootstrap', () => {
  it('a bootstrap sample whitens back to v ⊙ e / √(1 − h) at the generating φ (reconstruction with gaps)', () => {
    const fitter = createCalendarWildFitter(design(), ref.days, 2, { phiMin: 0.6, phiMax: 0.6 })!;
    const f = fitter.fit(ref.y)!;
    const lev = fitter.leverageAt(f.grid);
    const coef = fitter.coefficientsAt(f.grid);
    const signs = ref.days.map((_, i) => (i % 3 === 0 ? -1 : 1));
    let i = 0;
    const ys = wildBootstrapSample(f.fitted, f.residuals, lev, coef, () => signs[i++] as number);
    const z = whiten(ys.map((v, j) => v - (f.fitted[j] as number)), coef.a, coef.root);
    close(z, f.residuals.map((e, j) => ((signs[j] as number) * e) / Math.sqrt(1 - (lev[j] as number))), 1e-10);
  });

  const simulate = (n: number, seed: number, beta: number, hetero: boolean) => {
    const normal = normalGenerator(mulberry32(seed));
    const t: number[] = [];
    for (let d = 0; t.length < n; d++) if ((d * 7919 + seed) % 5 !== 0) t.push(d); // ~20% gaps
    const x = t.map(() => normal());
    let u = 0;
    let prev = -1;
    const y = t.map((day, i) => {
      const a = prev < 0 ? 0 : Math.pow(0.4, day - prev);
      const scale = hetero ? Math.exp(0.6 * (x[i] as number)) : 1;
      u = a * u + Math.sqrt(1 - a * a) * scale * normal();
      prev = day;
      return 0.01 * i + beta * (x[i] as number) + u;
    });
    return { t, x, y };
  };

  const runW = (d: ReturnType<typeof simulate>, seed: number, B = 99) => {
    const ones = d.t.map(() => 1);
    const full = createCalendarWildFitter([ones, d.t, d.x], d.t, 2)!;
    const nul = createCalendarWildFitter([ones, d.t], d.t, -1)!;
    return calendarWildTest(full, nul, 2, d.y, { replicates: B, maxFailureShare: 0.05, rngTest: mulberry32(seed), rngInterval: mulberry32(seed + 1) });
  };

  it('is deterministic for a given generator seed and changes with it', () => {
    const d = simulate(80, 3, 0, true);
    const a = runW(d, 11);
    const b = runW(d, 11);
    const c = runW(d, 12);
    expect(a).toEqual(b);
    expect(a.ok && c.ok && a.result.p !== c.result.p).toBe(true);
  });

  it('detects a large slope (p at its floor) and its 95% interval covers the true slope', () => {
    const d = simulate(120, 5, 0.8, true);
    const r = runW(d, 21);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.result.p).toBeCloseTo(1 / 100, 10);
    const half = r.result.interval!.critical95 * r.result.hc3Se;
    expect(Math.abs(r.result.beta - 0.8)).toBeLessThan(half);
  });

  it('keeps a sane rejection rate under heteroskedastic AR(1) innovations with β = 0 (sanity, not validation)', () => {
    let rejections = 0;
    let done = 0;
    for (let s = 0; s < 120; s++) {
      const r = runW(simulate(80, 1000 + s, 0, true), 5000 + s, 99);
      if (!r.ok) continue;
      done++;
      if (r.result.p <= 0.05) rejections++;
    }
    expect(done).toBeGreaterThan(110);
    expect(rejections / done).toBeLessThan(0.13);
  });

  it('refuses HC3-undefined designs instead of producing a statistic', () => {
    const d = simulate(60, 9, 0, false);
    const ones = d.t.map(() => 1);
    const ind = d.t.map((_, i) => (i === d.t.length - 1 ? 1 : 0)); // pure indicator after whitening at every φ
    const full = createCalendarWildFitter([ones, d.t, d.x, ind], d.t, 2)!;
    const nul = createCalendarWildFitter([ones, d.t, ind], d.t, -1)!;
    const r = calendarWildTest(full, nul, 2, d.y, { replicates: 49, maxFailureShare: 0.05, rngTest: mulberry32(1), rngInterval: mulberry32(2) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('hc3_undefined_leverage');
  });
});
