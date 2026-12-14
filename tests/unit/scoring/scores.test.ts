import { describe, expect, it } from '@jest/globals';
import {
  computeComposite,
  dataState,
  relativeScore,
  SCORING_VERSION,
  TASK_SCORING,
} from '@/core/scoring-engine';

describe('SCORING_VERSION and TASK_SCORING', () => {
  it('version is pinned', () => {
    expect(SCORING_VERSION).toBe('score-1.2.0');
  });
  it('maps tasks to domains/metrics/directions', () => {
    expect(TASK_SCORING.reaction_time).toMatchObject({ domain: 'reaction', primaryMetric: 'rt_median_ms', higherIsBetter: false });
    expect(TASK_SCORING.sustained_attention).toMatchObject({ domain: 'attention', primaryMetric: 'dprime', higherIsBetter: true });
    expect(TASK_SCORING.working_memory_nback).toMatchObject({ domain: 'working_memory', primaryMetric: 'nback_dprime', higherIsBetter: true });
    expect(TASK_SCORING.symbol_match).toMatchObject({ domain: 'processing_speed', primaryMetric: 'correct_per_min', higherIsBetter: true });
  });
  it('minScale floors', () => {
    expect(TASK_SCORING.reaction_time.minScale(200)).toBe(10);
    expect(TASK_SCORING.reaction_time.minScale(1000)).toBe(30);
    expect(TASK_SCORING.sustained_attention.minScale(3)).toBe(0.15);
    expect(TASK_SCORING.working_memory_nback.minScale(1)).toBe(0.15);
    expect(TASK_SCORING.symbol_match.minScale(20)).toBe(1);
    expect(TASK_SCORING.symbol_match.minScale(50)).toBeCloseTo(1.5, 12);
  });
});

describe('relativeScore', () => {
  const ref = { median: 300, scale: 20 };
  it('sign-adjusts so positive = better', () => {
    expect(relativeScore(280, ref, false)).toEqual({ z: 1, band: 'above_usual' });
    expect(relativeScore(320, ref, false)).toEqual({ z: -1, band: 'below_usual' });
    expect(relativeScore(320, ref, true)).toEqual({ z: 1, band: 'above_usual' });
    expect(relativeScore(310, ref, true)).toEqual({ z: 0.5, band: 'within_usual' });
  });
  it('rounds to 2 dp and clamps to ±4', () => {
    expect(relativeScore(301, { median: 300, scale: 3 }, true)?.z).toBe(0.33);
    expect(relativeScore(1000, ref, true)?.z).toBe(4);
    expect(relativeScore(1000, ref, false)?.z).toBe(-4);
  });
  it('exactly-at-median gives 0 (not -0)', () => {
    const r = relativeScore(300, ref, false);
    expect(Object.is(r?.z, 0)).toBe(true);
    expect(r?.band).toBe('within_usual');
  });
  it('band thresholds are inclusive at ±1 after rounding', () => {
    expect(relativeScore(319.95, ref, true)?.band).toBe('above_usual'); // 0.9975 → 1.00
    expect(relativeScore(319.8, ref, true)?.band).toBe('within_usual'); // 0.99
  });
  it('null for invalid input', () => {
    expect(relativeScore(NaN, ref, true)).toBeNull();
    expect(relativeScore(1, { median: 0, scale: 0 }, true)).toBeNull();
    expect(relativeScore(1, { median: 0, scale: -1 }, true)).toBeNull();
    expect(relativeScore(1, { median: Infinity, scale: 1 }, true)).toBeNull();
  });
});

describe('computeComposite', () => {
  it('requires ≥ 3 usable domains; limited does not count', () => {
    const r = computeComposite({
      reaction: { z: 1, quality: 'usable' },
      attention: { z: 1, quality: 'usable' },
      working_memory: { z: 1, quality: 'limited' },
      processing_speed: { z: 1, quality: 'invalid' },
    });
    expect(r).toEqual({ status: 'insufficient', reason: 'too_few_usable_domains', domainsUsed: ['reaction', 'attention'], required: 3 });
  });
  it('100 + 10·mean(z), rounded', () => {
    const r = computeComposite({
      reaction: { z: 0.5, quality: 'usable' },
      attention: { z: -0.25, quality: 'usable' },
      processing_speed: { z: 1, quality: 'usable' },
    });
    expect(r).toEqual({ status: 'ok', zMean: 0.42, index: 104, domainsUsed: ['reaction', 'attention', 'processing_speed'] });
  });
  it('clamps to [60, 140] and re-clamps unclamped z inputs', () => {
    const all = (z: number) => ({
      reaction: { z, quality: 'usable' as const },
      attention: { z, quality: 'usable' as const },
      working_memory: { z, quality: 'usable' as const },
    });
    expect(computeComposite(all(4))).toMatchObject({ index: 140 });
    expect(computeComposite(all(-4))).toMatchObject({ index: 60 });
    expect(computeComposite(all(50))).toMatchObject({ index: 140, zMean: 4 });
  });
  it('ignores non-finite z and respects custom minDomains', () => {
    const r = computeComposite(
      { reaction: { z: NaN, quality: 'usable' }, attention: { z: 0, quality: 'usable' } },
      { minDomains: 1 },
    );
    expect(r).toEqual({ status: 'ok', zMean: 0, index: 100, domainsUsed: ['attention'] });
    expect(computeComposite({})).toMatchObject({ status: 'insufficient', domainsUsed: [] });
  });
});

describe('dataState', () => {
  it('applies the documented precedence', () => {
    expect(dataState({ sessionStatus: 'interrupted', quality: 'invalid', baselineStatus: 'calibrating' })).toBe('interrupted');
    expect(dataState({ sessionStatus: 'completed', quality: 'usable', baselineStatus: 'calibrating' })).toBe('calibrating');
    expect(dataState({ sessionStatus: 'completed', quality: 'usable', baselineStatus: null })).toBe('calibrating');
    expect(dataState({ sessionStatus: null, quality: null, baselineStatus: 'established' })).toBe('insufficient_data');
    expect(dataState({ sessionStatus: 'abandoned', quality: 'invalid', baselineStatus: 'established' })).toBe('insufficient_data');
    expect(dataState({ sessionStatus: 'completed', quality: 'invalid', baselineStatus: 'established' })).toBe('insufficient_data');
    expect(dataState({ sessionStatus: 'completed', quality: 'limited', baselineStatus: 'established' })).toBe('limited');
    expect(dataState({ sessionStatus: 'completed', quality: 'usable', baselineStatus: 'provisional' })).toBe('limited');
    expect(dataState({ sessionStatus: 'completed', quality: 'usable', baselineStatus: 'established' })).toBe('usable');
  });
});
