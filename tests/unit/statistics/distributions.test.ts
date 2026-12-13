import { describe, expect, it } from '@jest/globals';
import {
  correlationPValue,
  invNormCdf,
  lnGamma,
  normCdf,
  regularizedIncompleteBeta,
  studentTCdf,
  studentTTwoSidedP,
} from '@/core/statistics';

describe('normCdf', () => {
  it('matches reference values', () => {
    expect(normCdf(0)).toBeCloseTo(0.5, 15);
    expect(normCdf(1)).toBeCloseTo(0.841344746068543, 14);
    expect(normCdf(-1)).toBeCloseTo(0.158655253931457, 14);
    expect(normCdf(1.959963984540054)).toBeCloseTo(0.975, 14);
    expect(normCdf(-3)).toBeCloseTo(0.0013498980316301, 15);
  });
  it('keeps relative precision far in the lower tail', () => {
    const v = normCdf(-8) as number;
    expect(Math.abs(v - 6.22096057427178e-16) / 6.22096057427178e-16).toBeLessThan(1e-6);
  });
  it('saturates and rejects non-finite input', () => {
    expect(normCdf(40)).toBe(1);
    expect(normCdf(-40)).toBe(0);
    expect(normCdf(NaN)).toBeNull();
    expect(normCdf(Infinity)).toBeNull();
  });
});

describe('invNormCdf', () => {
  it('matches reference quantiles to ~1e-9', () => {
    expect(invNormCdf(0.975)).toBeCloseTo(1.959963985, 9);
    expect(invNormCdf(0.5)).toBe(0);
    expect(invNormCdf(0.001)).toBeCloseTo(-3.090232306167813, 9);
    expect(invNormCdf(0.95)).toBeCloseTo(1.6448536269514722, 9);
    expect(invNormCdf(0.025)).toBeCloseTo(-1.959963984540054, 9);
  });
  it('is antisymmetric', () => {
    for (const p of [0.01, 0.1, 0.3, 0.49]) {
      expect((invNormCdf(p) as number) + (invNormCdf(1 - p) as number)).toBeCloseTo(0, 12);
    }
  });
  it('round-trips with normCdf', () => {
    for (const p of [1e-8, 0.001, 0.02425, 0.2, 0.5, 0.8, 0.97575, 0.999]) {
      expect(normCdf(invNormCdf(p) as number)).toBeCloseTo(p, 12);
    }
  });
  it('null outside (0, 1)', () => {
    expect(invNormCdf(0)).toBeNull();
    expect(invNormCdf(1)).toBeNull();
    expect(invNormCdf(-0.5)).toBeNull();
    expect(invNormCdf(NaN)).toBeNull();
  });
});

describe('lnGamma / incomplete beta', () => {
  it('lnGamma reference values', () => {
    expect(lnGamma(5)).toBeCloseTo(Math.log(24), 12);
    expect(lnGamma(0.5)).toBeCloseTo(0.5 * Math.log(Math.PI), 12);
    expect(lnGamma(1)).toBeCloseTo(0, 12);
  });
  it('I_x(a,b) reference values', () => {
    expect(regularizedIncompleteBeta(0.5, 2, 3)).toBeCloseTo(0.6875, 12);
    expect(regularizedIncompleteBeta(0.3, 1, 1)).toBeCloseTo(0.3, 12);
    expect(regularizedIncompleteBeta(0, 2, 2)).toBe(0);
    expect(regularizedIncompleteBeta(1, 2, 2)).toBe(1);
  });
  it('symmetry I_x(a,b) = 1 - I_{1-x}(b,a)', () => {
    const a = regularizedIncompleteBeta(0.7, 3.5, 1.2) as number;
    const b = regularizedIncompleteBeta(0.3, 1.2, 3.5) as number;
    expect(a + b).toBeCloseTo(1, 12);
  });
  it('null for invalid arguments', () => {
    expect(regularizedIncompleteBeta(-0.1, 1, 1)).toBeNull();
    expect(regularizedIncompleteBeta(0.5, 0, 1)).toBeNull();
    expect(regularizedIncompleteBeta(NaN, 1, 1)).toBeNull();
  });
});

describe('Student t', () => {
  it('CDF reference values', () => {
    expect(studentTCdf(0, 5)).toBeCloseTo(0.5, 14);
    expect(studentTCdf(2, 10)).toBeCloseTo(0.9633059826, 9);
    expect(studentTCdf(-2, 10)).toBeCloseTo(1 - 0.9633059826, 9);
    // df = 1 is Cauchy: F(1) = 0.75
    expect(studentTCdf(1, 1)).toBeCloseTo(0.75, 12);
  });
  it('two-sided p at the 0.05 critical value', () => {
    expect(studentTTwoSidedP(2.228138851986, 10)).toBeCloseTo(0.05, 9);
  });
  it('null for invalid input', () => {
    expect(studentTCdf(1, 0)).toBeNull();
    expect(studentTCdf(NaN, 3)).toBeNull();
    expect(studentTTwoSidedP(1, -1)).toBeNull();
  });
});

describe('correlationPValue', () => {
  it('r = 0.5, n = 20 → p ≈ 0.0248', () => {
    expect(correlationPValue(0.5, 20)).toBeCloseTo(0.024769558804, 9);
    expect(correlationPValue(-0.5, 20)).toBeCloseTo(0.024769558804, 9);
  });
  it('r = 0.3, n = 30', () => {
    expect(correlationPValue(0.3, 30)).toBeCloseTo(0.1072459, 6);
  });
  it('edge values', () => {
    expect(correlationPValue(0, 10)).toBe(1);
    expect(correlationPValue(1, 10)).toBe(0);
  });
  it('null for invalid input', () => {
    expect(correlationPValue(0.5, 2)).toBeNull();
    expect(correlationPValue(1.2, 10)).toBeNull();
    expect(correlationPValue(NaN, 10)).toBeNull();
    expect(correlationPValue(0.5, Infinity)).toBeNull();
  });
});
