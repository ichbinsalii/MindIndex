import { describe, expect, it } from '@jest/globals';
import { hashStringToSeed, mulberry32, pick, randInt, shuffle } from '@/core/statistics';

describe('mulberry32', () => {
  it('produces the exact known sequence for seed 42', () => {
    const r = mulberry32(42);
    expect(r()).toBe(0.6011037519201636);
    expect(r()).toBe(0.44829055899754167);
    expect(r()).toBe(0.8524657934904099);
  });

  it('produces the exact known sequence for seed 1', () => {
    const r = mulberry32(1);
    expect(r()).toBe(0.6270739405881613);
    expect(r()).toBe(0.002735721180215478);
  });

  it('is deterministic and independent between instances', () => {
    const a = mulberry32(123);
    const b = mulberry32(123);
    const sa = Array.from({ length: 50 }, () => a());
    const sb = Array.from({ length: 50 }, () => b());
    expect(sa).toEqual(sb);
  });

  it('stays in [0, 1)', () => {
    const r = mulberry32(99);
    for (let i = 0; i < 10000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('handles non-finite seeds deterministically', () => {
    expect(mulberry32(NaN)()).toBe(mulberry32(0)());
    expect(mulberry32(Infinity)()).toBe(mulberry32(0)());
  });
});

describe('hashStringToSeed', () => {
  it('matches FNV-1a reference values', () => {
    expect(hashStringToSeed('')).toBe(2166136261);
    expect(hashStringToSeed('a')).toBe(3826002220);
  });
  it('is stable and unsigned', () => {
    expect(hashStringToSeed('mindindex')).toBe(1334850623);
    expect(hashStringToSeed('session-1')).not.toBe(hashStringToSeed('session-2'));
    expect(hashStringToSeed('x')).toBeGreaterThanOrEqual(0);
  });
});

describe('randInt', () => {
  it('is deterministic with a fixed seed', () => {
    const r = mulberry32(123);
    expect([randInt(r, 1, 6), randInt(r, 1, 6), randInt(r, 1, 6)]).toEqual([5, 2, 3]);
  });
  it('covers the inclusive range', () => {
    const r = mulberry32(5);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) seen.add(randInt(r, 0, 3));
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });
  it('returns min when min === max, even if rng returns 1', () => {
    expect(randInt(() => 0.5, 7, 7)).toBe(7);
    expect(randInt(() => 1, 0, 9)).toBe(9);
  });
  it('throws on invalid ranges', () => {
    const r = mulberry32(1);
    expect(() => randInt(r, 5, 1)).toThrow(RangeError);
    expect(() => randInt(r, 0.5, 2)).toThrow(RangeError);
  });
});

describe('shuffle', () => {
  it('produces the exact known permutation for seed 7', () => {
    expect(shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], mulberry32(7))).toEqual([7, 6, 9, 2, 3, 4, 5, 8, 10, 1]);
  });
  it('does not mutate and preserves elements', () => {
    const src = [1, 2, 3, 4, 5];
    const out = shuffle(src, mulberry32(3));
    expect(src).toEqual([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual(src);
  });
  it('handles empty and single arrays', () => {
    expect(shuffle([], mulberry32(1))).toEqual([]);
    expect(shuffle(['a'], mulberry32(1))).toEqual(['a']);
  });
});

describe('pick', () => {
  it('returns undefined for empty arrays', () => {
    expect(pick([], mulberry32(1))).toBeUndefined();
  });
  it('is deterministic', () => {
    expect(pick(['a', 'b', 'c'], mulberry32(42))).toBe(pick(['a', 'b', 'c'], mulberry32(42)));
    expect(['a', 'b', 'c']).toContain(pick(['a', 'b', 'c'], mulberry32(42)));
  });
});
