import { BATTERY_ORDER, TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { addDays, TASK_SCORING, type RunLength } from '@/core/scoring-engine';
import { mulberry32 } from '@/core/statistics/rng';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import type { StoredSession } from '@/services/database/repositories';

const start = '2026-01-01';
const day = (i: number) => addDays(start, i)!;
const TYPICAL: Record<AssessmentId, number> = {
  reaction_time: 300, sustained_attention: 3, working_memory_nback: 2.5, symbol_match: 30,
};

/** One battery. `shift` moves every result by that many typical units, in the better direction. */
function battery(i: number, length: RunLength, value: (id: AssessmentId) => number, hour = 9, over: Partial<StoredSession> = {}) {
  return BATTERY_ORDER.map((id, k) => ({
    id: `${i}-${length}-${hour}-${id}`,
    assessmentId: id,
    assessmentVersion: '1.0.0',
    variant: TASKS[id].variantFor(length),
    mode: length,
    batteryId: `${i}-${length}-${hour}`,
    startedAtUtc: `${day(i)}T${String(hour).padStart(2, '0')}:0${k}:00.000Z`,
    localDate: day(i),
    localHour: hour,
    device: { installId: 'a' },
    status: 'completed',
    isDemo: false,
    consistency: 'consistent',
    quality: 'usable',
    invalidReasons: [],
    metrics: { [TASK_SCORING[id].primaryMetric]: value(id) },
    ...over,
  } as unknown as StoredSession));
}
const noisy = (rng: () => number, gain = 0) => (id: AssessmentId) =>
  TYPICAL[id] * (1 + 0.1 * (rng() - 0.5) + (TASK_SCORING[id].higherIsBetter ? gain : -gain));
const history = (lengths: readonly RunLength[], fullGain = 0, seed = 1) => {
  const rng = mulberry32(seed);
  return lengths.flatMap((length, i) => battery(i, length, noisy(rng, length === 'full' ? fullGain : 0)));
};
const days = (n: number, length: RunLength): RunLength[] => Array.from({ length: n }, () => length);

describe('separate baselines for Daily and Full runs', () => {
  it('scores each length exactly as if the other did not exist', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = mulberry32(seed);
      const lengths = Array.from({ length: 45 }, (): RunLength => (rng() < 0.4 ? 'full' : 'daily'));
      const all = history(lengths, 0.3, seed);
      const mixed = buildAnalytics(all, day(44));
      for (const length of ['daily', 'full'] as const) {
        const alone = buildAnalytics(all.filter((s) => s.mode === length), day(44));
        for (const id of BATTERY_ORDER) {
          expect(mixed.tasks[id].dailyScores.filter((d) => d.sessionId.includes(`-${length}-`))).toEqual(alone.tasks[id].dailyScores);
          expect(mixed.tasks[id].baselines[length]).toEqual(alone.tasks[id].baselines[length]);
        }
      }
    }
  });

  it('a Full run is neither above usual nor part of the Daily baseline because it is longer', () => {
    // Full results are 30% better by construction, as with d′ near the ceiling.
    const a = buildAnalytics(history([...days(20, 'daily'), 'full'], 0.3), day(20));
    for (const id of BATTERY_ORDER) {
      expect(a.tasks[id].todaySession?.mode).toBe('full');
      expect(a.tasks[id].todayScore).toBeNull();
      expect(a.tasks[id].todayState).toBe('calibrating');
      expect(a.tasks[id].baselines.daily).toEqual(buildAnalytics(history(days(20, 'daily')), day(20)).tasks[id].baselines.daily);
    }
    expect(a.todayComposite).toBeNull();
    expect(a.composites.some((c) => c.date === day(20))).toBe(false);
  });

  it('gives a Full run a score once eight earlier Full runs exist', () => {
    const scoredFull = (n: number) =>
      buildAnalytics(history([...days(20, 'daily'), ...days(n, 'full')], 0.3), day(19 + n)).todayComposite?.status;
    expect(scoredFull(8)).toBeUndefined();
    expect(scoredFull(9)).toBe('ok');
  });

  it('counts one run a day over both lengths, the first valid one', () => {
    const rng = mulberry32(3);
    const past = history(days(20, 'daily'));
    const both = [...past, ...battery(20, 'full', noisy(rng), 8), ...battery(20, 'daily', noisy(rng), 18)];
    const a = buildAnalytics(both, day(20));
    expect(a.tasks.reaction_time.todaySession?.mode).toBe('full');
    expect(a.tasks.reaction_time.points.filter((p) => p.localDate === day(20))).toHaveLength(1);
    expect(a.todayComposite).toBeNull();

    // An interrupted Full run does not take the day.
    const broken = battery(20, 'full', noisy(rng), 8, { status: 'interrupted', quality: 'invalid' });
    const b = buildAnalytics([...past, ...broken, ...battery(20, 'daily', noisy(rng), 18)], day(20));
    expect(b.tasks.reaction_time.todaySession?.mode).toBe('daily');
    expect(b.todayComposite?.status).toBe('ok');
  });
});

describe('the length that leads the screens', () => {
  const main = (lengths: RunLength[]) => {
    const a = buildAnalytics(history(lengths), day(lengths.length - 1));
    return [a.mainLength, a.overallBaselineStatus, a.calibrationDone];
  };
  it('is the one whose baseline is furthest along, then the one with more days, then Daily', () => {
    expect(buildAnalytics([], start).mainLength).toBe('daily');
    expect(main(['full'])).toEqual(['full', 'calibrating', 1]);
    expect(main(['full', 'daily'])).toEqual(['daily', 'calibrating', 1]);
    expect(main([...days(5, 'daily'), ...days(3, 'full')])).toEqual(['daily', 'calibrating', 5]);
    expect(main([...days(9, 'daily'), ...days(21, 'full')])).toEqual(['full', 'established', 8]);
    expect(main([...days(30, 'daily'), ...days(21, 'full')])).toEqual(['daily', 'established', 8]);
  });
});
