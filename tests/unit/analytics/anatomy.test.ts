import type { TrialRecord } from '@/core/assessment-engine/types';
import { computeSessionMetrics } from '@/core/scoring-engine';
import { summarizeTrials } from '@/features/analytics/taskDetail';

const response = (rtMs: number, params: Partial<TrialRecord> = {}): TrialRecord => ({
  rtMs, responseMs: rtMs, onsetMs: 0, practice: false, stimulus: 'signal', expectsResponse: true,
  response: 'tap', outcome: 'hit', flags: [], index: 0, ...params,
});

it('uses the same trials as the scoring engine, preserving original order and hiding unreliable times', () => {
  const trials = [
    response(99),
    response(500, { practice: true }),
    response(310, { flags: ['timing_unstable'] }),
    response(425, { flags: ['interrupted'] }),
    response(140, { flags: ['anticipation'] }),
    response(120, { outcome: 'false_start' }),
    ...[400, 250, 310, 210, 260, 350, 100, 440, 300].map((v) => response(v)),
  ];
  const { validity, metrics } = computeSessionMetrics({
    assessmentId: 'reaction_time', trials, status: 'completed', timeLimitMs: null,
    timing: { clock: 'demo', frameIntervalMedianMs: null, frameIntervalP95Ms: null, longFrameRatio: null, quality: 'good' },
    interruptionCount: 0,
  });
  const s = summarizeTrials(trials, 'reaction_time');
  expect(validity.valid).toBe(true);
  expect(s.rtMedian).toBe(metrics.rt_median_ms);
  expect(s.trials).toBe(metrics.scored_trial_count);
  expect(s.outcomes.false_start).toBe(metrics.false_start_count);
  expect(s.rts).toEqual([100, 210, 250, 260, 300, 310, 350, 400, 440]);
  expect(s.rows.slice(0, 6).map((r) => r.time)).toEqual([null, null, null, null, 400, 250]);
  expect(s.rows.filter((r) => r.middle).map((r) => r.time)).toEqual([300]);
});

it('marks exactly two positions for an even sample, including repeated times', () => {
  const s = summarizeTrials([270, 200, 270, 200].map((v) => response(v)), 'reaction_time');
  expect(s.rtMedian).toBe(235);
  expect(s.rows.map((row) => row.middle)).toEqual([true, false, false, true]);
});

it('uses timing only from hits on targets and correct symbol choices', () => {
  const trials = [
    response(210, { expectsResponse: false }),
    response(500, { outcome: 'correct', expectsResponse: null }),
    response(230), response(250, { outcome: 'false_alarm', expectsResponse: false }),
  ];
  expect(summarizeTrials(trials, 'sustained_attention').rts).toEqual([230]);
  expect(summarizeTrials(trials, 'working_memory_nback').rts).toEqual([230]);
  expect(summarizeTrials(trials, 'symbol_match').rts).toEqual([500]);
});
