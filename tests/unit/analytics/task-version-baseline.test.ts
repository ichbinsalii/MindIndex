import type { StoredSession } from '@/services/database/repositories';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { addDays } from '@/utils/time';

import { countRun, reactionRun } from '../../helpers/countRuns';

/** D-080: reaction 1.1.0 is timed differently, so its results never meet the earlier ones in a baseline. */
const day = (i: number) => addDays('2026-10-01', i)!;
const reaction = (i: number, version: string, ms: number): StoredSession => {
  const s = reactionRun(day(i), 14, 0, 'good', { assessmentVersion: version });
  return { ...s, metrics: { ...s.metrics, rt_median_ms: ms + (i % 5) } };
};
const attention = (i: number) => countRun('sustained_attention', day(i), i % 4, 1);
const old = Array.from({ length: 20 }, (_, i) => reaction(i, '1.0.0', 400));
const fresh = Array.from({ length: 20 }, (_, i) => reaction(20 + i, '1.1.0', 250));
const at = (sessions: StoredSession[], i: number) => buildAnalytics(sessions, day(i), []);

it('starts the baseline again with the new version and leaves the other tasks alone', () => {
  const other = Array.from({ length: 24 }, (_, i) => attention(i));
  const before = at([...old, ...other.slice(0, 20)], 19);
  expect(before.tasks.reaction_time.baselines.daily.status).not.toBe('calibrating');
  const after = at([...old, ...fresh.slice(0, 4), ...other], 23);
  expect(after.tasks.reaction_time.baselines.daily).toEqual(at(fresh.slice(0, 4), 23).tasks.reaction_time.baselines.daily);
  expect(after.tasks.reaction_time.baselines.daily.status).toBe('calibrating');
  expect(after.tasks.sustained_attention).toEqual(at(other, 23).tasks.sustained_attention);
});

it('keeps every earlier value and compares a new run with new runs only', () => {
  const all = at([...old, ...fresh], 39).tasks.reaction_time.dailyScores;
  expect(all.slice(0, 20)).toEqual(at(old, 39).tasks.reaction_time.dailyScores);
  expect(all.slice(20)).toEqual(at(fresh, 39).tasks.reaction_time.dailyScores);
  expect(all[20]!.score).toBeNull();
  // 150 ms faster than the old results, but ordinary among the new ones.
  expect(Math.abs(all.at(-1)!.score!.z)).toBeLessThan(2);
});

it('keeps the earlier baseline until the first result of the new version', () => {
  expect(at(old, 25).tasks.reaction_time.baselines).toEqual(at(old, 19).tasks.reaction_time.baselines);
});

it('marks the day of the change and changes nothing in a history of one version', () => {
  expect(at([...old, ...fresh], 39).versionChangeDates).toEqual([day(20)]);
  const one = (version: string) => {
    const a = at(Array.from({ length: 30 }, (_, i) => reaction(i, version, 300)), 29);
    return BATTERY_ORDER.map((id) => [a.tasks[id].baselines, a.tasks[id].dailyScores]);
  };
  expect(one('1.1.0')).toEqual(one('1.0.0'));
});
