import type { EarlyObservation } from '@/core/scoring-engine';

import { observationSentence, reportableObservations } from './observationCopy';

const ok = (variable: string, outcome: string, difference: number, reportable = true) =>
  ({
    variable, outcome, status: 'ok', n: 9, nLow: 4, nHigh: 4, lowMedian: 2, highMedian: 2 + difference,
    difference, direction: difference > 0 ? 'positive' : 'negative', reportable, agreeingDays: 3,
  }) as unknown as EarlyObservation;

describe('early observation copy', () => {
  it('frames less short video with lower stress when heavy days carry more stress', () => {
    const [o] = reportableObservations([ok('shortVideoMin', 'stress', 1.5)]);
    expect(observationSentence(o!)).toBe('On days you watched less short-form video, you tended to report lower stress.');
  });

  it('frames sleep as longer nights and never uses causal words', () => {
    const [o] = reportableObservations([ok('sleepHours', 'focus', 1)]);
    const s = observationSentence(o!);
    expect(s).toBe('On days you slept longer, you tended to report better focus.');
    expect(s).not.toMatch(/caus|because|thanks to|leads to/i);
  });

  it('keeps only reportable rows, largest difference first', () => {
    const rows = [ok('shortVideoMin', 'focus', -1), ok('screenTimeMin', 'sleepHours', -0.4, false), ok('shortVideoMin', 'stress', 2)];
    expect(reportableObservations(rows).map((r) => r.outcome)).toEqual(['stress', 'focus']);
  });
});
