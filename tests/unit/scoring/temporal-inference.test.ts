import { describe, expect, it } from '@jest/globals';

import {
  buildLaggedPairs,
  detrendedSpearman,
  inferAssociation,
  INFERENCE_PARAMETERS,
  INFERENCE_VERSION,
  SHORT_VIDEO_WINDOWS,
  type InferenceInput,
} from '@/core/scoring-engine';
import { correlationPValue, hashStringToSeed, mulberry32 } from '@/core/statistics';

import { simulateScenario, TODAY, type Scenario } from '../../helpers/inferenceSim';

const scenario = (phi: number, beta = 0, days = 60): Scenario => ({
  days,
  phi,
  beta: { reaction: beta },
  effectWindow: { from: 1, to: 1 },
  domainCorrelation: 0.5,
  missing: 'none',
  trend: 'none',
});

/** Previous-day pairs from one simulated dataset (seeds prefixed "ci|", separate from dev/val). */
function pairs(phi: number, rep: number, beta = 0, days = 90): InferenceInput {
  const data = simulateScenario(scenario(phi, beta, days), hashStringToSeed(`ci|phi${phi}|b${beta}|d${days}|${rep}`));
  return buildLaggedPairs(data, TODAY, 'shortVideoMin', SHORT_VIDEO_WINDOWS[0]!, (d) => d.domainZ.reaction)!;
}

function series(n: number, seed: number, gapEvery = 0): InferenceInput {
  const r = mulberry32(seed);
  const t: number[] = [];
  let day = 0;
  for (let i = 0; i < n; i++) {
    day += gapEvery && i % gapEvery === 0 ? 2 : 1;
    t.push(day);
  }
  const x = t.map(() => r());
  const y = x.map((v) => 0.4 * v + r());
  return { x, y, t };
}

describe('inferAssociation', () => {
  it('reports every method for an adequate series, deterministically', () => {
    const input = series(110, 1, 9);
    const a = inferAssociation(input);
    const b = inferAssociation(input);
    expect(b).toEqual(a);
    expect(a.version).toBe(INFERENCE_VERSION);
    expect(a.n).toBe(110);
    expect(a.spanDays).toBe(input.t[109]! - input.t[0]! + 1);
    for (const k of ['naive', 'hacConventional', 'hacFixedB', 'bootstrap', 'shift', 'ess'] as const)
      expect(a[k].status).toBe('ok');
  });

  it('estimates the detrended Spearman ρ and gives production its own p-value as the benchmark', () => {
    const input = series(70, 2);
    const r = inferAssociation(input);
    expect(r.estimate).toBeCloseTo(detrendedSpearman(input.x, input.y, input.t)!, 12);
    expect(r.naive.status === 'ok' && r.naive.p).toBeCloseTo(correlationPValue(r.estimate!, 70)!, 12);
  });

  it('builds fixed-b intervals around the estimate that agree with the p-value', () => {
    let checked = 0;
    for (let rep = 0; rep < 40; rep++) {
      const r = inferAssociation(pairs(0.3, rep, 0.3), undefined, { skipResampling: true });
      if (r.hacFixedB.status !== 'ok') continue;
      checked++;
      const { ci90, ci95, p } = r.hacFixedB;
      expect(ci95[0]).toBeLessThan(ci90[0]);
      expect(ci95[1]).toBeGreaterThan(ci90[1]);
      expect((ci90[0] + ci90[1]) / 2).toBeCloseTo(r.estimate!, 12);
      const excludes = ci95[0] > 0 || ci95[1] < 0;
      if (Math.abs(p - 0.05) > 1e-9) expect(excludes).toBe(p < 0.05);
      expect(r.hacFixedB.bandwidthDays).toBeCloseTo(INFERENCE_PARAMETERS.fixedB * r.spanDays, 12);
    }
    expect(checked).toBe(40);
  });

  it('refuses every method below the minimum number of pairs', () => {
    const r = inferAssociation(series(INFERENCE_PARAMETERS.minPairsForInference - 1, 3));
    expect(r.estimate).toBeNull();
    for (const k of ['naive', 'hacConventional', 'hacFixedB', 'bootstrap', 'shift', 'ess'] as const)
      expect(r[k]).toEqual({ status: 'insufficient_for_inference', reason: 'too_few_pairs' });
  });

  it('refuses duplicate days, non-finite values and constant series', () => {
    const base = series(70, 4);
    const dup = { ...base, t: base.t.map((d, i) => (i === 5 ? base.t[4]! : d)) };
    expect(inferAssociation(dup).hacFixedB).toMatchObject({ reason: 'too_few_pairs' });
    const nan = { ...base, y: base.y.map((v, i) => (i === 3 ? Number.NaN : v)) };
    expect(inferAssociation(nan).hacFixedB).toMatchObject({ reason: 'too_few_pairs' });
    const flat = { ...base, x: base.x.map(() => 7) };
    expect(inferAssociation(flat).hacFixedB).toMatchObject({ reason: 'no_variation' });
  });

  it('refuses the resampling methods on a short span instead of reporting unstable numbers', () => {
    // 30 consecutive days: blocks of ⌈c·30^¼⌉ days give fewer than the minimum number of blocks,
    // and shifts of 7 … 23 days give fewer than the minimum number of shifts.
    const r = inferAssociation(series(30, 5), { ...INFERENCE_PARAMETERS, blockConstant: 3, minPairsForInference: 20 });
    expect(r.hacFixedB.status).toBe('ok');
    expect(r.bootstrap).toEqual({ status: 'insufficient_for_inference', reason: 'too_few_blocks' });
    expect(r.shift).toEqual({ status: 'insufficient_for_inference', reason: 'too_few_shifts' });
  });

  it('marks skipped methods as skipped, not as a property of the data', () => {
    const r = inferAssociation(series(110, 6), undefined, { skipResampling: true });
    expect(r.bootstrap).toMatchObject({ reason: 'skipped' });
    expect(r.shift).toMatchObject({ reason: 'skipped' });
    const s = inferAssociation(series(110, 6), undefined, { skipShift: true });
    expect(s.bootstrap.status).toBe('ok');
    expect(s.shift).toMatchObject({ reason: 'skipped' });
  });

  it('derives the bootstrap seed from the data', () => {
    const a = inferAssociation(series(110, 7));
    const changed = series(110, 7);
    const b = inferAssociation({ ...changed, y: changed.y.map((v, i) => (i === 0 ? v + 1e-3 : v)) });
    expect(a.bootstrap.status === 'ok' && b.bootstrap.status === 'ok').toBe(true);
    if (a.bootstrap.status === 'ok' && b.bootstrap.status === 'ok') expect(b.bootstrap.ci95).not.toEqual(a.bootstrap.ci95);
  });
});

describe('calibration sanity (small deterministic subset; the full study is opt-in)', () => {
  const rates = (phi: number) => {
    let tested = 0;
    let fixedB = 0;
    let naive = 0;
    for (let rep = 0; rep < 300; rep++) {
      const r = inferAssociation(pairs(phi, rep), undefined, { skipResampling: true });
      if (r.hacFixedB.status !== 'ok' || r.naive.status !== 'ok') continue;
      tested++;
      if (r.hacFixedB.p < 0.05) fixedB++;
      if (r.naive.p < 0.05) naive++;
    }
    return { tested, fixedB: fixedB / tested, naive: naive / tested };
  };

  it('holds the nominal level for independent days (300 datasets, 90 days)', () => {
    const r = rates(0);
    expect(r.tested).toBe(300);
    // Loose sanity band (about ±3 Monte Carlo SE around 0.05); measured 0.063 with the frozen
    // parameters. The acceptance study is the opt-in validation run, not this check.
    expect(r.fixedB).toBeGreaterThan(0.015);
    expect(r.fixedB).toBeLessThan(0.09);
  });

  it('rejects true nulls less often than the independence approximation when days are dependent', () => {
    const r = rates(0.8);
    expect(r.tested).toBe(300);
    expect(r.fixedB).toBeLessThan(r.naive);
  });
});

describe('prototype isolation', () => {
  it('is not imported by any screen, feature or service', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('node:fs') as typeof import('node:fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('node:path') as typeof import('node:path');
    const root = path.resolve(__dirname, '../../../src');
    const names =
      /temporal-inference|inferAssociation|INFERENCE_PARAMETERS|calendarHacSlope|calendarBlockBootstrap|calendarShiftTest|fixedBTwoSidedP|effectiveSampleSize|fixed-b-table/;
    const allowed = new Set([
      path.join('core', 'scoring-engine', 'temporal-inference.ts'),
      // Phase 2.1 prototype: reuses the calendar HAC; it has its own isolation guard.
      path.join('core', 'scoring-engine', 'temporal-inference-v2.ts'),
      path.join('core', 'scoring-engine', 'index.ts'),
      path.join('core', 'statistics', 'dependent.ts'),
      path.join('core', 'statistics', 'fixed-b-table.ts'),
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
