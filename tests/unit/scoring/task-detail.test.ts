import type { TrialRecord } from '@/core/assessment-engine/types';
import { summarizeQuality, summarizeTrials } from '@/features/analytics/taskDetail';
import type { StoredSession } from '@/services/database/repositories';

const trial = (p: Partial<TrialRecord>): TrialRecord => ({
  index: 0,
  practice: false,
  stimulus: 'go',
  expectsResponse: true,
  response: 'tap',
  onsetMs: 0,
  responseMs: 300,
  rtMs: 300,
  outcome: 'hit',
  flags: [],
  ...p,
});

describe('summarizeTrials', () => {
  it('excludes practice, interrupted, unstable and anticipatory trials from RTs', () => {
    const s = summarizeTrials([
      trial({ rtMs: 250 }),
      trial({ rtMs: 350 }),
      trial({ rtMs: 300 }),
      trial({ practice: true, rtMs: 900 }),
      trial({ flags: ['interrupted'], rtMs: 1000 }),
      trial({ flags: ['timing_unstable'], rtMs: 800 }),
      trial({ outcome: 'false_start', rtMs: 50, flags: ['anticipation'] }),
      trial({ outcome: 'miss', rtMs: null, response: null }),
    ]);
    expect(s.trials).toBe(6);
    expect(s.rts).toEqual([250, 300, 350]);
    expect(s.rtMedian).toBe(300);
    expect(s.outcomes).toEqual({ hit: 4, false_start: 1, miss: 1 });
  });

  it('handles sessions without responses', () => {
    expect(summarizeTrials([])).toMatchObject({ trials: 0, rts: [], rtMedian: null });
  });
});

describe('summarizeQuality', () => {
  const s = (p: Partial<StoredSession>) => ({ status: 'completed', quality: 'usable', invalidReasons: [], ...p }) as StoredSession;
  it('counts states and ranks reasons', () => {
    const q = summarizeQuality([
      s({}),
      s({ quality: 'limited' }),
      s({ quality: 'invalid', invalidReasons: ['too_many_false_starts'] }),
      s({ quality: 'invalid', invalidReasons: ['too_many_false_starts', 'timing_poor'] }),
      s({ status: 'interrupted', quality: 'invalid' }),
    ]);
    expect(q).toMatchObject({ runs: 5, usable: 1, limited: 1, notScored: 3 });
    expect(q.reasons[0]).toEqual({ reason: 'too_many_false_starts', count: 2 });
    expect(q.reasons.map((r) => r.reason)).toContain('interrupted');
  });
});
