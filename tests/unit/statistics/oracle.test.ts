/**
 * Reference oracle: our statistics against statsmodels, SciPy and NumPy.
 * Expected values come from tests/fixtures/oracle/statistics.json, written by
 * scripts/oracle/generate_fixtures.py (docs/TESTING.md, 'Reference oracle'). CI needs no Python.
 *
 * Tolerances are fixed per family and say how close an independent double-precision
 * implementation should be; a failure means a real disagreement, not noise. Do not widen one to
 * make a test pass without finding out which side is wrong.
 */
import { describe, expect, it } from '@jest/globals';

import {
  benjaminiHochberg,
  benjaminiYekutieli,
  calendarHacSlope,
  correlationPValue,
  dPrime,
  iqr,
  invNormCdf,
  mad,
  mannWhitney,
  median,
  normCdf,
  pearson,
  percentileInterval,
  quantile,
  ranks,
  sampleSd,
  spearman,
  standardizedRanks,
  studentTCdf,
  studentTTwoSidedP,
  theilSenSlope,
} from '@/core/statistics';

import oracle from '../../fixtures/oracle/statistics.json';

/** |a − e| ≤ abs + rel·|e|. Reports the case so a failure names its input. */
function expectClose(
  actual: number | null | undefined,
  expected: number,
  label: string,
  rel: number,
  abs = 0,
) {
  if (actual === null || actual === undefined || !Number.isFinite(actual)) {
    throw new Error(`${label}: got ${String(actual)}, expected ${expected}`);
  }
  const tol = abs + rel * Math.abs(expected);
  if (!(Math.abs(actual - expected) <= tol)) {
    throw new Error(
      `${label}: got ${actual}, expected ${expected} (|diff| ${Math.abs(actual - expected)} > ${tol})`,
    );
  }
}

/** JSON has no NaN; null in an input array stands for a non-finite value. */
const withNaN = (xs: readonly (number | null)[]) =>
  xs.map((v) => (v === null ? Number.NaN : v));

// Arithmetic on the same formula in a different order: agreement to ~1e-12 relative.
const ARITH = 1e-10;
// normCdf (Hart 5666) is ~1e-15 absolute but only ~1e-8 relative in the far tail: 8.9e-9 measured
// near |x| = 7.75. invNormCdf inherits a smaller part of it. See docs/KNOWN_ISSUES.md.
const NORM_TAIL = 2e-8;
const INV_NORM = 1e-9;

describe('oracle fixture', () => {
  it('records the generating library versions', () => {
    expect(oracle._meta.generator).toBe('scripts/oracle/generate_fixtures.py');
    expect(oracle._meta.statsmodels).toMatch(/^\d+\.\d+/);
    expect(oracle.hac.length).toBeGreaterThanOrEqual(10);
  });
});

describe('calendarHacSlope vs statsmodels cov_hac (Bartlett, no small-sample correction)', () => {
  it.each(oracle.hac.map((c) => [c.name, c] as const))('%s', (name, c) => {
    const r = calendarHacSlope(c.u, c.v, c.t, c.bandwidthDays);
    expect(r).not.toBeNull();
    expectClose(r!.beta, c.expected.beta, `${name} beta`, ARITH, 1e-14);
    expectClose(r!.se, c.expected.se, `${name} se`, ARITH);
    expectClose(r!.t, c.expected.t, `${name} t`, ARITH, 1e-12);
    expect(r!.n).toBe(c.expected.n);
  });
});

describe('ranks and correlations vs SciPy', () => {
  it.each(oracle.correlation.map((c) => [c.name, c] as const))(
    '%s',
    (name, c) => {
      const x = withNaN(c.x);
      const y = withNaN(c.y);
      const e = c.expected as Record<string, number | number[] | undefined>;
      expectClose(
        pearson(x, y),
        e.pearson as number,
        `${name} pearson`,
        ARITH,
        1e-14,
      );
      expectClose(
        spearman(x, y),
        e.spearman as number,
        `${name} spearman`,
        ARITH,
        1e-14,
      );
      if (Array.isArray(e.ranksX)) {
        const r = ranks(x);
        e.ranksX.forEach((v, i) => expect(r[i]).toBe(v));
        const z = standardizedRanks(x)!;
        (e.standardizedRanksX as number[]).forEach((v, i) =>
          expectClose(z[i], v, `${name} z[${i}]`, ARITH, 1e-13),
        );
      }
      if (typeof e.pearsonP === 'number') {
        // Incomplete beta vs SciPy's t distribution: both near double precision.
        expectClose(
          correlationPValue(e.pearson as number, x.length),
          e.pearsonP,
          `${name} pearson p`,
          1e-9,
          1e-15,
        );
        expectClose(
          correlationPValue(e.spearman as number, x.length),
          e.spearmanApproxP as number,
          `${name} spearman p`,
          1e-9,
          1e-15,
        );
      }
    },
  );
});

describe('distributions vs SciPy', () => {
  it('normCdf (Hart 5666), relative accuracy down to the smallest normal double', () => {
    for (const { x, p } of oracle.distributions.normCdf) {
      expectClose(normCdf(x), p, `normCdf(${x})`, NORM_TAIL);
    }
  });

  it('invNormCdf (Acklam + one Halley step)', () => {
    for (const { p, x } of oracle.distributions.invNormCdf) {
      expectClose(invNormCdf(p), x, `invNormCdf(${p})`, INV_NORM);
    }
  });

  it('Student t CDF and two-sided p', () => {
    for (const c of oracle.distributions.studentT) {
      expectClose(
        studentTCdf(c.t, c.df),
        c.cdf,
        `tCdf(${c.t}, ${c.df})`,
        1e-9,
        1e-15,
      );
      expectClose(
        studentTTwoSidedP(c.t, c.df),
        c.twoSidedP,
        `tP(${c.t}, ${c.df})`,
        1e-9,
        1e-15,
      );
    }
  });
});

describe('FDR adjustment vs statsmodels multipletests', () => {
  it.each(oracle.fdr.map((c) => [c.name, c] as const))('%s', (name, c) => {
    const bh = benjaminiHochberg(c.p);
    const by = benjaminiYekutieli(c.p);
    c.bh.forEach((q, i) =>
      expectClose(bh[i], q, `${name} bh[${i}]`, ARITH, 1e-15),
    );
    c.by.forEach((q, i) =>
      expectClose(by[i], q, `${name} by[${i}]`, ARITH, 1e-15),
    );
  });
});

describe('descriptive statistics vs NumPy / SciPy', () => {
  it.each(oracle.descriptive.map((c) => [c.name, c] as const))(
    '%s',
    (name, c) => {
      for (const { p, q } of c.quantiles)
        expectClose(quantile(c.x, p), q, `${name} q${p}`, ARITH, 1e-14);
      expectClose(median(c.x), c.median, `${name} median`, ARITH, 1e-14);
      expectClose(mad(c.x), c.mad, `${name} mad`, ARITH, 1e-14);
      expectClose(iqr(c.x), c.iqr, `${name} iqr`, ARITH, 1e-14);
      const pi = percentileInterval(c.x, 0.95)!;
      expectClose(pi[0], c.percentile95[0]!, `${name} pi lo`, ARITH, 1e-14);
      expectClose(pi[1], c.percentile95[1]!, `${name} pi hi`, ARITH, 1e-14);
      if ('sampleSd' in c && typeof c.sampleSd === 'number') {
        expectClose(sampleSd(c.x), c.sampleSd, `${name} sd`, ARITH, 1e-14);
      } else {
        expect(sampleSd(c.x)).toBeNull();
      }
    },
  );
});

describe('mannWhitney vs scipy.stats.mannwhitneyu (asymptotic, continuity, tie-corrected)', () => {
  it.each(oracle.mannWhitney.map((c) => [c.name, c] as const))(
    '%s',
    (name, c) => {
      const r = mannWhitney(c.a, c.b)!;
      expect(r).not.toBeNull();
      expectClose(r.u, c.expected.u, `${name} U`, 0, 1e-12);
      expectClose(r.p, c.expected.p, `${name} p`, 1e-9, 1e-15);
      expectClose(
        r.rankBiserial,
        c.expected.rankBiserial,
        `${name} rbc`,
        ARITH,
        1e-14,
      );
    },
  );
});

describe('theilSenSlope vs scipy.stats.theilslopes', () => {
  it.each(oracle.theilSen.map((c) => [c.name, c] as const))('%s', (name, c) => {
    expectClose(theilSenSlope(c.y), c.slope, `${name} slope`, ARITH, 1e-14);
  });
});

describe('dPrime vs SciPy norm.ppf (log-linear correction)', () => {
  it.each(oracle.dPrime.map((c) => [c.counts.join('/'), c] as const))(
    '%s',
    (name, c) => {
      const [h, m, fa, cr] = c.counts as [number, number, number, number];
      expectClose(
        dPrime(h, m, fa, cr),
        c.dPrime,
        `dPrime ${name}`,
        1e-12,
        1e-12,
      );
    },
  );
});
