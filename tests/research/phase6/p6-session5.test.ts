/**
 * Phase 6 session 5 unit tests: fast P3R path, generator 3.1 mechanisms, randomized-design analysis, design-null rule.
 * Always on. Smoke seeds only.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { mulberry32 } from '@/core/statistics';
import { CHECK9_CELLS, pathRows, runR01Chunk, s5Seed, CHECK7_LOOKS, CHECK7_VARIANTS } from '../../helpers/p6/checks5';
import { olsFit, p3Reml, studentTQuantile } from '../../helpers/p6/estimators';
import { integratedCritical, logTail, p3rPath, remlShapePath, tQuantile } from '../../helpers/p6/fast';
import { earlyIntercept, p6CellKey, simulateP6, type P6Cell } from '../../helpers/p6/generatorV3';
import { analyseRandomized, blockSequences, drawAssignment, projection, randomizationTest } from '../../helpers/p6/randomized';
import { buildE3Rows } from '../../helpers/p6/rows';
import { isDesignNull } from '../../helpers/p6/target';
import type { TargetManifest } from '../../helpers/p6/targetRun';

const manifest = JSON.parse(readFileSync(join(__dirname, '../../../docs/phase6/target-manifest-v0.2.json'), 'utf8')) as TargetManifest;
const cellOf = (id: string) => manifest.cells.find((c) => c.id === id)!.cell;
const base = cellOf('C08');

describe('fast P3R path equals p3Reml', () => {
  for (const id of ['C04', 'C24']) {
    it(`${id}: estimate, SE, ψ̂, q̂, flatQ and refusals at three looks and four domains`, () => {
      const ds = simulateP6(cellOf(id), `p6smoke|fast|unit|${id}`);
      const looks = [30, 60, 120, 300];
      const rows = DOMAIN_IDS.map((d) => buildE3Rows(ds.days, d, { conditioning: 'm1', windowDays: 300 }));
      const fits = p3rPath(pathRows(rows, looks));
      looks.forEach((L, l) =>
        DOMAIN_IDS.forEach((d, j) => {
          const e = p3Reml(buildE3Rows(ds.days, d, { conditioning: 'm1', windowDays: L }), 'fine');
          const f = fits[l]![j]!;
          expect(f.ok).toBe(e.status === 'ok' ? 1 : 0);
          if (e.status !== 'ok') return;
          expect(f.est).toBeCloseTo(e.estimate, 12);
          expect(f.se).toBeCloseTo(e.se, 12);
          expect(f.psi).toBeCloseTo(e.info.psi as number, 12);
          expect(f.q).toBeCloseTo(e.info.q as number, 12);
          expect(f.flatQ).toBe(e.info.flatQ);
        }),
      );
    });
  }

  it('the integrated critical value reduces to t quantile × scale when every grid point has the same scale', () => {
    const ll = new Float64Array(50).map((_, i) => -0.01 * i);
    const s = new Float64Array(50).fill(1);
    for (const df of [20, 60, 200])
      for (const a of [0.05, 0.0032]) expect(integratedCritical(ll, s, df, a) / studentTQuantile(1 - a / 2, df)).toBeCloseTo(1, 2);
    expect(Math.exp(logTail(tQuantile(0.975, 30), 30))).toBeCloseTo(0.05, 4);
  });

  it('the Satterthwaite df never exceeds n − k, and is null at a boundary', () => {
    const ds = simulateP6(cellOf('C04'), 'p6smoke|fast|satt|1');
    const rows = DOMAIN_IDS.map((d) => buildE3Rows(ds.days, d, { conditioning: 'm1' }));
    for (const f of p3rPath(pathRows(rows, [120, 240, 360]), { satt: true }).flat()) {
      if (f.q >= 0.98 || f.q <= 0.04) expect(f.sattDf).toBeNull();
      if (f.sattDf !== null) {
        expect(f.sattDf).toBeGreaterThan(0);
        expect(f.sattDf).toBeLessThanOrEqual(f.n - f.k + 1e-9);
      }
    }
  });
});

describe('generator 3.1', () => {
  it('is bit for bit version 3.0 when the new sources are off (47 manifest cells and the randomized option)', () => {
    // Hashes computed with the version 3.0 file of commit 9908047, before it was changed.
    const h = createHash('sha256');
    for (const c of manifest.cells) for (const r of [0, 1]) h.update(JSON.stringify(simulateP6(c.cell, `p6smoke|golden|${c.id}|${r}`)));
    expect(h.digest('hex')).toBe('00afdf35a6d2153d78dde9a2266a93636aed138916ea927f4b2ccf7df84119e4');
    const a = createHash('sha256');
    for (const shiftMin of [0, 30, 60]) a.update(JSON.stringify(simulateP6({ ...base, days: 120, assignment: { p: 0.5, shiftMin } }, `p6smoke|golden|rnd|${shiftMin}`)));
    expect(a.digest('hex')).toBe('ab632d0d989db457af73409e6846343e97193e5c9bfd95a648f966ff2878bd0e');
  });

  it('cell keys of old cells do not change; new sources add a suffix', () => {
    expect(p6CellKey(base)).toBe('T365|psi0.8|r0.8|rho0.9|b0|mcar|rep0.2|none');
    expect(p6CellKey({ ...base, early: { share: 0.3, sMin: 0.3, stateSlope: 1 } })).toBe('T365|psi0.8|r0.8|rho0.9|b0|mcar|rep0.2|none|early0.3-0.3-1');
    expect(p6CellKey({ ...base, carryover: 0.5 })).toMatch(/\|carry0\.5$/);
  });

  const early = (stateSlope: number): P6Cell => ({ ...base, days: 3000, reportRatio: 0, early: { share: 0.3, sMin: 0.3, stateSlope } });

  it('early saving changes only the recorded short video and total screen time', () => {
    const a = simulateP6({ ...early(1), early: undefined }, 'p6smoke|early|1', { latent: true });
    const b = simulateP6(early(1), 'p6smoke|early|1', { latent: true });
    expect(b.latent!.xTrue).toEqual(a.latent!.xTrue);
    expect(b.latent!.yRaw).toEqual(a.latent!.yRaw);
    b.days.forEach((d, i) => {
      const o = a.days[i]!;
      expect(d.domainZ).toEqual(o.domainZ);
      const { shortVideoMin: v1, screenTimeMin: s1, ...rest1 } = d.lifestyle as Record<string, number | null>;
      const { shortVideoMin: v0, screenTimeMin: s0, ...rest0 } = o.lifestyle as Record<string, number | null>;
      expect(rest1).toEqual(rest0);
      if (b.latent!.early[i]) {
        const x = b.latent!.xTrue[i]!;
        expect(b.latent!.xReported[i]!).toBeLessThanOrEqual(x + 1e-12);
        expect(b.latent!.xReported[i]!).toBeGreaterThanOrEqual(0.3 * x - 1e-12);
        if (typeof v1 === 'number') expect(s1 as number).toBeGreaterThanOrEqual(v1);
      } else {
        expect(v1).toBe(v0);
        expect(s1).toBe(s0);
      }
    });
  });

  it('early saving: 30% of days for both slopes; the state is lower on early days only when the slope is positive', () => {
    for (const slope of [0, 1]) {
      let nEarly = 0;
      let n = 0;
      const mean = [0, 0];
      const cnt = [0, 0];
      for (let r = 0; r < 4; r++) {
        const ds = simulateP6(early(slope), `p6smoke|early|share${slope}|${r}`, { latent: true });
        ds.latent!.early.forEach((e, i) => {
          nEarly += e;
          n++;
          mean[e] = (mean[e] as number) + ds.latent!.yRaw[i]!.reduce((s, v) => s + v, 0) / 4;
          cnt[e] = (cnt[e] as number) + 1;
        });
      }
      expect(Math.abs(nEarly / n - 0.3)).toBeLessThan(0.02);
      const diff = (mean[1] as number) / (cnt[1] as number) - (mean[0] as number) / (cnt[0] as number);
      if (slope === 0) expect(Math.abs(diff)).toBeLessThan(0.08);
      else expect(diff).toBeLessThan(-0.35);
    }
    expect(earlyIntercept(0.3, 0)).toBeCloseTo(Math.log(0.3 / 0.7), 6);
  });

  it('carryover adds a second lag of the exposure to the effect domains only', () => {
    const c = { ...base, beta: 0.4, days: 200 };
    const a = simulateP6(c, 'p6smoke|carry|1', { latent: true }).latent!;
    const b = simulateP6({ ...c, carryover: 0.5 }, 'p6smoke|carry|1', { latent: true }).latent!;
    expect(b.xTrue).toEqual(a.xTrue);
    for (let d = 2; d < 200; d++) {
      expect(b.yRaw[d]![0]! - a.yRaw[d]![0]!).toBeCloseTo((0.5 * 0.4 * (a.xTrue[d - 2]! - 45)) / 30, 9);
      expect(b.yRaw[d]![1]).toBe(a.yRaw[d]![1]);
    }
  });

  it('randomized options: paired blocks are balanced, the cap binds, adherence and rebound act on the exposure', () => {
    const c = { ...base, days: 420 };
    const wk = simulateP6({ ...c, assignment: { p: 0.5, shiftMin: 0, capMin: 0, blockDays: 7 } }, 'p6smoke|rnd|wk', { latent: true });
    for (let p = 0; p < 30; p++) {
      const pair = wk.assignment!.slice(14 * p, 14 * p + 14);
      expect(new Set(pair.slice(0, 7)).size).toBe(1);
      expect(pair[0]! + pair[7]!).toBe(1);
    }
    wk.assignment!.forEach((a, d) => a && expect(wk.latent!.xTrue[d]).toBe(0));
    const adh = simulateP6({ ...c, days: 3000, assignment: { p: 0.5, shiftMin: 0, capMin: 0, adherence: 0.7 } }, 'p6smoke|rnd|adh', { latent: true });
    const ones = adh.assignment!.map((a, d) => [a, adh.latent!.xTrue[d]!] as const).filter(([a]) => a === 1);
    const share = ones.filter(([, x]) => x > 0).length / ones.length;
    // Not followed (30%), less the days whose exposure is 0 anyway.
    expect(share).toBeGreaterThan(0.22);
    expect(share).toBeLessThan(0.33);
    const no = simulateP6({ ...c, assignment: { p: 0.5, shiftMin: 0, capMin: 0 } }, 'p6smoke|rnd|reb', { latent: true });
    const reb = simulateP6({ ...c, assignment: { p: 0.5, shiftMin: 0, capMin: 0, rebound: 0.3 } }, 'p6smoke|rnd|reb', { latent: true });
    expect(reb.assignment).toEqual(no.assignment);
    reb.latent!.xTrue.forEach((x, d) => expect(x).toBeGreaterThanOrEqual(no.latent!.xTrue[d]! - 1e-9));
    expect(() => simulateP6({ ...c, assignment: { p: 0.4, shiftMin: 0, blockDays: 7 } }, 'p6smoke|x')).toThrow(/p = 0.5/);
  });
});

describe('design-null rule with early saving', () => {
  it('state-dependent early saving is never a design null; state-independent early saving is', () => {
    expect(isDesignNull(base, 0)).toBe(true);
    expect(isDesignNull({ ...base, early: { share: 0.3, sMin: 0.3, stateSlope: 0 } }, 0)).toBe(true);
    expect(isDesignNull({ ...base, early: { share: 0.3, sMin: 0.3, stateSlope: 1 } }, 0)).toBe(false);
    expect(isDesignNull({ ...base, early: { share: 0.3, sMin: 0.3, stateSlope: 0 } }, 0.2)).toBe(false);
  });
});

describe('randomized-design analysis', () => {
  const t = [1, 2, 4, 5, 6, 9, 10, 11, 12, 15, 16, 18, 19, 20, 21, 23, 24, 25, 27, 28];
  const Z = [t.map(() => 1), t.map((d) => Math.log(1 + d)), t.map((d) => d / 100)];
  const rand = mulberry32(5);
  const y = t.map(() => rand() * 2 - 1);
  const a = new Uint8Array(t.map(() => (rand() < 0.5 ? 1 : 0)));

  it('the OLS statistic is the regression coefficient of the assignment', () => {
    const f = olsFit([...Z, [...a]], y, 3)!;
    expect(randomizationTest(projection(t, Z, 0, 0), y, a, []).est).toBeCloseTo(f.beta[3] as number, 10);
  });

  it('the GLS statistic solves the generalized normal equations', () => {
    const psi = 0.7;
    const q = 0.6;
    const n = t.length;
    const O = t.map((ti, i) => t.map((tj, j) => (i === j ? 1 : q * psi ** Math.abs(ti - tj))));
    // Residual check: at the solution, X'Ω⁻¹(y − Xb) = 0 for the assignment column after projecting out Z.
    const M = projection(t, Z, psi, q);
    const est = randomizationTest(M, y, a, []).est;
    const r = y.map((v, i) => v - est * (a[i] as number));
    let s = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += (a[i] as number) * (M[i * n + j] as number) * (r[j] as number);
    expect(s).toBeCloseTo(0, 10);
    // M Ω M = M (generalized inverse property) and M Z = 0.
    for (const z of Z) for (let i = 0; i < n; i++) expect(z.reduce((acc, v, j) => acc + (M[i * n + j] as number) * v, 0)).toBeCloseTo(0, 9);
    const MO = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => O.reduce((acc, row, p) => acc + (M[i * n + p] as number) * (row[j] as number), 0)));
    for (let i = 0; i < n; i += 3) for (let j = 0; j < n; j += 3) expect(MO[i]!.reduce((acc, v, p) => acc + v * (M[p * n + j] as number), 0)).toBeCloseTo(M[i * n + j] as number, 9);
  });

  it('the working covariance comes from a fit that never sees the assignment', () => {
    const c: P6Cell = { ...base, days: 120, assignment: { p: 0.5, shiftMin: 0, capMin: 0 } };
    const ds = simulateP6(c, 'p6smoke|rnd|shape');
    const flipped = { ...ds, assignment: ds.assignment!.map((v) => 1 - v) };
    const one = analyseRandomized(ds, c.assignment!, [120], 1, 99)[0]!;
    const two = analyseRandomized(flipped, c.assignment!, [120], 1, 99)[0]!;
    one.domains.forEach((d, j) => expect(two.domains[j]![2]).toBeCloseTo(-d[2], 9));
    expect(remlShapePath({ t, Z, ys: [y], prefixes: [t.length] })[0]![0]).not.toBeNull();
  });

  it('redraws follow the design: daily is unbalanced and free, blocks are paired', () => {
    const out = new Uint8Array(28);
    const g = mulberry32(3);
    for (let r = 0; r < 20; r++) {
      drawAssignment({ p: 0.5, blockDays: 7 }, 28, g, out);
      expect(out.reduce((s, v) => s + v, 0)).toBe(14);
      expect(out[0]).toBe(1 - (out[7] as number));
    }
    expect(blockSequences(120, 7)).toBe(2 ** 9);
    expect(blockSequences(56, 7)).toBe(16);
  });

  it('randomization p-values are not systematically small under the sharp null', () => {
    const c: P6Cell = { ...base, days: 60, assignment: { p: 0.5, shiftMin: 30 } };
    let small = 0;
    let n = 0;
    for (let r = 0; r < 60; r++) {
      const ds = simulateP6(c, `p6smoke|rnd|size|${r}`);
      for (const d of analyseRandomized(ds, c.assignment!, [60], r + 1, 99)[0]!.domains) {
        small += Number(d[1] <= 0.1) + Number(d[3] <= 0.1);
        n += 2;
      }
    }
    // Mean 0.1; a crude guard against a broken reference distribution.
    expect(small / n).toBeLessThan(0.17);
    expect(small / n).toBeGreaterThan(0.04);
  });
});

describe('session 5 check jobs', () => {
  it('Check 7: the recorded variant reproduces the analysis rows of buildE3Rows', () => {
    const c = { id: 'R01', cell: cellOf('R01') };
    const size = 3;
    const recs = runR01Chunk('p6smoke', c, 0, size);
    const vi = CHECK7_VARIANTS.indexOf('rounded|recorded|mcar');
    CHECK7_LOOKS.forEach((look, li) => {
      const sums = [0, 0, 0, 0];
      let n = 0;
      for (let r = 0; r < size; r++) {
        const ds = simulateP6(c.cell, s5Seed('p6smoke', 'check7', c, r));
        DOMAIN_IDS.forEach((d, j) => {
          const rows = buildE3Rows(ds.days, d, { conditioning: 'm1', windowDays: look });
          const f = olsFit(rows.Z, rows.y, rows.xIndex);
          if (f) sums[j] = (sums[j] as number) + (f.beta[3] as number);
          if (f && j === 0) n++;
        });
      }
      const rec = recs[vi * CHECK7_LOOKS.length + li]!;
      expect(rec[0]).toBe(n);
      sums.forEach((s, j) => expect(rec[2 + 4 * j]).toBeCloseTo(s, 5));
    });
  });

  it('Check 9 configurations have unique names and randomized assignments', () => {
    expect(new Set(CHECK9_CELLS.map((c) => c.id)).size).toBe(CHECK9_CELLS.length);
    CHECK9_CELLS.forEach((c) => expect(c.cell.assignment!.p).toBe(0.5));
  });
});
