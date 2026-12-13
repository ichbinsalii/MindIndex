import { describe, expect, it } from '@jest/globals';
import type { SessionStatus, TrialRecord } from '@/core/assessment-engine/types';
import { computeSessionMetrics, type SessionMetricsInput } from '@/core/scoring-engine';
import { dPrime } from '@/core/statistics';
import { buildTrials, GOOD_TIMING, goNoGo, repeat, rtHits, timing } from './fixtures';

function input(
  assessmentId: SessionMetricsInput['assessmentId'],
  trials: TrialRecord[],
  over: Partial<SessionMetricsInput> = {},
): SessionMetricsInput {
  return {
    assessmentId,
    trials,
    timeLimitMs: null,
    timing: GOOD_TIMING,
    interruptionCount: 0,
    status: 'completed' as SessionStatus,
    ...over,
  };
}

describe('computeSessionMetrics — reaction_time', () => {
  it('computes median, MAD, lapses and counts from valid hits only', () => {
    const trials = buildTrials([
      ...repeat({ outcome: 'hit', rtMs: 999, practice: true }, 3), // practice: ignored
      ...rtHits(10), // 250..340
      { outcome: 'hit', rtMs: 600 }, // lapse
      { outcome: 'hit', rtMs: 80 }, // < 100 ms: excluded from RT stats
      { outcome: 'hit', rtMs: 700, flags: ['timing_unstable'] },
      { outcome: 'hit', rtMs: 120, flags: ['anticipation'] },
      { outcome: 'hit', rtMs: 200, flags: ['interrupted'] }, // not scored at all
      { outcome: 'false_start', rtMs: -50 },
    ]);
    const r = computeSessionMetrics(input('reaction_time', trials));
    // valid RTs: 250..340 and 600 → 11 values, median = 300
    expect(r.metrics.rt_median_ms).toBe(300);
    // |dev| = 50,40,30,20,10,0,10,20,30,40,300 → median 30
    expect(r.metrics.rt_mad_ms).toBe(30);
    expect(r.metrics.lapse_count).toBe(1);
    expect(r.metrics.false_start_count).toBe(1);
    expect(r.metrics.scored_trial_count).toBe(15);
    expect(r.metrics.valid_trial_count).toBe(11);
    expect(r.validity).toEqual({ valid: true, reasons: [] });
    expect(r.quality).toBe('usable');
  });

  it('is invalid with too few valid RTs', () => {
    const r = computeSessionMetrics(input('reaction_time', buildTrials(rtHits(7))));
    expect(r.validity.valid).toBe(false);
    expect(r.validity.reasons).toContain('too_few_valid_trials');
    expect(r.quality).toBe('invalid');
    expect(r.metrics.rt_median_ms).toBe(280); // raw preserved
  });

  it('is invalid when valid RTs < 60% of scored trials', () => {
    const trials = buildTrials([...rtHits(8), ...repeat({ outcome: 'miss' }, 6)]);
    const r = computeSessionMetrics(input('reaction_time', trials));
    expect(r.validity.reasons).toEqual(['low_valid_trial_ratio']);
  });

  it('attributes a failed run with many timing-unstable trials to timing first', () => {
    const trials = buildTrials([...rtHits(8), ...repeat({ outcome: 'hit', rtMs: 280, flags: ['timing_unstable'] }, 8)]);
    const r = computeSessionMetrics(input('reaction_time', trials));
    expect(r.validity.valid).toBe(false);
    expect(r.validity.reasons[0]).toBe('timing_poor');
    expect(r.validity.reasons).toContain('low_valid_trial_ratio');
  });

  it('is invalid when false starts exceed 30%', () => {
    const trials = buildTrials([...rtHits(10), ...repeat({ outcome: 'false_start', rtMs: -20 }, 5)]);
    const r = computeSessionMetrics(input('reaction_time', trials));
    expect(r.validity.reasons).toContain('too_many_false_starts');
  });

  it('all false starts → invalid, no RT metrics, no NaN', () => {
    const trials = buildTrials(repeat({ outcome: 'false_start', rtMs: -30 }, 12));
    const r = computeSessionMetrics(input('reaction_time', trials));
    expect(r.metrics.rt_median_ms).toBeUndefined();
    expect(r.metrics.rt_mad_ms).toBeUndefined();
    expect(r.metrics.false_start_count).toBe(12);
    expect(r.metrics.valid_trial_count).toBe(0);
    expect(r.validity.reasons).toEqual(
      expect.arrayContaining(['too_few_valid_trials', 'low_valid_trial_ratio', 'too_many_false_starts']),
    );
    Object.values(r.metrics).forEach((v) => expect(Number.isFinite(v)).toBe(true));
  });

  it('empty trials → invalid with no_scored_trials', () => {
    const r = computeSessionMetrics(input('reaction_time', []));
    expect(r.validity.reasons).toContain('no_scored_trials');
    expect(r.metrics.scored_trial_count).toBe(0);
  });

  it('poor timing invalidates; fair timing limits', () => {
    const t = buildTrials(rtHits(10));
    const poor = computeSessionMetrics(input('reaction_time', t, { timing: timing('poor') }));
    expect(poor.validity.reasons).toEqual(['timing_poor']);
    expect(poor.quality).toBe('invalid');
    const fair = computeSessionMetrics(input('reaction_time', t, { timing: timing('fair') }));
    expect(fair.validity.valid).toBe(true);
    expect(fair.quality).toBe('limited');
  });

  it('interruptions on a completed session → limited', () => {
    const r = computeSessionMetrics(input('reaction_time', buildTrials(rtHits(10)), { interruptionCount: 1 }));
    expect(r.quality).toBe('limited');
    expect(r.validity.valid).toBe(true);
  });

  it.each<SessionStatus>(['interrupted', 'abandoned', 'invalid'])(
    'status %s → invalid with reason = status, raw metrics still computed',
    (status) => {
      const r = computeSessionMetrics(input('reaction_time', buildTrials(rtHits(10)), { status }));
      expect(r.validity.valid).toBe(false);
      expect(r.validity.reasons[0]).toBe(status);
      expect(r.quality).toBe('invalid');
      expect(r.metrics.rt_median_ms).toBe(295);
    },
  );

  it('is deterministic', () => {
    const t = buildTrials([...rtHits(12), { outcome: 'false_start', rtMs: -5 }]);
    expect(computeSessionMetrics(input('reaction_time', t))).toEqual(
      computeSessionMetrics(input('reaction_time', t)),
    );
  });
});

describe('computeSessionMetrics — sustained_attention', () => {
  it('computes rates, RT stats and d′', () => {
    const trials = buildTrials([
      ...goNoGo({ hits: 18, misses: 2, fa: 1, cr: 7 }),
      { outcome: 'hit', expectsResponse: true, rtMs: 350, practice: true },
    ]);
    const r = computeSessionMetrics(input('sustained_attention', trials));
    expect(r.metrics.omission_rate).toBeCloseTo(0.1, 12);
    expect(r.metrics.commission_rate).toBeCloseTo(1 / 8, 12);
    expect(r.metrics.go_rt_median_ms).toBe(350);
    expect(r.metrics.go_rt_cv).toBe(0);
    expect(r.metrics.dprime).toBeCloseTo(dPrime(18, 2, 1, 7) as number, 12);
    expect(r.validity.valid).toBe(true);
  });

  it('go_rt_cv requires ≥ 5 valid go RTs', () => {
    const trials = buildTrials([
      ...goNoGo({ hits: 4, misses: 0, fa: 0, cr: 5 }),
      ...repeat({ outcome: 'hit', expectsResponse: true, rtMs: 300, flags: ['timing_unstable'] }, 16),
    ]);
    const r = computeSessionMetrics(input('sustained_attention', trials));
    expect(r.metrics.go_rt_cv).toBeUndefined();
    expect(r.metrics.go_rt_median_ms).toBe(350);
  });

  it('zero no-go trials → no commission rate, no d′, invalid', () => {
    const r = computeSessionMetrics(
      input('sustained_attention', buildTrials(goNoGo({ hits: 25, misses: 0, fa: 0, cr: 0 }))),
    );
    expect(r.metrics.commission_rate).toBeUndefined();
    expect(r.metrics.dprime).toBeUndefined();
    expect(r.validity.reasons).toEqual(['too_few_nogo_trials']);
  });

  it('too few go trials and high omission rate', () => {
    const r = computeSessionMetrics(
      input('sustained_attention', buildTrials(goNoGo({ hits: 5, misses: 5, fa: 0, cr: 6 }))),
    );
    expect(r.validity.reasons).toEqual(['too_few_go_trials', 'high_omission_rate']);
  });

  it('poor timing only limits non-RT-primary tasks', () => {
    const t = buildTrials(goNoGo({ hits: 20, misses: 0, fa: 1, cr: 5 }));
    const r = computeSessionMetrics(input('sustained_attention', t, { timing: timing('poor') }));
    expect(r.validity.valid).toBe(true);
    expect(r.quality).toBe('limited');
    const f = computeSessionMetrics(input('sustained_attention', t, { timing: timing('fair') }));
    expect(f.quality).toBe('usable');
  });
});

describe('computeSessionMetrics — working_memory_nback', () => {
  it('computes hit/FA rates, accuracy, d′ and hit RT', () => {
    const trials = buildTrials([
      ...repeat({ outcome: 'hit', expectsResponse: true, rtMs: 600 }, 6),
      ...repeat({ outcome: 'miss', expectsResponse: true }, 2),
      ...repeat({ outcome: 'false_alarm', expectsResponse: false, rtMs: 500 }, 2),
      ...repeat({ outcome: 'correct_rejection', expectsResponse: false }, 10),
    ]);
    const r = computeSessionMetrics(input('working_memory_nback', trials));
    expect(r.metrics.nback_hit_rate).toBeCloseTo(0.75, 12);
    expect(r.metrics.nback_false_alarm_rate).toBeCloseTo(2 / 12, 12);
    expect(r.metrics.nback_accuracy).toBeCloseTo(16 / 20, 12);
    expect(r.metrics.nback_dprime).toBeCloseTo(dPrime(6, 2, 2, 10) as number, 12);
    expect(r.metrics.nback_rt_median_ms).toBe(600);
    expect(r.validity.valid).toBe(true);
  });

  it('no responses → invalid', () => {
    const trials = buildTrials([
      ...repeat({ outcome: 'miss', expectsResponse: true }, 5),
      ...repeat({ outcome: 'correct_rejection', expectsResponse: false }, 10),
    ]);
    const r = computeSessionMetrics(input('working_memory_nback', trials));
    expect(r.validity.reasons).toEqual(['no_responses']);
    expect(r.metrics.nback_rt_median_ms).toBeUndefined();
  });

  it('too few targets / non-targets', () => {
    const trials = buildTrials([
      ...repeat({ outcome: 'hit', expectsResponse: true }, 4),
      ...repeat({ outcome: 'correct_rejection', expectsResponse: false }, 9),
    ]);
    const r = computeSessionMetrics(input('working_memory_nback', trials));
    expect(r.validity.reasons).toEqual(['too_few_targets', 'too_few_nontargets']);
  });
});

describe('computeSessionMetrics — symbol_match', () => {
  const choice = (correct: number, incorrect: number) =>
    buildTrials([
      ...repeat({ outcome: 'correct', rtMs: 900 }, correct),
      ...repeat({ outcome: 'incorrect', rtMs: 1200 }, incorrect),
    ]);

  it('uses the time limit when given', () => {
    const r = computeSessionMetrics(input('symbol_match', choice(30, 3), { timeLimitMs: 90_000 }));
    expect(r.metrics.correct_per_min).toBeCloseTo(20, 12);
    expect(r.metrics.error_rate).toBeCloseTo(3 / 33, 12);
    expect(r.metrics.choice_rt_median_ms).toBe(900);
    expect(r.validity.valid).toBe(true);
  });

  it('falls back to onset→last-response span when no time limit', () => {
    // 12 trials, onsets 1000..23000, last response = 23000 + 1200 → span 23200 ms
    const r = computeSessionMetrics(input('symbol_match', choice(10, 2)));
    expect(r.metrics.correct_per_min).toBeCloseTo(10 / (23_200 / 60_000), 9);
  });

  it('high error rate and too few responses', () => {
    const r = computeSessionMetrics(input('symbol_match', choice(3, 6), { timeLimitMs: 60_000 }));
    expect(r.validity.reasons).toEqual(['too_few_responses', 'high_error_rate']);
  });

  it('no responses → no rate metrics, no NaN', () => {
    const trials = buildTrials(repeat({ outcome: 'incorrect', rtMs: null, response: null }, 0));
    const r = computeSessionMetrics(input('symbol_match', trials));
    expect(r.metrics.error_rate).toBeUndefined();
    expect(r.metrics.correct_per_min).toBeUndefined();
    expect(r.validity.reasons).toEqual(expect.arrayContaining(['no_scored_trials', 'no_duration']));
  });
});
