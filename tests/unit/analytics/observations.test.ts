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
  stress, focus: 10 - stress, sleepHours: minutes < 4 ? 7 : 7.5,
});
const logs = [1, 8, 2, 5, 8, 8, 10].map((stress, i) => log(i, i + 1, stress));

it('splits complete days and counts strict agreement in both directions', () => {
  const result = earlyObservations(logs, today);
  expect(result).toEqual(earlyObservations([...logs].reverse(), today));
  expect(result).toEqual([
    { ...LIFESTYLE_PAIRS[0], status: 'ok', n: 7, nLow: 3, nHigh: 3,
      lowMedian: 2, highMedian: 8, difference: 6, direction: 'positive',
      reportable: true, agreeingDays: 2 },
    expect.objectContaining({ lowMedian: 8, highMedian: 2, difference: -6,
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
    .toMatchObject({ difference: 1, reportable: false, agreeingDays: 0 });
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

it('rejects out-of-scale ratings and suppresses finite duration arithmetic overflow', () => {
  const rows = Array.from({ length: 14 }, (_, age) => ({
    ...log(age, age, (age < 7 ? 1 : -1) * Number.MAX_VALUE),
    sleepHours: (age < 7 ? 1 : -1) * Number.MAX_VALUE,
  }));
  expect(earlyObservations(rows, today)[0]).toMatchObject({
    reason: 'too_few_days', n: 0, difference: null,
  });
  expect(earlyObservations(rows, today)[3]).toMatchObject({
    reason: 'non_finite', difference: null,
  });
  expect(weekOverWeek(rows, today)[2]).toMatchObject({
    nCurrent: 0, nPrevious: 0, change: null,
  });
  expect(weekOverWeek(rows, today)[1]?.change).toBeNull();
});

const days: AssociationDay[] = Array.from({ length: 14 }, (_, i) => ({
  localDate: date(i * 2),
  lifestyle: { shortVideoMin: i % 5, stress: i % 5, focus: 5, sleepHours: 7 },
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

it.each([
  { high: [2, 2, 2, 3], difference: 2, reportable: false },
  { high: [2, 2, 3, 3], difference: 2.5, reportable: true },
  { high: [3, 3, 3, 3], difference: 3, reportable: true },
])('checks the unrounded rating difference $difference in both directions', ({
  high, difference, reportable,
}) => {
  const rows = [0, 0, 0, 0, ...high].map((stress, i) => log(i, i + 1, stress));
  const result = earlyObservations(rows, today);
  expect(result[0]).toMatchObject({
    status: 'ok', difference, reportable, agreeingDays: reportable ? 4 : 0,
  });
  expect(result[1]).toMatchObject({
    status: 'ok', difference: -difference, reportable, agreeingDays: reportable ? 4 : 0,
  });
});

it('keeps duration-only pairs across the transition and never substitutes old ratings', () => {
  const rows = Array.from({ length: 14 }, (_, age) => {
    const row = emptyLog(date(age), '');
    row.screenTimeMin = age;
    row.shortVideoMin = age;
    row.sleepHours = age < 7 ? 6 : 8;
    row.legacyRatings.stress = 5;
    row.legacyRatings.focus = 1;
    if (age < 7) {
      row.stress = age < 3 ? 0 : 10;
      row.focus = age < 3 ? 10 : 0;
    } else if (age < 9) {
      row.focus = 8;
    }
    return row;
  });
  const observations = earlyObservations(rows, today);
  expect(observations[0]).toMatchObject({
    n: 7, nLow: 3, nHigh: 3, lowMedian: 0, highMedian: 10, agreeingDays: 3,
  });
  expect(observations[1]?.n).toBe(9);
  expect(observations[3]).toMatchObject({
    n: 14, difference: 2, reportable: true,
  });

  const weekly = weekOverWeek(rows, today);
  expect(weekly[1]).toMatchObject({
    status: 'ok', nCurrent: 7, nPrevious: 7, change: -2,
  });
  expect(weekly[2]).toMatchObject({
    status: 'insufficient', nCurrent: 7, nPrevious: 0, previousMedian: null,
  });
  expect(weekly[3]).toMatchObject({
    status: 'insufficient', nCurrent: 7, nPrevious: 2, change: null,
  });
});

it('leaves the entire BH family unchanged when archived keys are supplied directly', () => {
  const archived = days.map((day, i) => ({
    ...day,
    lifestyle: {
      ...day.lifestyle,
      activityMin: i % 4,
      caffeineCups: i % 3,
      longVideoMin: i % 6,
      legacyRatings: i % 5 + 1,
    },
  }));
  expect(analyzeAssociations(archived)).toEqual(analyzeAssociations(days));
  expect(analyzeAssociationsWithLifestyle(archived))
    .toEqual(analyzeAssociationsWithLifestyle(days));
});
