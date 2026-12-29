/** Step 1 of docs/release/APP_SIMPLIFICATION.md: the shown quantity and the recent results. */
import type { AssessmentId, AssessmentMode, MetricValues, TrialRecord } from '@/core/assessment-engine/types';
import {
  RECENT_MINIMUM,
  RECENT_WINDOW,
  SHOWN_RESULTS_VERSION,
  addDays,
  answerCounts,
  periodResults,
  computeSessionMetrics,
  recentResults,
  resultCounts,
  roundShown,
  shownValue,
  trialDesign,
  type ShownPoint,
} from '@/core/scoring-engine';

import { countMetrics, countTrials } from '../../helpers/countRuns';

const MODES: AssessmentMode[] = ['daily', 'full', 'single'];
const DAY0 = '2026-11-01';
const day = (i: number) => addDays(DAY0, i)!;

/** One result per value, on consecutive days from DAY0. */
function points(values: readonly number[], change: (i: number) => Partial<ShownPoint> = () => ({})): ShownPoint[] {
  return values.map((value, i) => ({
    sessionId: `s${i}`,
    startedAtUtc: `${day(i)}T08:00:00.000Z`,
    localDate: day(i),
    value,
    quality: 'usable',
    installId: 'phone',
    assessmentVersion: '1.0.0',
    ...change(i),
  }));
}
const anchor = (i: number, change = {}) => ({ localDate: day(i), installId: 'phone', assessmentVersion: '1.0.0', ...change });
const recent = (values: readonly number[], at = values.length) => recentResults('reaction_time', points(values), anchor(at));

describe('shown quantity', () => {
  it.each(['sustained_attention', 'working_memory_nback'] as const)('gives back the exact counts of every possible %s run', (id) => {
    for (const mode of MODES) {
      const { targets, others } = trialDesign(id, mode)!;
      for (let missed = 0; missed <= targets; missed++) {
        for (let tapped = 0; tapped <= others; tapped++) {
          const { metrics } = countMetrics(id, countTrials(id, mode, missed, tapped));
          const counts = resultCounts({ assessmentId: id, mode, metrics });
          if (counts?.missed !== missed || counts.tapped !== tapped) {
            throw new Error(`${id} ${mode} ${missed}/${tapped} came back as ${JSON.stringify(counts)}`);
          }
        }
      }
    }
  });

  it('gives back the exact answers of every plausible symbol run', () => {
    const timing = { clock: 'performance.now', frameIntervalMedianMs: 16.7, frameIntervalP95Ms: 18, longFrameRatio: 0, quality: 'good' } as const;
    for (const timeLimitMs of [45_000, 60_000, 90_000]) {
      for (let correct = 1; correct <= 70; correct++) {
        for (let wrong = 0; wrong <= correct; wrong += 3) {
          const trials = Array.from({ length: correct + wrong }, (_, i): TrialRecord => ({
            index: i, practice: false, stimulus: 'x', expectsResponse: null, response: 'yes', onsetMs: i * 600,
            responseMs: i * 600 + 500, rtMs: 500, outcome: i < correct ? 'correct' : 'incorrect', flags: [],
          }));
          const { metrics } = computeSessionMetrics({ assessmentId: 'symbol_match', trials, timeLimitMs, timing, interruptionCount: 0, status: 'completed' });
          expect(answerCounts({ assessmentId: 'symbol_match', mode: 'daily', metrics, timeLimitMs })).toEqual({ correct, wrong, seconds: timeLimitMs / 1000 });
        }
      }
    }
    const metrics = { correct_per_min: 40, error_rate: 0 };
    expect(answerCounts({ assessmentId: 'symbol_match', mode: 'daily', metrics, timeLimitMs: null })).toBeNull();
    expect(answerCounts({ assessmentId: 'symbol_match', mode: 'daily', metrics: { correct_per_min: 40 }, timeLimitMs: 45_000 })).toBeNull();
    expect(answerCounts({ assessmentId: 'symbol_match', mode: 'daily', metrics: { ...metrics, correct_per_min: 40.4 }, timeLimitMs: 45_000 })).toBeNull();
    expect(answerCounts({ assessmentId: 'reaction_time', mode: 'daily', metrics, timeLimitMs: 45_000 })).toBeNull();
  });

  it('states mistakes per daily run length, so a longer run stays comparable', () => {
    const attention = (mode: AssessmentMode, missed: number, tapped: number): number | null =>
      shownValue({ assessmentId: 'sustained_attention', mode, metrics: countMetrics('sustained_attention', countTrials('sustained_attention', mode, missed, tapped)).metrics });
    expect(attention('daily', 1, 2)).toBe(3);
    expect(attention('full', 2, 3)).toBe(2.5);
    expect(attention('daily', 0, 0)).toBe(0);
  });

  // Every split of the planned number of trials other than the planned one, with every outcome.
  it.each(['sustained_attention', 'working_memory_nback'] as const)('recognises a %s run with another number of targets', (id) => {
    const accepted: [number, number][] = [];
    for (const mode of MODES) {
      const { targets, others } = trialDesign(id, mode)!;
      for (let other = 1; other < targets + others; other++) {
        if (other === targets) continue;
        const design = { targets: other, others: targets + others - other };
        // Only rates that are whole on the planned numbers can be mistaken for a planned run.
        for (let missed = 0; missed <= design.targets; missed++) {
          if ((missed * targets) % design.targets) continue;
          for (let tapped = 0; tapped <= design.others; tapped++) {
            if ((tapped * others) % design.others) continue;
            const { metrics } = countMetrics(id, countTrials(id, mode, missed, tapped, design));
            if (resultCounts({ assessmentId: id, mode, metrics })) accepted.push([missed / design.targets, tapped / design.others]);
          }
        }
      }
    }
    // Only a run with the same share of both kinds wrong passes: its total is right for any split.
    expect(accepted.length).toBeGreaterThan(0);
    for (const [missedShare, tappedShare] of accepted) expect(missedShare).toBeCloseTo(tappedShare, 12);
  });

  it('returns null instead of guessing when counts cannot be derived', () => {
    const base = countMetrics('sustained_attention', countTrials('sustained_attention', 'daily', 1, 0)).metrics;
    const value = (metrics: MetricValues, id: AssessmentId = 'sustained_attention') => shownValue({ assessmentId: id, mode: 'daily', metrics });
    expect(value(base)).toBe(1);
    expect(value({ ...base, scored_trial_count: 59 })).toBeNull();
    expect(value({ ...base, omission_rate: 0.03 })).toBeNull();
    expect(value({ ...base, commission_rate: undefined } as never)).toBeNull();
    expect(value({ ...base, omission_rate: Number.NaN })).toBeNull();
    expect(value({ dprime: 2 })).toBeNull();
    expect(value({ ...base, dprime: base.dprime! + 0.01 })).toBeNull();
    expect(value({ ...base, dprime: undefined } as never)).toBeNull();
    expect(value({}, 'reaction_time')).toBeNull();
    expect(value({ rt_median_ms: 301.5 }, 'reaction_time')).toBe(301.5);
    expect(value({ correct_per_min: 36 }, 'symbol_match')).toBe(36);
    expect(resultCounts({ assessmentId: 'reaction_time', mode: 'daily', metrics: { rt_median_ms: 300 } })).toBeNull();
  });
});

describe('recent results', () => {
  // The first result is familiarisation, so `1 + n` earlier results give n recent ones.
  it.each([
    [0, 0], [1, 0], [7, 6], [8, 7], [15, 14], [16, 14],
  ])('%i earlier results leave %i recent ones', (earlier, n) => {
    const r = recent(Array.from({ length: earlier }, (_, i) => 300 + i));
    expect(r.n).toBe(n);
    expect(r.range === null).toBe(n < RECENT_MINIMUM);
  });

  it('drops the lowest and the highest quarter and counts what is inside', () => {
    // 999 is familiarisation. Recent: 1 to 14 → quarters of 3 → 4 to 11, 8 results.
    expect(recent([999, 14, 1, 13, 2, 12, 3, 11, 4, 10, 5, 9, 6, 8, 7])).toEqual({ n: 14, range: { lo: 4, hi: 11, within: 8 } });
    expect(recent([999, 7, 6, 5, 4, 3, 2, 1])).toEqual({ n: 7, range: { lo: 2, hi: 6, within: 5 } });
  });

  it('uses the last 14, not older ones', () => {
    const r = recent([999, ...Array(20).fill(500), ...Array(14).fill(300)]);
    expect(r).toEqual({ n: 14, range: { lo: 300, hi: 300, within: 14 } });
  });

  it('counts ties and rounded values as they are shown', () => {
    // Shown as 280, 280, 300, 300, 300, 320, 320: the ends are 280 and 320, all seven are inside.
    expect(recent([999, 279.6, 280.4, 299.6, 300, 300.4, 319.5, 320.4])).toEqual({ n: 7, range: { lo: 280, hi: 320, within: 7 } });
    expect(roundShown('sustained_attention', 2.5)).toBe(2.5);
    expect(roundShown('reaction_time', 297.5)).toBe(298);
  });

  it('always covers at least half of the recent results', () => {
    for (let n = RECENT_MINIMUM; n <= RECENT_WINDOW; n++) {
      const r = recent([999, ...Array.from({ length: n }, (_, i) => 200 + 7 * i)]);
      expect(r.range!.within * 2).toBeGreaterThanOrEqual(n);
      expect(r.range!.within).toBe(n - 2 * Math.floor(n / 4));
    }
  });

  it('never uses the day itself or a later day', () => {
    const values = [999, 1, 2, 3, 4, 5, 6, 7, 5000, 6000];
    expect(recent(values, 8)).toEqual(recent(values.slice(0, 8)));
  });

  it('does not fill missing days', () => {
    const all = points(Array.from({ length: 30 }, (_, i) => 300 + i));
    const gaps = all.filter((_, i) => i % 3 === 0);
    expect(recentResults('reaction_time', gaps, anchor(30)).n).toBe(9);
  });

  it('counts one usable result per day, whatever the order of the input', () => {
    const own = points([999, 1, 2, 3, 4, 5, 6, 7]);
    const later = own.map((p) => ({ ...p, sessionId: `${p.sessionId}b`, startedAtUtc: `${p.localDate}T20:00:00.000Z`, value: 9999 }));
    expect(recentResults('reaction_time', [...later, ...own].reverse(), anchor(8))).toEqual(recent([999, 1, 2, 3, 4, 5, 6, 7]));
    const limited = points([999, 1, 2, 3, 4, 5, 6, 7], (i) => (i === 3 ? { quality: 'limited' } : {}));
    expect(recentResults('reaction_time', limited, anchor(8)).n).toBe(6);
  });

  it.each([
    ['task version', { assessmentVersion: '2.0.0' }],
    ['app installation', { installId: 'new phone' }],
  ])('starts again after a change of %s', (_, change) => {
    const mixed = points(Array(20).fill(300), (i) => (i >= 12 ? change : {}));
    expect(recentResults('reaction_time', mixed, anchor(20, change)).n).toBe(8);
    // An older day still sees the results of its own set-up.
    expect(recentResults('reaction_time', mixed, anchor(12)).n).toBe(11);
  });

  it('starts again after a recalibration and fails closed on an unreadable one', () => {
    const all = points(Array(20).fill(300));
    expect(recentResults('reaction_time', all, anchor(20), `${day(9)}T12:00:00.000Z`).n).toBe(9);
    expect(recentResults('reaction_time', all, anchor(20), 'yesterday')).toEqual({ n: 0, range: null });
  });

  it('pins the defaults and the version', () => {
    expect([RECENT_WINDOW, RECENT_MINIMUM, SHOWN_RESULTS_VERSION]).toEqual([14, 7, 'shown-1.0.0']);
  });
});

describe('results of a period', () => {
  const day = (i: number, value: number, change: Partial<ShownPoint> = {}): ShownPoint => ({
    sessionId: `p${i}`, startedAtUtc: `${addDays('2026-01-05', i)}T08:00:00Z`, localDate: addDays('2026-01-05', i)!, value,
    quality: 'usable', installId: 'a', assessmentVersion: '1', ...change,
  });

  it('takes the median of the usable days inside both ends, on the values as shown', () => {
    const points = [day(0, 900), day(1, 300.4), day(2, 310.4), day(3, 290, { quality: 'limited' }), day(4, 320.2), day(5, 100)];
    expect(periodResults('reaction_time', points, addDays('2026-01-05', 1)!, addDays('2026-01-05', 4)!))
      .toEqual({ usable: 3, limited: 1, median: 310, mixed: false });
    expect(periodResults('reaction_time', points, '2026-02-01', '2026-02-07')).toEqual({ usable: 0, limited: 0, median: null, mixed: false });
  });

  it('gives no median when the usable days come from two set-ups', () => {
    for (const change of [{ installId: 'b' }, { assessmentVersion: '2' }]) {
      expect(periodResults('symbol_match', [day(1, 40), day(2, 50, change)], '2026-01-05', '2026-01-11'))
        .toEqual({ usable: 2, limited: 0, median: null, mixed: true });
    }
    // A limited day on another phone is not part of the median, so it does not remove it.
    expect(periodResults('symbol_match', [day(1, 40), day(2, 50, { installId: 'b', quality: 'limited' })], '2026-01-05', '2026-01-11'))
      .toEqual({ usable: 1, limited: 1, median: 40, mixed: false });
  });
});
