import { describe, expect, it } from '@jest/globals';

import { mulberry32, spearman } from '@/core/statistics';
import {
  bartlettWeight,
  calendarAutocorrelation,
  calendarBlockBootstrap,
  calendarHacSlope,
  calendarShiftTest,
  effectiveSampleSize,
  fixedBTwoSidedP,
  normalTwoSidedP,
  percentileInterval,
  standardizedRanks,
} from '@/core/statistics/dependent';
import { FIXED_B_BARTLETT } from '@/core/statistics/fixed-b-table';

const noise = (seed: number, n: number) => {
  const r = mulberry32(seed);
  return Array.from({ length: n }, () => r() - 0.5);
};

describe('standardizedRanks', () => {
  it('centres and scales average ranks to Σz = 0 and Σz² = n', () => {
    const z = standardizedRanks([3, 1, 2, 2, 10])!;
    expect(z.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 12);
    expect(z.reduce((a, b) => a + b * b, 0)).toBeCloseTo(5, 12);
    expect(z[2]).toBeCloseTo(z[3]!, 12); // tie
    expect(z[1]! < z[2]! && z[2]! < z[0]! && z[0]! < z[4]!).toBe(true);
  });
  it('returns null for constant, short or non-finite input', () => {
    expect(standardizedRanks([2, 2, 2, 2])).toBeNull();
    expect(standardizedRanks([1, 2])).toBeNull();
    expect(standardizedRanks([1, Number.NaN, 3])).toBeNull();
  });
  it('makes Σuv / n equal Spearman ρ', () => {
    const x = noise(1, 40);
    const y = x.map((v, i) => v + noise(2, 40)[i]!);
    const u = standardizedRanks(x)!;
    const v = standardizedRanks(y)!;
    const rho = u.reduce((a, ui, i) => a + ui * v[i]!, 0) / 40;
    expect(rho).toBeCloseTo(spearman(x, y)!, 10);
  });
});

describe('calendarHacSlope', () => {
  it('matches a hand computation (β = 1.5, s = [−0.5, 0, 0.5])', () => {
    const u = [1, 0, -1];
    const v = [1, 1, -2];
    // L = 2: only |Δt| = 1 has weight 0.5, and s₁ = 0, so V = Σs² = 0.5.
    const a = calendarHacSlope(u, v, [0, 1, 2], 2)!;
    expect(a.beta).toBeCloseTo(1.5, 12);
    expect(a.se).toBeCloseTo(Math.sqrt(0.5) / 2, 12);
    // L = 3: |Δt| = 2 gets weight 1/3, so V = 0.5 + 2·(1/3)·(−0.25) = 1/3.
    const b = calendarHacSlope(u, v, [0, 1, 2], 3)!;
    expect(b.se).toBeCloseTo(Math.sqrt(1 / 3) / 2, 12);
    expect(b.t).toBeCloseTo(1.5 / b.se, 12);
    // A calendar gap removes that weight (index-based lags would not).
    const c = calendarHacSlope(u, v, [0, 1, 5], 3)!;
    expect(c.se).toBeCloseTo(Math.sqrt(0.5) / 2, 12);
  });
  it('reduces to the heteroskedasticity-robust form when L ≤ 1', () => {
    const u = standardizedRanks(noise(3, 30))!;
    const v = standardizedRanks(noise(4, 30))!;
    const t = u.map((_, i) => i);
    const beta = u.reduce((a, ui, i) => a + ui * v[i]!, 0) / u.reduce((a, ui) => a + ui * ui, 0);
    const suu = u.reduce((a, ui) => a + ui * ui, 0);
    const robust = Math.sqrt(u.reduce((a, ui, i) => a + (ui * (v[i]! - beta * ui)) ** 2, 0)) / suu;
    expect(calendarHacSlope(u, v, t, 1)!.se).toBeCloseTo(robust, 12);
    expect(calendarHacSlope(u, v, t, 0.5)!.se).toBeCloseTo(robust, 12);
  });
  it('does not depend on the order of the input rows', () => {
    const u = standardizedRanks(noise(5, 25))!;
    const v = standardizedRanks(noise(6, 25))!;
    const t = u.map((_, i) => i * 2 + (i % 3));
    const perm = u.map((_, i) => (i * 7) % 25);
    const a = calendarHacSlope(u, v, t, 6)!;
    const b = calendarHacSlope(perm.map((i) => u[i]!), perm.map((i) => v[i]!), perm.map((i) => t[i]!), 6)!;
    expect(b.se).toBeCloseTo(a.se, 12);
    expect(b.beta).toBeCloseTo(a.beta, 12);
  });
  it('keeps the variance positive for irregular calendars and any bandwidth', () => {
    for (let seed = 0; seed < 100; seed++) {
      const r = mulberry32(seed + 100);
      const n = 15 + Math.floor(r() * 40);
      let day = 0;
      const t = Array.from({ length: n }, () => (day += 1 + Math.floor(r() * 3)));
      const u = standardizedRanks(noise(seed, n))!;
      const v = standardizedRanks(noise(seed + 1000, n))!;
      for (const L of [1.5, 4, 10, 40, 400]) {
        const h = calendarHacSlope(u, v, t, L);
        expect(h).not.toBeNull();
        expect(h!.se).toBeGreaterThan(0);
      }
    }
  });
  it('rejects invalid input', () => {
    expect(calendarHacSlope([1, 2], [1, 2], [0, 1], 2)).toBeNull();
    expect(calendarHacSlope([1, 0, -1], [1, 0, -1], [0, 1, 2], 0)).toBeNull();
    expect(calendarHacSlope([0, 0, 0], [1, 0, -1], [0, 1, 2], 2)).toBeNull();
  });
  it('uses the triangular kernel', () => {
    expect(bartlettWeight(0)).toBe(1);
    expect(bartlettWeight(0.25)).toBe(0.75);
    expect(bartlettWeight(1)).toBe(0);
    expect(bartlettWeight(3)).toBe(0);
  });
});

describe('fixed-b critical values', () => {
  it('has quantiles increasing in probability and in b', () => {
    const { b, probs, quantiles } = FIXED_B_BARTLETT;
    expect(quantiles.length).toBe(probs.length);
    quantiles.forEach((row, i) => {
      expect(row.length).toBe(b.length);
      row.forEach((q, k) => {
        if (k > 0) expect(q).toBeGreaterThan(row[k - 1]!);
        if (i > 0) expect(q).toBeGreaterThan(quantiles[i - 1]![k]!);
      });
    });
    // Small b approaches (and exceeds, at N = 200 with ranks) the normal value 1.96.
    const i95 = probs.indexOf(0.95);
    expect(quantiles[i95]![0]).toBeGreaterThan(1.96);
    expect(quantiles[i95]![0]).toBeLessThan(2.2);
  });
  it('returns p = α at the tabulated quantiles and decreases with |t|', () => {
    const { b, probs, quantiles } = FIXED_B_BARTLETT;
    const i95 = probs.indexOf(0.95);
    const i90 = probs.indexOf(0.9);
    b.forEach((bk, k) => {
      expect(fixedBTwoSidedP(quantiles[i95]![k]!, bk)).toBeCloseTo(0.05, 10);
      expect(fixedBTwoSidedP(quantiles[i90]![k]!, bk)).toBeCloseTo(0.1, 10);
    });
    let prev = 1.0000001;
    for (let x = 0; x <= 8; x += 0.05) {
      const p = fixedBTwoSidedP(x, 0.2)!;
      expect(p).toBeLessThanOrEqual(prev);
      prev = p;
    }
    expect(fixedBTwoSidedP(0, 0.2)).toBe(1);
    expect(fixedBTwoSidedP(50, 0.2)).toBeCloseTo(0.001, 10);
  });
  it('gives larger p-values for larger b at the same |t|', () => {
    expect(fixedBTwoSidedP(2.3, 0.5)!).toBeGreaterThan(fixedBTwoSidedP(2.3, 0.1)!);
    expect(fixedBTwoSidedP(2.3, 0.25)!).toBeGreaterThan(fixedBTwoSidedP(2.3, 0.2)!);
  });
  it('refuses b outside the table', () => {
    expect(fixedBTwoSidedP(2, 0.01)).toBeNull();
    expect(fixedBTwoSidedP(2, 0.6)).toBeNull();
    expect(fixedBTwoSidedP(Number.NaN, 0.2)).toBeNull();
  });
  it('normal p-values', () => {
    expect(normalTwoSidedP(1.959964)).toBeCloseTo(0.05, 5);
    expect(normalTwoSidedP(0)).toBeCloseTo(1, 10);
  });
});

describe('calendarBlockBootstrap', () => {
  const t = [0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19];
  const values = noise(7, t.length);
  const mean = (rows: number[]) => rows.reduce((a, r) => a + values[r]!, 0) / rows.length;

  it('is deterministic for a seed and changes with the seed', () => {
    const a = calendarBlockBootstrap(t, 4, 50, 123, (rows) => mean(rows))!;
    const b = calendarBlockBootstrap(t, 4, 50, 123, (rows) => mean(rows))!;
    const c = calendarBlockBootstrap(t, 4, 50, 124, (rows) => mean(rows))!;
    expect(b.values).toEqual(a.values);
    expect(c.values).not.toEqual(a.values);
    expect(a.blocks).toBe(5); // span 20, blocks of 4
    expect(a.failures).toBe(0);
  });
  it('keeps calendar gaps: new days stay inside the span and a missing day stays missing', () => {
    let calls = 0;
    calendarBlockBootstrap(t, 3, 40, 9, (rows, newT) => {
      calls++;
      expect(newT.every((d) => d >= 0 && d < 20)).toBe(true);
      expect(new Set(newT).size).toBe(newT.length);
      // Each resample has at most as many rows as the span; gaps keep it below the span.
      expect(rows.length).toBeLessThanOrEqual(20);
      return 0;
    });
    expect(calls).toBe(40);
    // One block covering the whole span reproduces the data exactly.
    const whole = calendarBlockBootstrap(t, 20, 5, 1, (rows, newT) => {
      expect(rows).toEqual(t.map((_, i) => i));
      expect(newT).toEqual(t);
      return mean(rows);
    })!;
    expect(new Set(whole.values).size).toBe(1);
  });
  it('counts undefined statistics as failures', () => {
    const r = calendarBlockBootstrap(t, 4, 30, 5, () => null)!;
    expect(r.failures).toBe(30);
    expect(r.values).toEqual([]);
  });
  it('rejects invalid input', () => {
    expect(calendarBlockBootstrap([0, 1, 1, 2], 2, 10, 1, () => 0)).toBeNull();
    expect(calendarBlockBootstrap(t, 25, 10, 1, () => 0)).toBeNull();
    expect(calendarBlockBootstrap(t, 2.5, 10, 1, () => 0)).toBeNull();
  });
  it('percentile intervals use type-7 quantiles', () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1);
    const ci = percentileInterval(v, 0.9)!;
    expect(ci[0]).toBeCloseTo(5.95, 10);
    expect(ci[1]).toBeCloseTo(95.05, 10);
    expect(percentileInterval([], 0.9)).toBeNull();
  });
});

describe('calendarShiftTest', () => {
  const days = Array.from({ length: 60 }, (_, i) => i);
  const x = noise(11, 60);
  const corr = (a: number[], b: number[]) => (a.length < 10 ? null : spearman(a, b));

  it('gives the smallest attainable p for a perfect alignment and counts the shifts', () => {
    const ex = new Map(days.map((d, i) => [d, x[i]!]));
    const ou = new Map(days.map((d, i) => [d, x[i]!]));
    const r = calendarShiftTest(ex, ou, 7, corr)!;
    expect(r.shifts).toBe(60 - 14 + 1);
    expect(r.p).toBeCloseTo(1 / (1 + r.shifts), 12);
    expect(r.observed).toBeCloseTo(1, 12);
  });
  it('gives a p-value in (0, 1] for unrelated series', () => {
    const ex = new Map(days.map((d, i) => [d, x[i]!]));
    const ou = new Map(days.map((d, i) => [d, noise(12, 60)[i]!]));
    const r = calendarShiftTest(ex, ou, 7, corr)!;
    expect(r.p).toBeGreaterThan(0);
    expect(r.p).toBeLessThanOrEqual(1);
  });
  it('returns null without data or a valid minimum shift', () => {
    expect(calendarShiftTest(new Map(), new Map(), 7, corr)).toBeNull();
    expect(calendarShiftTest(new Map([[0, 1]]), new Map([[0, 1]]), 0, corr)).toBeNull();
  });
});

describe('calendar autocorrelation and effective sample size', () => {
  it('pairs only exact calendar lags', () => {
    expect(calendarAutocorrelation([1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5], 1)).toBeCloseTo(1, 12);
    // A gap at day 3 leaves 4 lag-1 pairs, fewer than the default minimum of 5.
    expect(calendarAutocorrelation([1, 2, 3, 5, 6, 7], [0, 1, 2, 4, 5, 6], 1)).toBeNull();
  });
  it('is close to n for independent series and much smaller for two smooth series', () => {
    const n = 60;
    const t = Array.from({ length: n }, (_, i) => i);
    const a = noise(21, n);
    const b = noise(22, n);
    expect(effectiveSampleSize(a, b, t)!).toBeGreaterThan(0.6 * n);
    expect(effectiveSampleSize(a, b, t)!).toBeLessThanOrEqual(n);
    const sa = t.map((d) => Math.sin(d / 8));
    const sb = t.map((d) => Math.cos(d / 9));
    expect(effectiveSampleSize(sa, sb, t)!).toBeLessThan(0.3 * n);
    expect(effectiveSampleSize(sa, sb, t)!).toBeGreaterThanOrEqual(3);
    expect(effectiveSampleSize([1, 2, 3, 4], [1, 2, 3, 4], [0, 1, 2, 3])).toBeNull();
  });
});
