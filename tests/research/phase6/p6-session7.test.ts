/**
 * Phase 6 session 7: the corrected inversion of the randomization test, and agreement of the TypeScript estimators with the Python
 * calculations (docs/phase6/A4_DESIGN_SPEC_v0.4.md). Deterministic inputs only, no simulated person and no p6 seed.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { assignmentEffect, coveredAtLeast, forwardFilter, redrawAcceptance, statedDirection, type EffectResult, type Interval } from '../../helpers/p6/randomizedPrimary';

const trend = (days: readonly number[]) => [days.map(() => 1), days.map((d) => Math.log(1 + d)), days.map((d) => d / 100)];
const bits = (k: number, n: number) => Uint8Array.from({ length: n }, (_, i) => (k >> i) & 1);
const has = (region: readonly Interval[], x: number) => region.some(([lo, hi]) => lo <= x && x <= hi);

/** Compares the region with the test of y − τ·a itself, between and beyond all limits and on a grid. */
function checkRegion(y: readonly number[], a: Uint8Array, days: readonly number[], psi: number, q: number, reds: readonly Uint8Array[], alpha: number): EffectResult {
  const Z = trend(days);
  const f = forwardFilter(days, psi, q);
  const r = assignmentEffect(y, a, Z, f, reds, alpha);
  if (!Number.isFinite(r.est)) return r;
  const limits = r.region.flat().filter(Number.isFinite);
  // The step grows with the limit: a limit of size 1,000 comes from a redraw whose weight almost equals that of the data.
  const step = (v: number) => 1e-6 * Math.max(1, Math.abs(v));
  const taus = [...limits.flatMap((v) => [v - step(v), v + step(v)]), ...Array.from({ length: 41 }, (_, i) => r.est + (i - 20) * 0.37), -1e4, 1e4];
  for (const tau of taus) {
    if (limits.some((v) => Math.abs(v - tau) < 0.9 * step(v))) continue;
    const p = assignmentEffect(y.map((v, i) => v - tau * (a[i] as number)), a, Z, f, reds, alpha).p;
    if (p > alpha !== has(r.region, tau)) throw new Error(`tau ${tau}: p ${p}, region ${JSON.stringify(r.region)}`);
  }
  // The decision about 0 is the test's own.
  if (limits.every((v) => Math.abs(v) > 1e-9)) expect(has(r.region, 0)).toBe(r.p > alpha);
  expect(has(r.region, r.est)).toBe(true);
  return r;
}

describe('inversion of the randomization test', () => {
  it('one redraw: interval, two half-lines, half-line, whole line', () => {
    expect(redrawAcceptance(1, 1, 0.5, 0)).toEqual([[0.5, 1.5]]);
    expect(redrawAcceptance(1, 1, 0.5, 2)).toEqual([[-Infinity, -0.5], [0.5, Infinity]]);
    expect(redrawAcceptance(1, 1, 0.5, 1)).toEqual([[0.75, Infinity]]);
    expect(redrawAcceptance(1, 1, 2, 1)).toEqual([[-Infinity, 1.5]]);
    expect(redrawAcceptance(1, 1, 0.5, -1)).toEqual([[0.25, Infinity]]);
    expect(redrawAcceptance(1, 1, 1, 1)).toEqual([[-Infinity, Infinity]]);
    expect(redrawAcceptance(1, 1, -1, -1)).toEqual([[-Infinity, Infinity]]);
    // Direct check of the defining inequality for many values.
    for (const [ub, wb] of [[0.5, 0], [0.5, 2], [0.5, 1], [2, 1], [0.5, -1], [-3, -1.5], [0.2, -4], [1, 0.3]] as const)
      for (let t = -8; t <= 8; t += 0.0937) expect(has(redrawAcceptance(1, 1, ub, wb), t)).toBe(Math.abs(ub - t * wb) >= Math.abs(1 - t));
  });

  it('counts closed sets, including touching limits and gaps', () => {
    expect(coveredAtLeast([[0, 2], [1, 3], [2, 4]], 2)).toEqual([[1, 3]]);
    expect(coveredAtLeast([[0, 1], [1, 2]], 2)).toEqual([[1, 1]]);
    expect(coveredAtLeast([[-Infinity, 0], [2, Infinity], [-1, 5]], 2)).toEqual([[-1, 0], [2, 5]]);
    expect(coveredAtLeast([[-Infinity, Infinity], [0, 1]], 1)).toEqual([[-Infinity, Infinity]]);
    expect(coveredAtLeast([[0, 1]], 2)).toEqual([]);
  });

  it('counterexample of review S6 (D1): p = 0.05, so 0 is outside', () => {
    const days = Array.from({ length: 10 }, (_, i) => i + 1);
    const a = Uint8Array.from([0, 1, 1, 0, 0, 0, 0, 0, 0, 0]);
    const y = days.map((d, i) => (a[i] as number) + Math.sin(d));
    const reds = Array.from({ length: 999 }, (_, k) => bits(k + 1, 10));
    const r = checkRegion(y, a, days, 0.8, 0.8, reds, 0.05);
    expect(r.est).toBeCloseTo(1.225752, 6);
    expect(r.p).toBe(0.05);
    // The old code returned −0.002803 here.
    expect(has(r.region, 0)).toBe(false);
    checkRegion(y, a, days, 0.8, 0.8, reds, 0.01);
  });

  it('second counterexample of review S6: the region excludes 0, its hull does not, and no direction is stated', () => {
    const days = Array.from({ length: 10 }, (_, i) => i + 1);
    const a = bits(8, 10);
    const y = days.map((d, i) => (a[i] as number) + 0.5 * Math.sin(d));
    const reds = [15, 2, 3, 4, 5, 6, 7, 9, 12, 13, 14, 24, 25, 26, 27, 28, 29, 32, 33].map((k) => bits(k, 10));
    const r = checkRegion(y, a, days, 0.8, 0.8, reds, 0.05);
    expect(r.est).toBeCloseTo(0.544543, 6);
    expect(r.p).toBe(0.05);
    expect(r.region).toHaveLength(2);
    expect(r.region[0]![0]).toBe(-Infinity);
    expect(r.region[0]![1]).toBeCloseTo(-2.639534, 6);
    expect(r.region[1]![0]).toBeCloseTo(0.108327, 6);
    expect(r.region[1]![1]).toBe(Infinity);
    expect(statedDirection(r, 0.05)).toBe(0);
  });

  it('agrees with the test itself for every assignment of a small design', () => {
    const days = [1, 2, 3, 5, 6, 8, 9];
    const all = Array.from({ length: 128 }, (_, k) => bits(k, 7));
    const reds = all.slice(0, 119);
    let gaps = 0;
    let unbounded = 0;
    let hullOnly = 0;
    for (const [psi, q] of [[0, 0], [0.8, 0.8], [0.95, 0.95]] as const)
      for (let k = 1; k < 127; k++) {
        const a = all[k] as Uint8Array;
        const y = days.map((d, i) => 0.8 * (a[i] as number) + Math.sin(1.7 * d + k));
        const r = checkRegion(y, a, days, psi, q, reds, 0.05);
        if (!Number.isFinite(r.est)) continue;
        if (r.region.length > 1) gaps++;
        if (r.lo === -Infinity || r.hi === Infinity) unbounded++;
        if (r.p <= 0.05 && r.lo <= 0 && r.hi >= 0) {
          hullOnly++;
          expect(statedDirection(r, 0.05)).toBe(0);
        } else expect(statedDirection(r, 0.05)).toBe(r.p <= 0.05 ? Math.sign(r.est) : 0);
      }
    expect(unbounded).toBeGreaterThan(0);
    expect(gaps).toBeGreaterThan(0);
    // Rejecting 0 while the hull contains 0 is correct mathematics; the rule above handles it.
    expect(hullOnly).toBe(4);
  });

  it('refuses a level that the number of redraws cannot reach', () => {
    const days = [1, 2, 3, 4, 5, 6];
    const reds = Array.from({ length: 49 }, (_, k) => bits(k + 1, 6));
    expect(() => assignmentEffect(days, bits(5, 6), trend(days), forwardFilter(days, 0, 0), reds, 0.01)).toThrow(/whole number/);
  });
});

describe('Python and TypeScript evaluate the same estimators', () => {
  interface Case {
    days: number[];
    a: number[];
    y: number[];
    psi: number;
    q: number;
    ols: number;
    fwd: number;
  }
  const cases = JSON.parse(readFileSync(join(__dirname, '../../../docs/validation/phase6-calcs/estimators_s7.json'), 'utf8')) as Case[];

  it.each(cases.map((c, i) => [i, c] as const))('case %i', (_, c) => {
    const a = Uint8Array.from(c.a);
    expect(assignmentEffect(c.y, a, trend(c.days), forwardFilter(c.days, 0, 0), []).est).toBeCloseTo(c.ols, 9);
    expect(assignmentEffect(c.y, a, trend(c.days), forwardFilter(c.days, c.psi, c.q), []).est).toBeCloseTo(c.fwd, 9);
  });
});
