/**
 * Phase 6 experimental estimators (tests/helpers/p6/estimators.ts): correctness against dense oracles. Always on.
 */
import { glsAtPhi, mulberry32, normalGenerator } from '@/core/statistics';
import { calendarHacSlope } from '@/core/statistics/dependent';
import { localDateToDayNumber } from '@/core/scoring-engine/dates';
import type { AssociationDay } from '@/core/scoring-engine';
import {
  denseGls,
  denseQuadratic,
  fitStateSpace,
  gapsOf,
  glsFromCross,
  kalmanCross,
  olsFit,
  p2FixedB,
  p3Reml,
  p3Sandwich,
  p7StateSpace,
  type EstimateOk,
} from '../../helpers/p6/estimators';
import { buildE3Rows } from '../../helpers/p6/rows';
import { p6CellKey, simulateP6 } from '../../helpers/p6/generatorV3';
import { runOracleSe } from '../../helpers/p6/bench';
import { b1Prequential, buildIttRows, r1Randomization } from '../../helpers/p6/prototypes';
import {
  accumulateTargetBlocks,
  classifyTarget,
  equivalenceTruth,
  estimateTargets,
  finalizeTargets,
  isDesignNull,
  stageTwoDatasets,
} from '../../helpers/p6/target';

function randomCase(seed: number, n: number, k: number) {
  const normal = normalGenerator(mulberry32(seed));
  const t: number[] = [];
  let day = 100;
  for (let i = 0; i < n; i++) {
    day += 1 + (normal() > 0.8 ? 2 : 0);
    t.push(day);
  }
  const Z = Array.from({ length: k }, (_, j) => t.map((d) => (j === 0 ? 1 : normal() + 0.01 * d * j)));
  const y = t.map(() => normal());
  return { t, Z, y };
}

describe('Kalman cross-products equal the dense Gaussian algebra (gaps included)', () => {
  for (const [psi, q] of [
    [0.6, 0.5],
    [-0.4, 0.8],
    [0.95, 1],
    [0.3, 0.1],
    [0, 0.6],
  ] as const) {
    it(`psi ${psi}, q ${q}`, () => {
      const { t, Z, y } = randomCase(Math.round(1000 * (psi + 2) + 10 * q), 40, 3);
      const m = Z.length + 1;
      const data = new Float64Array(40 * m);
      data.set(y, 0);
      Z.forEach((c, j) => data.set(c, (j + 1) * 40));
      const cross = new Float64Array(m * m);
      const logDet = kalmanCross(gapsOf(t), data, m, psi, q, cross);
      const dense = denseGls(t, y, Z, psi, q);
      expect(logDet).toBeCloseTo(dense.logDet, 9);
      const fit = glsFromCross(cross, m, 40, logDet, 1, null, 'ml')!;
      fit.beta.forEach((b, i) => expect(b).toBeCloseTo(dense.beta[i] as number, 9));
      expect(fit.rss).toBeCloseTo(dense.rss, 9);
      expect(fit.logLik).toBeCloseTo(dense.logLikMl, 9);
    });
  }

  it('q = 1 reduces to calendar AR(1) GLS (Prais–Winsten with gaps)', () => {
    const { t, Z, y } = randomCase(77, 60, 2);
    const m = 3;
    const data = new Float64Array(60 * m);
    data.set(y, 0);
    Z.forEach((c, j) => data.set(c, (j + 1) * 60));
    const cross = new Float64Array(m * m);
    const logDet = kalmanCross(gapsOf(t), data, m, 0.55, 1, cross);
    const fit = glsFromCross(cross, m, 60, logDet, 1, null, 'ml')!;
    const pw = glsAtPhi(Z, t, y, 0.55)!;
    expect(fit.beta[0]).toBeCloseTo(pw.beta[0] as number, 9);
    expect(fit.beta[1]).toBeCloseTo(pw.beta[1] as number, 9);
    expect(fit.rss).toBeCloseTo(pw.rss, 9);
  });

  it('a restricted fit (θ fixed) equals regressing y − θ0·x on the other columns', () => {
    const { t, Z, y } = randomCase(5, 50, 3);
    const m = 4;
    const data = new Float64Array(50 * m);
    data.set(y, 0);
    Z.forEach((c, j) => data.set(c, (j + 1) * 50));
    const cross = new Float64Array(m * m);
    const logDet = kalmanCross(gapsOf(t), data, m, 0.4, 0.7, cross);
    const restricted = glsFromCross(cross, m, 50, logDet, 1, 0.25, 'ml')!;
    const yr = y.map((v, i) => v - 0.25 * (Z[1]![i] as number));
    const dense = denseGls(t, yr, [Z[0]!, Z[2]!], 0.4, 0.7);
    expect(restricted.rss).toBeCloseTo(dense.rss, 9);
    expect(restricted.beta[0]).toBeCloseTo(dense.beta[0] as number, 9);
    expect(restricted.beta[2]).toBeCloseTo(dense.beta[1] as number, 9);
    expect(restricted.beta[1]).toBe(0.25);
  });
});

describe('OLS pieces', () => {
  it('x̃ is the FWL residual and β_x = Σx̃y / Σx̃²', () => {
    const { Z, y } = randomCase(9, 80, 4);
    const fit = olsFit(Z, y, 2)!;
    const num = fit.xTilde.reduce((s, v, i) => s + v * (y[i] as number), 0);
    expect(num / fit.sxx).toBeCloseTo(fit.beta[2] as number, 10);
    // x̃ is orthogonal to the other columns.
    for (const j of [0, 1, 3]) expect(fit.xTilde.reduce((s, v, i) => s + v * (Z[j]![i] as number), 0)).toBeCloseTo(0, 8);
    // Residuals orthogonal to every column.
    for (const c of Z) expect(fit.residuals.reduce((s, v, i) => s + v * (c[i] as number), 0)).toBeCloseTo(0, 8);
  });

  it('the O(n) sandwich recursion equals the dense quadratic form', () => {
    const { t, Z, y } = randomCase(11, 60, 3);
    const fit = olsFit(Z, y, 1)!;
    const psi = 0.7;
    const q = 0.6;
    const x = fit.xTilde;
    let S = 0;
    let quad = 0;
    for (let i = 0; i < x.length; i++) {
      if (i > 0) S = Math.pow(psi, (t[i] as number) - (t[i - 1] as number)) * (S + (x[i - 1] as number));
      quad += (x[i] as number) ** 2 + 2 * (x[i] as number) * S;
    }
    const dense = denseQuadratic(t, x, psi, q);
    const sxx = x.reduce((s, v) => s + v * v, 0);
    expect(q * quad + (1 - q) * sxx).toBeCloseTo(dense, 8);
  });
});

const day = (iso: string) => localDateToDayNumber(iso) as number;

describe('E3 row builder', () => {
  const mk = (
    localDate: string,
    z: number | null,
    video: number | null,
    sleep: number | null,
    stress: number | null = 4,
    work: number | null = 5,
  ): AssociationDay => ({
    localDate,
    domainZ: {
      reaction: z,
      attention: z,
      working_memory: z,
      processing_speed: z,
    },
    lifestyle: video === null ? {} : { shortVideoMin: video, sleepHours: sleep, stress, workHours: work },
  });
  const days = [
    mk('2026-03-01', 0.1, 30, 7),
    mk('2026-03-02', 0.2, 60, 6.5),
    mk('2026-03-03', 0.3, 90, null),
    mk('2026-03-04', -0.1, 45, 8),
    // 03-05 missing entirely
    mk('2026-03-06', 0.5, 15, 7, null),
    mk('2026-03-07', 0.6, 30, 7),
    mk('2026-03-08', null, 30, 7),
  ];

  it('m1: needs Y_t, X_{t−1}, sleep_{t−1}; trend from the window start', () => {
    const r = buildE3Rows(days, 'reaction', { conditioning: 'm1' });
    // 03-02 (prev 03-01 ok), 03-03 (prev 03-02 ok), 03-04 (prev sleep null) ✗, 03-06 (prev 03-05 missing) ✗,
    // 03-07 (prev 03-06 ok), 03-08 (Y null) ✗.
    expect(r.t).toEqual([day('2026-03-02'), day('2026-03-03'), day('2026-03-07')]);
    expect(r.y).toEqual([0.2, 0.3, 0.6]);
    expect(r.Z[r.xIndex]).toEqual([1, 2, 0.5]);
    expect(r.Z[1]).toEqual([Math.log(2), Math.log(3), Math.log(7)]);
    expect(r.Z[4]).toEqual([7, 6.5, 7]);
    // 2026-03-01 is a Sunday and 2026-03-07 a Saturday.
    expect(r.Z[6]).toEqual([0, 0, 1]);
    expect(r.Z[5]).toEqual([1, 0, 0]);
  });

  it('v0 adds stress and work two days earlier', () => {
    const r = buildE3Rows(days, 'reaction', { conditioning: 'v0' });
    // 03-02 needs 03-00 ✗; 03-03 uses 03-01 ✓; 03-07 uses 03-05 (missing) ✗.
    expect(r.t).toEqual([day('2026-03-03')]);
    expect(r.names).toContain('stress_lag2');
  });

  it('a look uses only the first windowDays days', () => {
    const r = buildE3Rows(days, 'reaction', {
      conditioning: 'm1',
      windowDays: 3,
    });
    expect(r.t).toEqual([day('2026-03-02'), day('2026-03-03')]);
  });

  it('lagged outcome rows drop days with a missing Y_{t−1}', () => {
    const r = buildE3Rows(days, 'reaction', {
      conditioning: 'm1',
      laggedOutcome: true,
    });
    expect(r.t).toEqual([day('2026-03-02'), day('2026-03-03'), day('2026-03-07')]);
    expect(r.Z[r.Z.length - 1]).toEqual([0.1, 0.2, 0.5]);
  });
});

describe('P2, P3, P7 on a generated dataset', () => {
  const ds = simulateP6(
    {
      days: 365,
      psi: 0.6,
      reliability: 0.6,
      rhoX: 0.5,
      beta: 0.3,
      missing: 'mcar',
      reportRatio: 0,
      stress: 'none',
    },
    'p6smoke|est|a',
  );
  const rows = buildE3Rows(ds.days, 'reaction', { conditioning: 'm1' });

  it('P2 point estimate is the OLS coefficient and its SE is calendarHacSlope on (x̃, ỹ)', () => {
    const r = p2FixedB(rows, 123, { replicates: 99 }) as EstimateOk;
    expect(r.status).toBe('ok');
    const ols = olsFit(rows.Z, rows.y, rows.xIndex)!;
    expect(r.estimate).toBeCloseTo(ols.beta[rows.xIndex] as number, 10);
    const span = rows.t[rows.t.length - 1]! - rows.t[0]! + 1;
    const yt = ols.residuals.map((e, i) => e + (ols.beta[rows.xIndex] as number) * (ols.xTilde[i] as number));
    expect(r.se).toBeCloseTo(calendarHacSlope(ols.xTilde, yt, rows.t, 0.75 * span)!.se, 10);
    expect(r.ci95.lo).toBeLessThan(r.estimate);
    expect(r.ci95.hi).toBeGreaterThan(r.estimate);
    // Deterministic for a seed.
    expect((p2FixedB(rows, 123, { replicates: 99 }) as EstimateOk).p).toBe(r.p);
  });

  it('P3 shares the OLS point and fits a plausible error model', () => {
    const r = p3Sandwich(rows) as EstimateOk;
    expect(r.status).toBe('ok');
    expect(r.estimate).toBeCloseTo((p2FixedB(rows, 1, { replicates: 19 }) as EstimateOk).estimate, 10);
    expect(r.info.psi as number).toBeGreaterThan(0.2);
    expect(r.se).toBeGreaterThan(0);
  });

  it('P7 maximises the likelihood: no grid point beats the optimum, and the profile interval brackets θ̂', () => {
    const ss = fitStateSpace(rows.t, rows.y, rows.Z, rows.xIndex, 'ml')!;
    for (const g of ss.grid) {
      const f = glsFromCross(g.cross, rows.Z.length + 1, rows.y.length, g.logDet, rows.xIndex, null, 'ml');
      if (f) expect(f.logLik).toBeLessThanOrEqual(ss.fit.logLik + 1e-9);
    }
    const r = p7StateSpace(rows, { profile: true }) as EstimateOk;
    expect(r.status).toBe('ok');
    expect(r.info.profileOk).toBe(true);
    expect(r.info.profileLo95 as number).toBeLessThan(r.estimate);
    expect(r.info.profileHi95 as number).toBeGreaterThan(r.estimate);
    expect(r.info.profileLo90 as number).toBeGreaterThan(r.info.profileLo95 as number);
    // Wald and profile agree roughly at n ≈ 200.
    expect(Math.abs((r.info.profileHi95 as number) - r.ci95.hi)).toBeLessThan(0.5 * (r.ci95.hi - r.ci95.lo));
  });

  it('the coarse ψ grid plus pattern search reaches the fine-grid optimum (P3 and P7)', () => {
    for (const domain of ['reaction', 'attention', 'processing_speed'] as const) {
      const r = buildE3Rows(ds.days, domain, { conditioning: 'm1' });
      const fine = fitStateSpace(r.t, r.y, r.Z, r.xIndex, 'ml', 'fine')!;
      const coarse = fitStateSpace(r.t, r.y, r.Z, r.xIndex, 'ml', 'coarse')!;
      expect(coarse.fit.logLik).toBeGreaterThan(fine.fit.logLik - 1e-3);
      expect(Math.abs((coarse.fit.beta[r.xIndex] as number) - (fine.fit.beta[r.xIndex] as number))).toBeLessThan(2e-3);
      expect(coarse.evals).toBeLessThan(fine.evals / 3);
      const p3f = p3Sandwich(r, 'fine') as EstimateOk;
      const p3c = p3Sandwich(r, 'coarse') as EstimateOk;
      expect(Math.abs(p3c.se / p3f.se - 1)).toBeLessThan(0.01);
    }
  });

  it('P3R: OLS point, REML-fitted Σ with residual-df scale, t reference; GLS-REML point in info (dense check)', () => {
    const e = p3Reml(rows) as EstimateOk;
    const ols = olsFit(rows.Z, rows.y, rows.xIndex)!;
    expect(e.status).toBe('ok');
    expect(e.estimate).toBeCloseTo(ols.beta[rows.xIndex] as number, 12);
    const psi = e.info.psi as number;
    const q = e.info.q as number;
    const n = rows.y.length;
    const k = rows.Z.length;
    // σ̂² is the REML scale at (ψ̂, q̂): dense generalized RSS / (n − k).
    const dense = denseGls(rows.t, rows.y, rows.Z, psi, q);
    expect(e.info.sigma2 as number).toBeCloseTo(dense.rss / (n - k), 8);
    expect(e.info.glsEstimate as number).toBeCloseTo(dense.beta[rows.xIndex] as number, 8);
    // Variance x̃'Σ̂x̃ / (x̃'x̃)² with the dense quadratic form x̃'[qR(ψ) + (1 − q)I]x̃.
    const quad = denseQuadratic(rows.t, ols.xTilde, psi, q);
    const sxx = ols.xTilde.reduce((s, v) => s + v * v, 0);
    const v = ((e.info.sigma2 as number) * quad) / (sxx * sxx);
    expect(e.se).toBeCloseTo(Math.sqrt(v), 10);
    // t(n − k) interval; the REML fit is the one P7 makes with likelihood 'reml'.
    const t975 = (e.ci95.hi - e.estimate) / e.se;
    expect(t975).toBeGreaterThan(1.96);
    expect(t975).toBeLessThan(2.0);
    const p7r = p7StateSpace(rows, { likelihood: 'reml' }) as EstimateOk;
    expect(e.info.glsEstimate as number).toBeCloseTo(p7r.estimate, 10);
    expect(e.info.glsSeDf as number).toBeCloseTo(p7r.info.seDf as number, 10);
  });

  it('refuses below 30 rows', () => {
    const short = buildE3Rows(ds.days, 'reaction', {
      conditioning: 'm1',
      windowDays: 30,
    });
    expect(short.y.length).toBeLessThan(30);
    expect(p2FixedB(short, 1).status).toBe('refused');
    expect(p3Sandwich(short).status).toBe('refused');
    expect(p7StateSpace(short).status).toBe('refused');
  });
});

describe('oracle SE (Check 4c)', () => {
  const cell = {
    days: 365,
    psi: 0.3,
    reliability: 0.5,
    rhoX: 0.3,
    beta: 0,
    missing: 'mcar' as const,
    reportRatio: 0.2,
    stress: 'none' as const,
  };
  it('matches the spread of OLS estimates across datasets, and refuses non-null cells', () => {
    const est: number[] = [];
    const se: number[] = [];
    for (let r = 0; r < 120; r++) {
      const ds = simulateP6(cell, `p6smoke|oracle-se|unit|${p6CellKey(cell)}|${r}`);
      const rows = buildE3Rows(ds.days, 'reaction', { conditioning: 'm1', windowDays: 360 });
      est.push(olsFit(rows.Z, rows.y, rows.xIndex)!.beta[rows.xIndex] as number);
      const o = runOracleSe(cell, 'unit', r, 'p6smoke');
      se.push(o[o.length - 1]![2]);
    }
    const mean = est.reduce((a, b) => a + b, 0) / est.length;
    const sd = Math.sqrt(est.reduce((a, b) => a + (b - mean) ** 2, 0) / (est.length - 1));
    const rms = Math.sqrt(se.reduce((a, b) => a + b * b, 0) / se.length);
    // sd of 120 values has a relative SE of about 6.5%.
    expect(sd / rms).toBeGreaterThan(0.8);
    expect(sd / rms).toBeLessThan(1.2);
    expect(() => runOracleSe({ ...cell, beta: 0.1 }, 'unit', 0, 'p6smoke')).toThrow(/design-null/);
  });
});

describe('θ_E3 targets (pooled moments, batch-means MCSE)', () => {
  const looks = [60, 180, 365];
  const common = {
    looks,
    domains: ['reaction', 'attention'] as const,
    conditioning: 'm1' as const,
    datasets: 120,
    batches: 10,
  };

  it('design null: |θ̂| < 4·MCSE at every look, flagged design-null', () => {
    const cell = {
      days: 365,
      psi: 0.6,
      reliability: 0.7,
      rhoX: 0.5,
      beta: 0,
      missing: 'mcar' as const,
      reportRatio: 0,
      stress: 'none' as const,
    };
    const est = estimateTargets(cell, {
      ...common,
      seedPrefix: 'p6smoke|target-test|null',
    });
    expect(est).toHaveLength(6);
    for (const e of est) {
      expect(e.designNull).toBe(true);
      expect(classifyTarget(e)).toBe('design-null');
      expect(Math.abs(e.theta)).toBeLessThan(4 * e.mcse);
      expect(e.mcse).toBeGreaterThan(0);
    }
    // Rows grow with the look.
    expect(est[0]!.meanRows).toBeLessThan(est[4]!.meanRows);
  });

  it('effect without confounding: target near β in the effect domain, design null elsewhere', () => {
    const cell = {
      days: 365,
      psi: 0.3,
      reliability: 1,
      rhoX: 0.3,
      beta: 0.3,
      missing: 'none' as const,
      reportRatio: 0,
      stress: 'none' as const,
    };
    const est = estimateTargets(cell, {
      ...common,
      looks: [365],
      seedPrefix: 'p6smoke|target-test|effect',
    });
    const reaction = est.find((e) => e.domain === 'reaction')!;
    const attention = est.find((e) => e.domain === 'attention')!;
    expect(reaction.designNull).toBe(false);
    expect(Math.abs(reaction.theta - 0.3)).toBeLessThan(0.03);
    expect(classifyTarget(reaction)).toBe('positive');
    expect(equivalenceTruth(reaction, 0.1)).toBe('outside');
    expect(attention.designNull).toBe(true);
  });

  it('multi-spec block targets: one spec equals estimateTargets; batching by blocks; stage-2 rule', () => {
    const cell = {
      days: 365,
      psi: 0.6,
      reliability: 0.7,
      rhoX: 0.5,
      beta: 0.2,
      missing: 'mcar' as const,
      reportRatio: 0.2,
      stress: 'none' as const,
    };
    const specs = [
      { name: 'm1', conditioning: 'm1' as const },
      { name: 'v0', conditioning: 'v0' as const },
      { name: 'dyn', conditioning: 'm1' as const, laggedOutcome: true },
    ];
    const prefix = 'p6smoke|target-test|multi';
    const blocks = accumulateTargetBlocks(cell, specs, [120, 365], common.domains, prefix, 0, 60, 6);
    expect(blocks).toHaveLength(10);
    const multi = finalizeTargets(cell, blocks, specs, [120, 365], common.domains, 10);
    expect(multi).toHaveLength(3 * 2 * 2);
    for (const spec of specs) {
      const single = estimateTargets(cell, {
        looks: [120, 365],
        domains: common.domains,
        conditioning: spec.conditioning,
        laggedOutcome: spec.laggedOutcome,
        datasets: 60,
        batches: 10,
        seedPrefix: prefix,
      });
      for (const e of single) {
        const m = multi.find((x) => x.spec === spec.name && x.look === e.look && x.domain === e.domain)!;
        expect(m.theta).toBeCloseTo(e.theta, 12);
        expect(m.mcse).toBeCloseTo(e.mcse, 12);
        expect(m.meanRows).toBeCloseTo(e.meanRows, 12);
        expect(m.batchThetas).toHaveLength(10);
      }
    }
    // Extending the run: blocks of later datasets append; 5 batches of 2 blocks give the same pooled θ.
    const more = accumulateTargetBlocks(cell, specs, [120, 365], common.domains, prefix, 60, 120, 6);
    const pooled = finalizeTargets(cell, [...blocks, ...more], specs, [120, 365], common.domains, 5);
    const pooled20 = finalizeTargets(cell, [...blocks, ...more], specs, [120, 365], common.domains, 20);
    pooled.forEach((e, i) => expect(e.theta).toBeCloseTo((pooled20[i] as typeof e).theta, 12));
    expect(() => finalizeTargets(cell, blocks, specs, [365], common.domains, 3)).toThrow(/multiple/);
    expect(stageTwoDatasets(1000, 0.004, 0.005, 1000, 8000)).toBe(1000);
    expect(stageTwoDatasets(1000, 0.011, 0.005, 1000, 8000)).toBe(5000);
    expect(stageTwoDatasets(1000, 0.05, 0.005, 1000, 8000)).toBe(8000);
    expect(stageTwoDatasets(1000, NaN, 0.005, 1000, 8000)).toBe(8000);
  });

  it('confounding is never a design null, even with β = 0', () => {
    expect(
      isDesignNull(
        {
          days: 120,
          psi: 0.3,
          reliability: 1,
          rhoX: 0.3,
          beta: 0,
          missing: 'none',
          reportRatio: 0,
          stress: 'confound-weak',
        },
        0,
      ),
    ).toBe(false);
    expect(
      isDesignNull(
        {
          days: 120,
          psi: 0.3,
          reliability: 1,
          rhoX: 0.3,
          beta: 0,
          missing: 'informative',
          reportRatio: 0,
          stress: 'none',
        },
        0,
      ),
    ).toBe(false);
    expect(
      isDesignNull(
        {
          days: 120,
          psi: 0.3,
          reliability: 1,
          rhoX: 0.3,
          beta: 0,
          missing: 'none',
          reportRatio: 0,
          stress: 'feedback',
        },
        0,
      ),
    ).toBe(false);
  });
});

describe('B1 and R1/R2 prototypes', () => {
  it('B1 favours the model with X when X has a large effect', () => {
    const ds = simulateP6(
      {
        days: 365,
        psi: 0.3,
        reliability: 1,
        rhoX: 0.3,
        beta: 0.6,
        missing: 'none',
        reportRatio: 0,
        stress: 'none',
      },
      'p6smoke|b1|a',
    );
    const rows = buildE3Rows(ds.days, 'reaction', {
      conditioning: 'm1',
      laggedOutcome: true,
    });
    const r = b1Prequential(rows);
    expect(r.status).toBe('ok');
    expect(r.meanDiff).toBeGreaterThan(0);
    expect(r.p).toBeLessThan(0.01);
  });

  it('R1 detects a randomized effect and R2 recovers β approximately', () => {
    // ITT ≈ −0.3 × 2 = −0.6 (less where the true exposure is clamped at 0); SE ≈ 0.11 at n ≈ 364.
    const ds = simulateP6(
      {
        days: 365,
        psi: 0.3,
        reliability: 1,
        rhoX: 0.3,
        beta: 0.3,
        missing: 'none',
        reportRatio: 0,
        stress: 'none',
        assignment: { p: 0.5, shiftMin: 60 },
      },
      'p6smoke|r1|a',
    );
    const rows = buildIttRows(ds.days, ds.assignment!, 'reaction');
    const r = r1Randomization(rows, 0.5, 7, 199);
    expect(r.status).toBe('ok');
    expect(r.itt).toBeLessThan(0);
    expect(r.p).toBeLessThan(0.05);
    expect(Math.abs(r.ivRatio - 0.3)).toBeLessThan(0.15);
  });
});
