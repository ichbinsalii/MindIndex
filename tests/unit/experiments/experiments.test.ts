import {
  analyzeExperiment,
  experimentPhase,
  experimentProgress,
  planExperiment,
  summarizeAdherence,
  type ExperimentRecord,
} from '@/core/experiments';
import { addDays } from '@/core/scoring-engine';

const today = '2026-12-14';
const d = (n: number) => addDays(today, n)!;

function rec(over: Partial<ExperimentRecord> = {}): ExperimentRecord {
  return {
    id: 'e1',
    kind: 'less_short_video',
    durationDays: 14,
    referenceStart: d(-14),
    startDate: today,
    endDate: d(13),
    status: 'active',
    createdAtUtc: '2026-12-14T09:00:00Z',
    endedAtUtc: null,
    ifThenPlan: null,
    setupDone: [],
    isDemo: false,
    ...over,
  };
}

describe('planExperiment', () => {
  it('starts today when the look-back window has enough scored days', () => {
    const scored = [-14, -12, -10, -8, -6, -2].map(d);
    const p = planExperiment(today, 14, scored);
    expect(p).toEqual({ referenceStart: d(-14), startDate: today, endDate: d(13), referenceDaysAvailable: 6, startsNow: true });
  });

  it('puts a reference period first when past data is thin; ignores today and older days', () => {
    const scored = [d(-20), d(-3), d(-2), today, today];
    const p = planExperiment(today, 7, scored);
    expect(p.startsNow).toBe(false);
    expect(p.referenceDaysAvailable).toBe(2);
    expect(p.referenceStart).toBe(today);
    expect(p.startDate).toBe(d(7));
    expect(p.endDate).toBe(d(13));
  });

  it('rejects non-positive durations', () => {
    expect(() => planExperiment(today, 0, [])).toThrow();
  });
});

describe('phases and progress', () => {
  it('moves reference → running → finished by date; status overrides', () => {
    const e = rec({ referenceStart: today, startDate: d(7), endDate: d(13), durationDays: 7 });
    expect(experimentPhase(e, today)).toBe('reference');
    expect(experimentProgress(e, today).daysUntilStart).toBe(7);
    expect(experimentPhase(e, d(7))).toBe('running');
    expect(experimentProgress(e, d(9)).day).toBe(3);
    expect(experimentPhase(e, d(14))).toBe('finished');
    expect(experimentPhase({ ...e, status: 'cancelled' }, d(9))).toBe('cancelled');
    expect(experimentPhase({ ...e, status: 'completed' }, d(9))).toBe('finished');
  });
});

describe('analyzeExperiment', () => {
  it('uses only values inside each window', () => {
    const e = rec();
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
    const a = analyzeExperiment(rec(), [{ date: d(-3), z: 0 }, { date: d(1), z: 1 }]);
    expect(a.comparison).toMatchObject({ status: 'insufficient', reason: 'too_few_both' });
  });
});

describe('summarizeAdherence', () => {
  it('counts logged experiment days up to today only', () => {
    const e = rec();
    const s = summarizeAdherence(
      e,
      [
        { date: d(-1), adherence: 'yes' }, // reference: ignored
        { date: today, adherence: 'yes' },
        { date: d(1), adherence: 'partly' },
        { date: d(2), adherence: 'no' },
        { date: d(5), adherence: 'yes' }, // future relative to "today" below
      ],
      d(3),
    );
    expect(s).toEqual({ yes: 1, partly: 1, no: 1, elapsed: 4, logged: 3 });
  });
});
