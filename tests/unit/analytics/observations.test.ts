import {
  addDays, analyzeAssociations, analyzeAssociationsWithLifestyle, earlyObservations,
  LIFESTYLE_PAIRS, weekOverWeek, type AssociationDay,
} from '@/core/scoring-engine';
import { benjaminiHochberg } from '@/core/statistics';
import { emptyLog } from '@/types/lifestyle';

const today = '2024-03-03';
const date = (age: number) => addDays(today, -age) as string;
const log = (age: number, minutes: number, stress = 3) => ({
  ...emptyLog(date(age), ''), shortVideoMin: minutes, screenTimeMin: minutes,
  stress, focus: 6 - stress, sleepHours: minutes < 4 ? 7 : 7.5,
});
const logs = [1, 4, 2, 5, 4, 4, 5].map((stress, i) => log(i, i + 1, stress));

it('splits complete days and counts strict agreement in both directions', () => {
  const result = earlyObservations(logs, today);
  expect(result).toEqual(earlyObservations([...logs].reverse(), today));
  expect(result).toEqual([
    { ...LIFESTYLE_PAIRS[0], status: 'ok', n: 7, nLow: 3, nHigh: 3,
      lowMedian: 2, highMedian: 4, difference: 2, direction: 'positive',
      reportable: true, agreeingDays: 2 },
    expect.objectContaining({ lowMedian: 4, highMedian: 2, difference: -2,
      direction: 'negative', reportable: true, agreeingDays: 2 }),
    expect.objectContaining({ status: 'insufficient', reason: 'too_few_per_group', nHigh: 0 }),
    expect.objectContaining({ difference: 0.5, reportable: true, agreeingDays: 3 }),
  ]);
});

it('excludes repeated split ties and suppresses small or flat differences', () => {
  const rows = [0, 1, 2, 3, 3, 3, 4, 5, 6].map((x, i) => ({
    ...log(i, x), sleepHours: x < 3 ? 7 : 7.25,
  }));
  const result = earlyObservations(rows, today);
  expect(result[0]).toMatchObject({ n: 9, nLow: 3, nHigh: 3, direction: 'flat', reportable: false });
  expect(result[3]).toMatchObject({ difference: 0.25, reportable: false, agreeingDays: 0 });
  expect(earlyObservations(logs.map((r, i) => ({ ...r, stress: i < 4 ? 2 : 3 })), today)[0])
    .toMatchObject({ difference: 1, reportable: true });
});

it('uses inclusive calendar bounds and only first, finite, same-source paired days', () => {
  const rows = [...logs.slice(0, 6), log(0, 10), log(28, 1), log(-1, 1),
    log(7, Infinity), log(8, 1, NaN), { ...log(9, 1), localDate: 'invalid' },
    { ...log(10, 1), isDemo: true }];
  expect(earlyObservations(rows, today)[0]).toMatchObject({
    status: 'insufficient', reason: 'too_few_days', n: 6, difference: null, reportable: false,
  });
  expect(earlyObservations([...rows, log(27, 7)], today)[0]?.n).toBe(7);
  expect(earlyObservations(rows, today, { windowDays: 29, minDays: 8 })[0])
    .toMatchObject({ n: 7, reason: 'too_few_days' });
  expect(earlyObservations(logs, 'bad')[0]?.n).toBe(0);
  expect(earlyObservations([], today)[0]?.lowMedian).toBeNull();
});

it('compares adjacent calendar weeks across leap day without filling gaps', () => {
  const rows = [0, 2, 6, 7, 9, 13, 14, -1].map((age) => log(age, age));
  rows.push(log(2, 99), log(4, NaN));
  const result = weekOverWeek(rows, today);
  expect(result).toEqual(weekOverWeek(rows, today));
  expect(result.map((r) => r.variable)).toEqual([
    'shortVideoMin', 'sleepHours', 'stress', 'focus', 'screenTimeMin',
  ]);
  expect(result[0]).toEqual({ variable: 'shortVideoMin', status: 'ok',
    nPrevious: 3, nCurrent: 3, previousMedian: 9, currentMedian: 2, change: -7 });
  for (const age of [6, 7]) {
    expect(weekOverWeek(rows.filter((r) => r.localDate !== date(age)), today)[0])
      .toMatchObject({ status: 'insufficient', change: null });
  }
  expect(weekOverWeek([], today)[0]).toMatchObject({ currentMedian: null, previousMedian: null });
});

it('suppresses overflow even with finite inputs', () => {
  const rows = Array.from({ length: 14 }, (_, age) =>
    log(age, age, (age < 7 ? 1 : -1) * Number.MAX_VALUE));
  expect(earlyObservations(rows, today)[0]).toMatchObject({ reason: 'non_finite', difference: null });
  expect(weekOverWeek(rows, today)[2]?.change).toBeNull();
});

const days: AssociationDay[] = Array.from({ length: 14 }, (_, i) => ({
  localDate: date(i * 2),
  lifestyle: { shortVideoMin: i % 5, stress: i % 5, focus: i, sleepHours: 7 },
  domainZ: { reaction: i % 4 },
}));

it('leaves domain-only output intact and corrects all tested pairs together on opt-in', () => {
  const original = analyzeAssociations(days);
  const combined = analyzeAssociationsWithLifestyle(days);
  expect(analyzeAssociations(days)).toEqual(original);
  expect(original.tested.map((r) => [r.variable, r.domain])).toEqual([
    ['shortVideoMin', 'reaction'], ['stress', 'reaction'],
  ]);
  expect(original.untested.every((r) => 'domain' in r)).toBe(true);
  expect(combined.tested).toHaveLength(3);
  expect(combined.tested[2]).toMatchObject({ ...LIFESTYLE_PAIRS[0], n: 14, rho: 1, reportable: true });
  expect(combined.untested).toContainEqual({ ...LIFESTYLE_PAIRS[1], n: 14, reason: 'no_variation' });
  const qs = benjaminiHochberg([...original.tested.map((r) => r.p), 0]);
  expect(combined.tested.map((r) => r.q)).toEqual(qs);
  // Identical predictors above have tied p-values. Use distinct series to expose the BH change.
  const distinct = days.map((day, i) => ({
    ...day, lifestyle: { shortVideoMin: i % 4 + i % 2, stress: i % 5 },
  }));
  const domainOnly = analyzeAssociations(distinct).tested;
  const joint = analyzeAssociationsWithLifestyle(distinct).tested;
  expect(joint.map((row) => row.q)).toEqual(benjaminiHochberg(joint.map((row) => row.p)));
  expect(joint[0]?.q).not.toBe(domainOnly[0]?.q);
  expect(analyzeAssociationsWithLifestyle([...days].reverse())).toEqual(combined);
  const short = analyzeAssociationsWithLifestyle(days.slice(1));
  expect(short.untested).toContainEqual({ ...LIFESTYLE_PAIRS[0], n: 13, reason: 'insufficient_pairs' });
});
