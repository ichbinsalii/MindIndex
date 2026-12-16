import type { EarlyObservation } from '@/core/scoring-engine';
import { formatLifestyle } from '@/features/analytics/format';
import { formatNumber, setLanguage } from '@/i18n';

import { observationSentence, reportableObservations } from './observationCopy';

const ok = (variable: string, outcome: string, difference: number, reportable = true) =>
  ({
    variable, outcome, status: 'ok', n: 9, nLow: 4, nHigh: 4, lowMedian: 2, highMedian: 2 + difference,
    difference, direction: difference > 0 ? 'positive' : 'negative', reportable, agreeingDays: 3,
  }) as unknown as EarlyObservation;

describe('early observation copy', () => {
  beforeEach(() => setLanguage('en'));
  afterEach(() => setLanguage('en'));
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

  it('preserves engine pair order across rating points and hours and filters unreportable rows', () => {
    const rows = [
      ok('shortVideoMin', 'stress', 2.5),
      ok('shortVideoMin', 'focus', -4),
      ok('sleepHours', 'focus', 1, false),
      ok('screenTimeMin', 'sleepHours', -0.75),
    ];
    const original = [...rows];
    expect(reportableObservations(rows).map((r) => [r.variable, r.outcome])).toEqual([
      ['shortVideoMin', 'stress'],
      ['shortVideoMin', 'focus'],
      ['screenTimeMin', 'sleepHours'],
    ]);
    expect(rows).toEqual(original);
  });

  it.each(['en', 'tr'] as const)('formats current weekly ratings and fractional medians in %s', (language) => {
    setLanguage(language);
    expect(formatLifestyle('stress', 0)).toBe('0/10');
    expect(formatLifestyle('focus', 10)).toBe('10/10');
    expect(formatLifestyle('focus', 7.5)).toBe(`${formatNumber(7.5, 1)}/10`);
    expect(formatLifestyle('sleepHours', 7.5)).not.toContain('/10');
  });

  it('keeps the Turkish screen-time observation directional and associative', () => {
    setLanguage('tr');
    const [row] = reportableObservations([ok('screenTimeMin', 'sleepHours', -0.75)]);
    expect(observationSentence(row!)).toBe('Ekran süren daha az olan günlerde daha uzun uyuma eğilimi gösterdin.');
  });
});
