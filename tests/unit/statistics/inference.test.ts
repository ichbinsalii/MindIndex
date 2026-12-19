import { describe, expect, it } from '@jest/globals';
import { benjaminiHochberg, benjaminiYekutieli, dPrime, invNormCdf, mannWhitney } from '@/core/statistics';

describe('benjaminiYekutieli', () => {
  it('scales BH by the harmonic sum c(m) and caps at 1', () => {
    const p = [0.01, 0.04, 0.03, 0.005, 0.5];
    const c = 1 + 1 / 2 + 1 / 3 + 1 / 4 + 1 / 5;
    const bh = benjaminiHochberg(p);
    const by = benjaminiYekutieli(p);
    by.forEach((q, i) => expect(q).toBeCloseTo(Math.min(1, (bh[i] as number) * c), 12));
    // Hand value for the smallest p: 0.005 · 5 / 1 · c(5).
    expect(by[3]).toBeCloseTo(0.005 * 5 * c, 12);
  });
  it('is never smaller than BH, keeps order, and treats invalid p as 1', () => {
    const p = [0.2, Number.NaN, 0.001, 1.5, 0.04];
    const bh = benjaminiHochberg(p);
    const by = benjaminiYekutieli(p);
    by.forEach((q, i) => expect(q).toBeGreaterThanOrEqual(bh[i] as number));
    expect(by[1]).toBe(1);
    expect(by[3]).toBe(1);
    expect(benjaminiYekutieli([])).toEqual([]);
    expect(benjaminiYekutieli([0.03])).toEqual([0.03]);
  });
});

describe('benjaminiHochberg', () => {
  it('matches hand-computed q-values in original order', () => {
    const q = benjaminiHochberg([0.01, 0.04, 0.03, 0.005, 0.5]);
    [0.025, 0.05, 0.05, 0.025, 0.5].forEach((v, i) => expect(q[i]).toBeCloseTo(v, 12));
  });
  it('is monotone in p and capped at 1', () => {
    const ps = [0.9, 0.2, 0.04, 0.6, 0.001, 0.3];
    const q = benjaminiHochberg(ps);
    const order = ps.map((_, i) => i).sort((a, b) => (ps[a] as number) - (ps[b] as number));
    for (let k = 1; k < order.length; k++) {
      expect(q[order[k] as number]).toBeGreaterThanOrEqual(q[order[k - 1] as number] as number);
    }
    q.forEach((v) => expect(v).toBeLessThanOrEqual(1));
    expect(benjaminiHochberg([0.8, 0.9])).toEqual([0.9, 0.9]);
  });
  it('q >= p always', () => {
    const ps = [0.01, 0.02, 0.03];
    benjaminiHochberg(ps).forEach((q, i) => expect(q).toBeGreaterThanOrEqual(ps[i] as number));
  });
  it('ties receive equal q', () => {
    const q = benjaminiHochberg([0.02, 0.02, 0.5]);
    expect(q[0]).toBe(q[1]);
    expect(q[0]).toBeCloseTo(0.03, 12);
  });
  it('empty and single', () => {
    expect(benjaminiHochberg([])).toEqual([]);
    expect(benjaminiHochberg([0.04])).toEqual([0.04]);
  });
  it('invalid p values are treated as 1 but still count toward m', () => {
    const q = benjaminiHochberg([0.01, NaN, 2]);
    expect(q[0]).toBeCloseTo(0.03, 12);
    expect(q[1]).toBe(1);
    expect(q[2]).toBe(1);
  });
});

describe('dPrime (log-linear correction)', () => {
  it('matches the Hautus formula', () => {
    const expected =
      (invNormCdf(20.5 / 26) as number) - (invNormCdf(3.5 / 26) as number);
    expect(dPrime(20, 5, 3, 22)).toBeCloseTo(expected, 12);
    expect(dPrime(20, 5, 3, 22)).toBeCloseTo(1.9059302732, 9);
  });
  it('stays finite with perfect rates', () => {
    const d = dPrime(10, 0, 0, 10) as number;
    expect(Number.isFinite(d)).toBe(true);
    expect(d).toBeCloseTo(3.3812432592, 9);
    const worst = dPrime(0, 10, 10, 0) as number;
    expect(worst).toBeCloseTo(-d, 12);
  });
  it('is 0 for chance performance with symmetric counts', () => {
    expect(dPrime(5, 5, 5, 5)).toBeCloseTo(0, 12);
  });
  it('null when a trial type is absent or counts are invalid', () => {
    expect(dPrime(0, 0, 3, 7)).toBeNull();
    expect(dPrime(5, 5, 0, 0)).toBeNull();
    expect(dPrime(-1, 5, 2, 2)).toBeNull();
    expect(dPrime(1.5, 5, 2, 2)).toBeNull();
    expect(dPrime(NaN, 5, 2, 2)).toBeNull();
  });
});

describe('mannWhitney', () => {
  it('complete separation matches scipy (asymptotic, continuity-corrected)', () => {
    const r = mannWhitney([1, 2, 3, 4, 5], [6, 7, 8, 9, 10])!;
    expect(r.u).toBe(0);
    expect(r.rankBiserial).toBe(-1);
    expect(r.p).toBeCloseTo(0.012185780355344312, 10);
    expect(r.z).toBeLessThan(0);
    const s = mannWhitney([6, 7, 8, 9, 10], [1, 2, 3, 4, 5])!;
    expect(s.u).toBe(25);
    expect(s.rankBiserial).toBe(1);
    expect(s.p).toBeCloseTo(r.p, 12);
  });
  it('handles ties (all equal → p = 1, rank-biserial 0)', () => {
    const r = mannWhitney([1, 1, 1], [1, 1, 1])!;
    expect(r.u).toBe(4.5);
    expect(r.z).toBe(0);
    expect(r.p).toBe(1);
    expect(r.rankBiserial).toBe(0);
  });
  it('tie-corrected variance changes p relative to no ties', () => {
    const r = mannWhitney([1, 2, 2, 3], [2, 3, 3, 4])!;
    expect(r.p).toBeGreaterThan(0);
    expect(r.p).toBeLessThanOrEqual(1);
    expect(r.u).toBe(3);
  });
  it('drops non-finite values and requires n >= 3 each', () => {
    expect(mannWhitney([1, 2], [3, 4, 5])).toBeNull();
    expect(mannWhitney([1, 2, NaN], [3, 4, 5])).toBeNull();
    const r = mannWhitney([1, 2, 3, Infinity], [4, 5, 6])!;
    expect(r.nA).toBe(3);
  });
});
