import { describe, expect, it } from '@jest/globals';
import {
  clamp,
  coefficientOfVariation,
  finiteValues,
  iqr,
  isFiniteNumber,
  mad,
  mean,
  median,
  quantile,
  roundTo,
  sampleSd,
  scaledMad,
  sum,
} from '@/core/statistics';

const DIRTY = [1, NaN, 2, Infinity, 3, -Infinity, 4];

describe('finite filtering', () => {
  it('isFiniteNumber', () => {
    expect(isFiniteNumber(1)).toBe(true);
    expect(isFiniteNumber(NaN)).toBe(false);
    expect(isFiniteNumber(Infinity)).toBe(false);
    expect(isFiniteNumber('1')).toBe(false);
    expect(isFiniteNumber(null)).toBe(false);
  });
  it('finiteValues keeps order and drops null/undefined/non-finite', () => {
    expect(finiteValues([3, null, NaN, 1, undefined, Infinity, 2])).toEqual([3, 1, 2]);
  });
});

describe('sum / mean / sampleSd', () => {
  it('ignores non-finite values', () => {
    expect(sum(DIRTY)).toBe(10);
    expect(mean(DIRTY)).toBe(2.5);
  });
  it('returns null for empty input', () => {
    expect(mean([])).toBeNull();
    expect(mean([NaN])).toBeNull();
    expect(sampleSd([])).toBeNull();
  });
  it('sampleSd uses n-1 and needs n >= 2', () => {
    expect(sampleSd([5])).toBeNull();
    expect(sampleSd([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138089935, 8);
    expect(sampleSd([3, 3, 3])).toBe(0);
  });
  it('mean of single value', () => {
    expect(mean([7])).toBe(7);
  });
});

describe('median / quantile', () => {
  it('median odd/even/single/empty', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([9])).toBe(9);
    expect(median([])).toBeNull();
    expect(median(DIRTY)).toBe(2.5);
  });
  it('does not mutate input', () => {
    const xs = [3, 1, 2];
    median(xs);
    expect(xs).toEqual([3, 1, 2]);
  });
  it('quantile type 7 matches R/NumPy', () => {
    const xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(quantile(xs, 0)).toBe(1);
    expect(quantile(xs, 1)).toBe(10);
    expect(quantile(xs, 0.25)).toBeCloseTo(3.25, 12);
    expect(quantile(xs, 0.75)).toBeCloseTo(7.75, 12);
    expect(quantile(xs, 0.1)).toBeCloseTo(1.9, 12);
  });
  it('quantile rejects invalid p', () => {
    expect(quantile([1, 2], -0.1)).toBeNull();
    expect(quantile([1, 2], 1.1)).toBeNull();
    expect(quantile([1, 2], NaN)).toBeNull();
    expect(quantile([], 0.5)).toBeNull();
  });
});

describe('mad / scaledMad / iqr / cv', () => {
  it('mad is raw (no constant)', () => {
    // median 3, deviations [2,1,0,1,2] → 1
    expect(mad([1, 2, 3, 4, 5])).toBe(1);
    expect(scaledMad([1, 2, 3, 4, 5])).toBeCloseTo(1.4826, 12);
  });
  it('mad is robust to an outlier', () => {
    expect(mad([1, 2, 3, 4, 1000])).toBe(1);
  });
  it('all-equal values give MAD 0', () => {
    expect(mad([5, 5, 5, 5])).toBe(0);
    expect(scaledMad([5, 5, 5, 5])).toBe(0);
  });
  it('null for empty', () => {
    expect(mad([])).toBeNull();
    expect(scaledMad([NaN])).toBeNull();
    expect(iqr([])).toBeNull();
  });
  it('iqr', () => {
    expect(iqr([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toBeCloseTo(4.5, 12);
    expect(iqr([4])).toBe(0);
  });
  it('coefficientOfVariation', () => {
    expect(coefficientOfVariation([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138089935 / 5, 8);
    expect(coefficientOfVariation([1])).toBeNull();
    expect(coefficientOfVariation([-1, 1])).toBeNull();
    expect(coefficientOfVariation([-3, -1])).toBeNull();
  });
});

describe('roundTo / clamp', () => {
  it('rounds half away from zero and normalises -0', () => {
    expect(roundTo(1.005 * 100, 0)).toBe(100);
    expect(roundTo(0.125, 2)).toBe(0.13);
    expect(roundTo(-0.125, 2)).toBe(-0.13);
    expect(Object.is(roundTo(-0.001, 2), 0)).toBe(true);
  });
  it('clamp', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-5, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });
});
