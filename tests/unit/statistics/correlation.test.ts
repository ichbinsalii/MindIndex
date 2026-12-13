import { describe, expect, it } from '@jest/globals';
import {
  finitePairs,
  linearResiduals,
  pearson,
  ranks,
  spearman,
  theilSenSlope,
} from '@/core/statistics';

describe('ranks', () => {
  it('assigns average ranks to ties', () => {
    expect(ranks([10, 20, 20, 30])).toEqual([1, 2.5, 2.5, 4]);
    expect(ranks([5, 5, 5])).toEqual([2, 2, 2]);
  });
  it('ranks in input order', () => {
    expect(ranks([30, 10, 20])).toEqual([3, 1, 2]);
  });
  it('non-finite inputs get null and are skipped', () => {
    expect(ranks([3, NaN, 1])).toEqual([2, null, 1]);
  });
  it('empty', () => {
    expect(ranks([])).toEqual([]);
  });
});

describe('finitePairs', () => {
  it('drops incomplete pairs', () => {
    expect(finitePairs([1, NaN, 3], [4, 5, Infinity])).toEqual({ x: [1], y: [4] });
  });
  it('null on length mismatch', () => {
    expect(finitePairs([1], [1, 2])).toBeNull();
  });
});

describe('pearson', () => {
  it('matches a hand-computed value', () => {
    expect(pearson([1, 2, 3, 4, 5], [2, 4, 5, 4, 5])).toBeCloseTo(0.7745966692, 9);
  });
  it('perfect correlations', () => {
    expect(pearson([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 12);
    expect(pearson([1, 2, 3], [6, 4, 2])).toBeCloseTo(-1, 12);
  });
  it('null for n < 3 or zero variance', () => {
    expect(pearson([1, 2], [1, 2])).toBeNull();
    expect(pearson([1, 2, 3], [5, 5, 5])).toBeNull();
    expect(pearson([0.1, 0.1, 0.1, 0.1], [1, 2, 3, 4])).toBeNull();
    expect(pearson([1, 2, 3], [1, 2])).toBeNull();
  });
  it('ignores non-finite pairs', () => {
    expect(pearson([1, 2, NaN, 3, 4, 5], [2, 4, 9, 5, 4, 5])).toBeCloseTo(0.7745966692, 9);
  });
});

describe('spearman', () => {
  it('matches scipy.stats.spearmanr with ties', () => {
    expect(spearman([1, 2, 3, 4, 5], [5, 6, 7, 8, 7])).toBeCloseTo(0.8207826816681233, 12);
  });
  it('is invariant to monotone transforms', () => {
    const x = [1, 2, 3, 4, 5, 6];
    expect(spearman(x, x.map((v) => v ** 3))).toBeCloseTo(1, 12);
  });
  it('null for n < 3 or constant input', () => {
    expect(spearman([1, 2], [3, 4])).toBeNull();
    expect(spearman([1, 1, 1], [1, 2, 3])).toBeNull();
  });
});

describe('linearResiduals', () => {
  it('returns OLS residuals in input order', () => {
    const r = linearResiduals([1, 3, 2, 5], [0, 1, 2, 3]) as number[];
    expect(r).toHaveLength(4);
    [-0.1, 0.8, -1.3, 0.6].forEach((v, i) => expect(r[i]).toBeCloseTo(v, 12));
  });
  it('removes a perfect linear trend', () => {
    const r = linearResiduals([3, 5, 7, 9], [0, 1, 2, 3]) as number[];
    r.forEach((v) => expect(Math.abs(v)).toBeLessThan(1e-12));
  });
  it('zero-variance x → residuals around mean', () => {
    expect(linearResiduals([1, 2, 3], [5, 5, 5])).toEqual([-1, 0, 1]);
  });
  it('null for invalid input', () => {
    expect(linearResiduals([1], [1])).toBeNull();
    expect(linearResiduals([1, 2], [1])).toBeNull();
    expect(linearResiduals([1, NaN], [1, 2])).toBeNull();
  });
});

describe('theilSenSlope', () => {
  it('basic slope', () => {
    expect(theilSenSlope([1, 3, 2, 5, 4, 6])).toBe(1);
    expect(theilSenSlope([10, 8, 6, 4])).toBe(-2);
  });
  it('is robust to an outlier', () => {
    expect(theilSenSlope([0, 1, 2, 3, 100, 5])).toBe(1);
  });
  it('keeps index positions when skipping non-finite values', () => {
    expect(theilSenSlope([0, NaN, 4])).toBe(2);
  });
  it('null with fewer than 2 points', () => {
    expect(theilSenSlope([])).toBeNull();
    expect(theilSenSlope([1])).toBeNull();
    expect(theilSenSlope([1, NaN])).toBeNull();
  });
  it('constant series has slope 0', () => {
    expect(theilSenSlope([4, 4, 4])).toBe(0);
  });
});
