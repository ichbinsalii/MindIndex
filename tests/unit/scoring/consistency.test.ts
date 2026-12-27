import {
  checkConsistency,
  computeSessionMetrics,
  MATCHING_ASSESSMENT_VERSIONS,
  MATCHING_SCORING_VERSIONS,
  metricValuesEqual,
  reconstructedOutcome,
  SCORING_VERSION,
  type ConsistencyInput,
} from '@/core/scoring-engine';
import type { SessionStatus } from '@/core/assessment-engine/types';

import { RECORDED_RUNS, type RecordedRun } from '../../helpers/recordedRuns';

/** What saveRun stores for a recorded run (the derivation is identical in every revision). */
function stored(r: RecordedRun, scoringVersion = SCORING_VERSION): ConsistencyInput {
  const res = computeSessionMetrics({ assessmentId: r.assessmentId, trials: r.trials, timeLimitMs: r.timeLimitMs, timing: r.timing, interruptionCount: r.interruptionCount, status: r.outcome });
  const status: SessionStatus = r.outcome === 'completed' ? (res.validity.valid ? 'completed' : 'invalid') : r.outcome;
  return {
    assessmentId: r.assessmentId,
    assessmentVersion: '1.0.0',
    scoringVersion,
    status,
    quality: status === 'completed' ? res.quality : 'invalid',
    invalidReasons: res.validity.reasons,
    metrics: res.metrics,
    trials: r.trials,
    timing: r.timing,
    interruptionCount: r.interruptionCount,
    timeLimitMs: r.timeLimitMs,
  };
}
const named = (name: string) => RECORDED_RUNS.find((r) => r.name === name) as RecordedRun;

describe('metric consistency (P0-4)', () => {
  it('the recorded runs cover every task and every stored status and quality', () => {
    const all = RECORDED_RUNS.map((r) => stored(r));
    expect(new Set(all.map((s) => s.assessmentId)).size).toBe(4);
    expect(new Set(all.map((s) => s.status))).toEqual(new Set(['completed', 'invalid', 'interrupted', 'abandoned']));
    expect(new Set(all.map((s) => s.quality))).toEqual(new Set(['usable', 'limited', 'invalid']));
  });

  it.each(RECORDED_RUNS.map((r) => [r.name, r] as const))('%s, as saved, is consistent', (_, r) => {
    expect(checkConsistency(stored(r))).toEqual({ state: 'consistent', reason: null, detail: null });
  });

  it('pins the matching versions to the protocol table', () => {
    expect(MATCHING_SCORING_VERSIONS).toEqual(['score-1.0.0', 'score-1.0.1', 'score-1.1.0', 'score-1.2.0', 'score-1.3.0', 'score-1.4.0', 'score-1.5.0', 'score-1.6.0', 'score-1.7.0', 'score-1.8.0', 'score-1.9.0']);
    expect(MATCHING_ASSESSMENT_VERSIONS).toEqual({
      reaction_time: ['1.0.0', '1.1.0'], sustained_attention: ['1.0.0'], working_memory_nback: ['1.0.0'], symbol_match: ['1.0.0'],
    });
    expect(Object.isFrozen(MATCHING_SCORING_VERSIONS)).toBe(true);
  });

  it('reconstructs the run outcome only where it can', () => {
    expect(reconstructedOutcome('completed')).toBe('completed');
    expect(reconstructedOutcome('invalid')).toBe('completed');
    expect(reconstructedOutcome('interrupted')).toBe('interrupted');
    expect(reconstructedOutcome('abandoned')).toBe('abandoned');
  });

  describe('inconsistent', () => {
    const base = () => stored(named('rt-usable'));
    it('an altered metric', () => {
      const s = base();
      s.metrics = { ...s.metrics, rt_median_ms: (s.metrics.rt_median_ms as number) - 30 };
      expect(checkConsistency(s)).toMatchObject({ state: 'inconsistent', reason: 'mismatch' });
    });
    it('an invalid run stored as completed, and its reverse', () => {
      const bad = stored(named('rt-invalid-false-starts'));
      expect(checkConsistency({ ...bad, status: 'completed', quality: 'usable', invalidReasons: [] }).state).toBe('inconsistent');
      expect(checkConsistency({ ...base(), status: 'invalid', quality: 'invalid' }).state).toBe('inconsistent');
    });
    it('an upgraded quality', () => {
      expect(checkConsistency({ ...stored(named('rt-limited-fair-timing')), quality: 'usable' }).state).toBe('inconsistent');
    });
    it('a missing or an extra metric key', () => {
      const s = base();
      const { rt_mad_ms: _drop, ...fewer } = s.metrics;
      expect(checkConsistency({ ...s, metrics: fewer }).detail).toMatch(/metric keys/);
      expect(checkConsistency({ ...s, metrics: { ...s.metrics, error_rate: 0 } }).state).toBe('inconsistent');
    });
    it('changed reasons', () => {
      expect(checkConsistency({ ...stored(named('att-invalid-omissions')), invalidReasons: ['too_few_go_trials'] }).state).toBe('inconsistent');
    });
  });

  describe('score-1.0.0 reasons allowance (only the documented attribution)', () => {
    const r = named('rt-invalid-unstable-above-25');
    const now = stored(r, 'score-1.0.0');
    it('the fixture triggers the attribution', () => {
      expect(now.invalidReasons[0]).toBe('timing_poor');
    });
    const before = { ...now, invalidReasons: now.invalidReasons.slice(1) };
    it('accepts the 1.0.0 list without the attribution', () => {
      expect(checkConsistency(before).state).toBe('consistent');
    });
    it('rejects the same difference for any later version', () => {
      expect(checkConsistency({ ...before, scoringVersion: 'score-1.0.1' }).state).toBe('inconsistent');
      expect(checkConsistency({ ...before, scoringVersion: 'score-1.6.0' }).state).toBe('inconsistent');
      expect(checkConsistency({ ...before, scoringVersion: 'score-1.7.0' }).state).toBe('inconsistent');
    });
    it('rejects any other 1.0.0 difference', () => {
      expect(checkConsistency({ ...now, invalidReasons: [...now.invalidReasons.slice(1).reverse(), 'x'] }).state).toBe('inconsistent');
    });
  });

  describe('not verifiable: no matching scorer, valid structure', () => {
    it.each(['score-0.9.0', 'score-2.0.0', 'score-1.7.0-beta', ''])('scoring version %p', (v) => {
      expect(checkConsistency({ ...stored(named('wm-usable')), scoringVersion: v })).toMatchObject({ state: 'not_verifiable', reason: 'version' });
    });
    it('checks reaction 1.1.0 like 1.0.0: only the timing of its trials differs (D-080)', () => {
      for (const assessmentVersion of ['1.0.0', '1.1.0']) {
        expect(checkConsistency({ ...stored(named('rt-usable')), assessmentVersion })).toEqual({ state: 'consistent', reason: null, detail: null });
      }
    });
    it('an assessment version the task never had', () => {
      expect(checkConsistency({ ...stored(named('sym-usable')), assessmentVersion: '1.1.0' })).toMatchObject({ state: 'not_verifiable', reason: 'version' });
    });
  });

  describe('unknown metric keys (review round 2, I2: protocol §3.2, pre-P0-4 import contract)', () => {
    const withKey = (x: ConsistencyInput) => ({ ...x, metrics: { ...x.metrics, future_metric: 1 } as never });
    it('under a matching scorer the key sets differ: inconsistent', () => {
      expect(checkConsistency(withKey(stored(named('att-usable'))))).toMatchObject({ state: 'inconsistent', reason: 'mismatch' });
    });
    it('under an unsupported version nothing is recomputed: not verifiable', () => {
      expect(checkConsistency({ ...withKey(stored(named('att-usable'))), scoringVersion: 'score-2.0.0' })).toMatchObject({ state: 'not_verifiable', reason: 'version' });
      expect(checkConsistency({ ...withKey(stored(named('att-usable'))), assessmentVersion: '2.0.0' })).toMatchObject({ state: 'not_verifiable', reason: 'version' });
    });
    it('a non-finite value under an unknown key is still structurally invalid', () => {
      expect(checkConsistency({ ...stored(named('att-usable')), scoringVersion: 'score-2.0.0', metrics: { future_metric: Number.NaN } as never })).toMatchObject({ state: 'not_verifiable', reason: 'malformed' });
    });
    it('a missing metric under a matching scorer is inconsistent', () => {
      const x = stored(named('att-usable'));
      const { dprime: _d, ...rest } = x.metrics;
      expect(checkConsistency({ ...x, metrics: rest })).toMatchObject({ state: 'inconsistent', reason: 'mismatch' });
    });
  });

  describe('structurally invalid (malformed)', () => {
    const s = () => stored(named('att-usable'));
    const cases: [string, (x: ConsistencyInput) => ConsistencyInput][] = [
      ['a NaN metric', (x) => ({ ...x, metrics: { ...x.metrics, dprime: Number.NaN } })],
      ['an infinite metric', (x) => ({ ...x, metrics: { ...x.metrics, dprime: Number.POSITIVE_INFINITY } })],
      ['a null metric', (x) => ({ ...x, metrics: { ...x.metrics, dprime: null as unknown as number } })],
      ['no trials on a completed run', (x) => ({ ...x, trials: [] })],
      ['missing trials on a completed run', (x) => ({ ...x, trials: undefined })],
      ['an unknown flag', (x) => ({ ...x, trials: x.trials!.map((t, i) => (i === 3 ? { ...t, flags: ['hacked' as never] } : t)) })],
      ['a non-finite onset', (x) => ({ ...x, trials: x.trials!.map((t, i) => (i === 0 ? { ...t, onsetMs: Number.NaN } : t)) })],
      ['an unknown outcome', (x) => ({ ...x, trials: x.trials!.map((t, i) => (i === 0 ? { ...t, outcome: 'win' as never } : t)) })],
      ['a duplicate trial index', (x) => ({ ...x, trials: x.trials!.map((t, i) => (i === 1 ? { ...t, index: 0 } : t)) })],
      ['an unknown status', (x) => ({ ...x, status: 'great' as never })],
      ['an unknown timing quality', (x) => ({ ...x, timing: { ...x.timing, quality: 'perfect' as never } })],
      ['a negative interruption count', (x) => ({ ...x, interruptionCount: -1 })],
    ];
    it.each(cases)('%s', (_, mutate) => {
      expect(checkConsistency(mutate(s()))).toMatchObject({ state: 'not_verifiable', reason: 'malformed' });
    });
    it('symbol match without a time limit', () => {
      expect(checkConsistency({ ...stored(named('sym-usable')), timeLimitMs: null })).toMatchObject({ reason: 'malformed', detail: 'timeLimitMs' });
    });
    it('an abandoned run with no trials is structurally fine', () => {
      const a = stored(named('rt-abandoned'));
      expect(checkConsistency({ ...a, trials: [], metrics: { scored_trial_count: 0, valid_trial_count: 0, false_start_count: 0, lapse_count: 0 }, invalidReasons: ['abandoned', 'no_scored_trials', 'too_few_valid_trials'] }).reason).not.toBe('malformed');
    });
  });

  describe('tolerance boundary (protocol §3.2)', () => {
    it('relative 1e-9 with a floor of 1 for non-count metrics', () => {
      expect(metricValuesEqual('dprime', 0, 0.5e-9)).toBe(true);
      expect(metricValuesEqual('dprime', 0, 1e-9)).toBe(true);
      expect(metricValuesEqual('dprime', 0, 1.5e-9)).toBe(false);
      expect(metricValuesEqual('rt_median_ms', 4096, 4096 + 2e-6)).toBe(true);
      expect(metricValuesEqual('rt_median_ms', 4096, 4096 + 8e-6)).toBe(false);
    });
    it('exact for counts', () => {
      expect(metricValuesEqual('scored_trial_count', 14, 14)).toBe(true);
      expect(metricValuesEqual('scored_trial_count', 14, 14 + 1e-12)).toBe(false);
      expect(metricValuesEqual('lapse_count', 0, 1e-15)).toBe(false);
    });
    it('never equal for non-finite values', () => {
      expect(metricValuesEqual('dprime', Number.NaN, Number.NaN)).toBe(false);
    });
  });
});
