/** The former test-score comparison, now only a tool of the demo acceptance checks (D-067). */
import { addDays } from '@/core/scoring-engine';
import { analyzeExperiment, compareExperimentPeriods } from '../../helpers/experimentAnalysis';

const today = '2026-12-14';
const d = (n: number) => addDays(today, n)!;
const periods = { referenceStart: d(-14), startDate: today, endDate: d(13) };

describe('compareExperimentPeriods', () => {
  it('insufficient data reasons', () => {
    expect(compareExperimentPeriods([1, 2, 3], [1, 2, 3, 4, 5])).toEqual({
      status: 'insufficient',
      reason: 'too_few_pre',
      nPre: 3,
      nDuring: 5,
      required: 5,
    });
    expect(compareExperimentPeriods([1, 2, 3, 4, 5], [1, NaN])).toMatchObject({ reason: 'too_few_during', nDuring: 1 });
    expect(compareExperimentPeriods([], [])).toMatchObject({ reason: 'too_few_both' });
  });

  it('minPerPeriod is never below 3', () => {
    expect(compareExperimentPeriods([1, 2], [3, 4], { minPerPeriod: 1 })).toMatchObject({ status: 'insufficient', required: 3 });
  });

  it('computes medians, difference and Mann–Whitney (during vs pre)', () => {
    const r = compareExperimentPeriods([0, -0.2, 0.1, -0.1, 0.05], [0.5, 0.6, 0.4, 0.7, 0.55, 0.45]);
    if (r.status !== 'ok') throw new Error('expected ok');
    expect(r.preMedian).toBe(0);
    expect(r.duringMedian).toBeCloseTo(0.525, 12);
    expect(r.difference).toBeCloseTo(0.525, 12);
    expect(r.nPre).toBe(5);
    expect(r.nDuring).toBe(6);
    expect(r.rankBiserial).toBe(1);
    expect(r.mannWhitney.u).toBe(30);
    expect(r.mannWhitney.p).toBeLessThan(0.05);
  });
});

describe('analyzeExperiment', () => {
  it('uses only values inside each window', () => {
    const e = periods;
    const values = [
      { date: d(-20), z: 9 }, // before reference: ignored
      ...[-14, -11, -8, -5, -2].map((n) => ({ date: d(n), z: -0.5 })),
      ...[0, 2, 4, 6, 8].map((n) => ({ date: d(n), z: 0.5 })),
      { date: d(14), z: -9 }, // after end: ignored
    ];
    const a = analyzeExperiment(e, values);
    expect(a.preDates).toHaveLength(5);
    expect(a.duringDates).toHaveLength(5);
    expect(a.comparison.status).toBe('ok');
    if (a.comparison.status === 'ok') {
      expect(a.comparison.difference).toBeCloseTo(1);
      expect(a.comparison.rankBiserial).toBeGreaterThan(0);
    }
  });

  it('reports insufficient data instead of a result', () => {
    const a = analyzeExperiment(periods, [{ date: d(-3), z: 0 }, { date: d(1), z: 1 }]);
    expect(a.comparison).toMatchObject({ status: 'insufficient', reason: 'too_few_both' });
  });
});
