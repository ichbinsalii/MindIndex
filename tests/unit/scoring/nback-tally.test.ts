import type { TrialRecord } from '@/core/assessment-engine/types';
import { nbackTally } from '@/core/scoring-engine';

let i = 0;
function trial(outcome: TrialRecord['outcome'], expectsResponse: boolean, extra: Partial<TrialRecord> = {}): TrialRecord {
  i += 1;
  return {
    index: i,
    practice: false,
    stimulus: 'K',
    expectsResponse,
    response: outcome === 'hit' || outcome === 'false_alarm' ? 'match' : null,
    onsetMs: i * 1000,
    responseMs: null,
    rtMs: null,
    outcome,
    flags: [],
    ...extra,
  };
}

describe('nbackTally', () => {
  it('counts targets, caught matches and taps on non-matches among scored trials', () => {
    const trials = [
      trial('hit', true),
      trial('hit', true),
      trial('miss', true),
      trial('false_alarm', false),
      trial('correct_rejection', false),
      trial('correct_rejection', false),
    ];
    expect(nbackTally(trials)).toEqual({ targets: 3, hits: 2, falseAlarms: 1 });
  });

  it('leaves out practice and interrupted trials, like the score', () => {
    const trials = [
      trial('hit', true, { practice: true }),
      trial('false_alarm', false, { practice: true }),
      trial('hit', true, { flags: ['interrupted'] }),
      trial('miss', true),
    ];
    expect(nbackTally(trials)).toEqual({ targets: 1, hits: 0, falseAlarms: 0 });
  });

  it('returns zeros for an empty run', () => {
    expect(nbackTally([])).toEqual({ targets: 0, hits: 0, falseAlarms: 0 });
  });
});
