import { describe, expect, it } from '@jest/globals';

import {
  calendarAr1Test,
  fixedBBootstrapTest,
  fixedBIidBootstrap,
  INFERENCE_V2_PARAMETERS,
  INFERENCE_V2_VERSION,
  V2_SELECTED,
  type InferenceInput,
} from '@/core/scoring-engine';
import { FIXED_B_BARTLETT } from '@/core/statistics/fixed-b-table';
import { mulberry32, normalGenerator, simulateCalendarAr1 } from '@/core/statistics';

const FAST = { ...INFERENCE_V2_PARAMETERS, replicates: 199 };

function series(n: number, seed: number, opts: { slope?: number; phi?: number; gapEvery?: number } = {}): InferenceInput {
  const normal = normalGenerator(mulberry32(seed));
  const t: number[] = [];
  let day = 0;
  for (let i = 0; i < n; i++) {
    day += opts.gapEvery && i % opts.gapEvery === 0 ? 2 : 1;
    t.push(day);
  }
  const x = t.map(() => 60 + 20 * normal());
  const e = simulateCalendarAr1(t, opts.phi ?? 0, 1, normal);
  const y = x.map((v, i) => (opts.slope ?? 0) * v + e[i]!);
  return { x, y, t };
}

describe('candidate 1: fixed-b HAC with fixed-dates i.i.d. bootstrap critical values', () => {
  it('is deterministic and reports a p-value, intervals and critical values', () => {
    const input = series(90, 1, { gapEvery: 7 });
    const a = fixedBBootstrapTest(input, FAST);
    expect(fixedBBootstrapTest(input, FAST)).toEqual(a);
    expect(a.status).toBe('ok');
    if (a.status !== 'ok') return;
    expect(a.p).toBeGreaterThan(0);
    expect(a.p).toBeLessThanOrEqual(1);
    expect(a.critical95).toBeGreaterThan(a.critical90);
    expect(a.ci95[0]).toBeLessThan(a.ci90[0]);
    expect((a.ci95[0] + a.ci95[1]) / 2).toBeCloseTo(a.estimate, 12);
    expect(Math.abs(a.t)).toBeCloseTo(Math.abs(a.estimate / a.se), 10);
  });

  it('gives critical values of the same order as the asymptotic table for independent equally spaced data', () => {
    // The table's 95% |t| quantile at b = 0.5 is 3.55 (N = 200). With n = 150 the bootstrap
    // value should be in the same range; this is a sanity check, not a calibration claim.
    const r = fixedBIidBootstrap(series(150, 2), [0.5], { ...INFERENCE_V2_PARAMETERS, replicates: 499 }).get(0.5)!;
    const table = FIXED_B_BARTLETT.quantiles[FIXED_B_BARTLETT.probs.indexOf(0.95)]![FIXED_B_BARTLETT.b.indexOf(0.5)]!;
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.critical95).toBeGreaterThan(0.75 * table);
      expect(r.critical95).toBeLessThan(1.3 * table);
    }
  });

  it('shares resamples across bandwidths and widens critical values as b grows', () => {
    const m = fixedBIidBootstrap(series(100, 3), [0.3, 1], FAST);
    const small = m.get(0.3)!;
    const large = m.get(1)!;
    expect(small.status === 'ok' && large.status === 'ok').toBe(true);
    if (small.status === 'ok' && large.status === 'ok') expect(large.critical95).toBeGreaterThan(small.critical95);
  });

  it('refuses short or degenerate input', () => {
    expect(fixedBBootstrapTest(series(INFERENCE_V2_PARAMETERS.minPairsForInference - 1, 4), FAST)).toEqual({
      status: 'insufficient_for_inference',
      reason: 'too_few_pairs',
    });
    const flat = series(60, 5);
    expect(fixedBBootstrapTest({ ...flat, x: flat.x.map(() => 1) }, FAST)).toMatchObject({ reason: 'no_variation' });
    const dup = series(60, 6);
    expect(fixedBBootstrapTest({ ...dup, t: dup.t.map((d, i) => (i === 1 ? dup.t[0]! : d)) }, FAST)).toMatchObject({
      reason: 'too_few_pairs',
    });
  });
});

describe('candidate 2: calendar AR(1) GLS with a parametric bootstrap', () => {
  it('recovers a slope and φ and rejects a clear effect', () => {
    const input = series(200, 7, { slope: 0.04, phi: 0.5, gapEvery: 6 });
    const r = calendarAr1Test(input, FAST);
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(Math.abs(r.estimate - 0.04)).toBeLessThan(4 * r.se);
    expect(Math.abs(r.phi - 0.5)).toBeLessThan(0.2);
    expect(r.p).toBeLessThan(0.01);
    expect(r.ci95[0]).toBeGreaterThan(0);
  });

  it('is deterministic, and the interval agrees with the p-value', () => {
    const input = series(80, 8, { phi: 0.3 });
    const a = calendarAr1Test(input, FAST);
    expect(calendarAr1Test(input, FAST)).toEqual(a);
    if (a.status !== 'ok') throw new Error('expected a result');
    const excludes = a.ci95[0] > 0 || a.ci95[1] < 0;
    expect(excludes).toBe(Math.abs(a.t) > a.critical95);
  });

  it('refuses near-unit-root errors and short series', () => {
    const t = Array.from({ length: 80 }, (_, i) => i);
    const normal = normalGenerator(mulberry32(9));
    // A twice-integrated walk is smoother than any φ < 0.95 allows (a plain walk of 80 days gave
    // φ̂ = 0.93 after detrending, which is not refused).
    let walk = 0;
    let level = 0;
    const y = t.map(() => (level += walk += normal()));
    const x = t.map(() => normal());
    expect(calendarAr1Test({ x, y, t }, FAST)).toMatchObject({ reason: 'near_unit_root' });
    expect(calendarAr1Test(series(20, 10), FAST)).toMatchObject({ reason: 'too_few_pairs' });
  });
});

describe('Phase 2.1 prototype state', () => {
  it('has its own version and the settings frozen after the development stage', () => {
    expect(INFERENCE_V2_VERSION).toBe('inference-0.2.0');
    expect(V2_SELECTED).toEqual({ fixedB: { b: 0.75, minPairs: 30 }, ar1: { minPairs: 30 } });
    expect(INFERENCE_V2_PARAMETERS.fixedB).toBe(V2_SELECTED.fixedB!.b);
    expect(INFERENCE_V2_PARAMETERS.minPairsForInference).toBe(30);
  });

  it('is not imported by any screen, feature or service', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('node:fs') as typeof import('node:fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('node:path') as typeof import('node:path');
    const root = path.resolve(__dirname, '../../../src');
    const names = /temporal-inference-v2|calendarAr1Test|fixedBIidBootstrap|fixedBBootstrapTest|calendar-ar1|fitCalendarAr1Regression|createCalendarAr1Fitter|V2_SELECTED/;
    const allowed = new Set([
      path.join('core', 'scoring-engine', 'temporal-inference-v2.ts'),
      // Phase 3 prototype: reuses the AR(1) fitter; it has its own isolation guard.
      path.join('core', 'scoring-engine', 'multivariable-association.ts'),
      path.join('core', 'scoring-engine', 'index.ts'),
      path.join('core', 'statistics', 'calendar-ar1.ts'),
      // Phase 3.1 prototype primitives (own isolation guard in multivariable-v2.test.ts).
      path.join('core', 'statistics', 'calendar-wild.ts'),
      path.join('core', 'statistics', 'index.ts'),
    ]);
    const offenders: string[] = [];
    let scanned = 0;
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) {
          scanned++;
          const rel = path.relative(root, full);
          if (!allowed.has(rel) && names.test(fs.readFileSync(full, 'utf8'))) offenders.push(rel);
        }
      }
    };
    walk(root);
    expect(scanned).toBeGreaterThan(100);
    expect(offenders).toEqual([]);
  });
});
