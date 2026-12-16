import { describe, expect, it } from '@jest/globals';
import {
  addDays,
  analyzeAssociations,
  buildDailySeries,
  compareExperimentPeriods,
  daysBetween,
  dayNumberToLocalDate,
  isValidLocalDate,
  localDateToDayNumber,
  parseUtc,
  type AssociationDay,
} from '@/core/scoring-engine';
import { benjaminiHochberg, mulberry32, spearman } from '@/core/statistics';
import { dailyPoints, dateSeq, isoAt } from './fixtures';

describe('date helpers', () => {
  it('round-trips and validates', () => {
    expect(localDateToDayNumber('1970-01-01')).toBe(0);
    expect(dayNumberToLocalDate(0)).toBe('1970-01-01');
    expect(isValidLocalDate('2026-02-29')).toBe(false);
    expect(isValidLocalDate('2028-02-29')).toBe(true);
    expect(isValidLocalDate('2026-13-01')).toBe(false);
    expect(isValidLocalDate('2026-1-1')).toBe(false);
    expect(isValidLocalDate('')).toBe(false);
  });
  it('is DST-safe (EU 2026-03-29 and 2026-10-25, US 2026-03-08 and 2026-11-01)', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('bad', 1)).toBeNull();
    expect(addDays('2026-01-01', 0.5)).toBeNull();
    expect(daysBetween('2026-01-01', 'bad')).toBeNull();
  });
  it('parseUtc requires an explicit zone', () => {
    expect(parseUtc('2026-03-29T01:30:00Z')).toBe(Date.UTC(2026, 2, 29, 1, 30));
    expect(parseUtc('2026-03-29T03:30:00+02:00')).toBe(Date.UTC(2026, 2, 29, 1, 30));
    expect(parseUtc('2026-03-29T01:30:00')).toBeNull();
    expect(parseUtc('not a date')).toBeNull();
  });
});

describe('buildDailySeries', () => {
  it('one entry per date across DST transitions, gaps as null', () => {
    const pts = dailyPoints([1, 2, 3], { start: '2026-03-28' }); // 28, 29, 30
    const s = buildDailySeries(pts, '2026-03-27', '2026-03-31');
    expect(s.map((e) => e.date)).toEqual(['2026-03-27', '2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31']);
    expect(s.map((e) => e.value)).toEqual([null, 1, 2, 3, null]);
    expect(s[0]?.sessionId).toBeNull();
  });

  it('autumn DST date appears exactly once', () => {
    const s = buildDailySeries([], '2026-10-24', '2026-10-26');
    expect(s.map((e) => e.date)).toEqual(['2026-10-24', '2026-10-25', '2026-10-26']);
    expect(s.every((e) => e.value === null)).toBe(true);
  });

  it('never interpolates and uses the first valid session per day', () => {
    const pts = [
      ...dailyPoints([10], { start: '2026-05-01' }),
      ...dailyPoints([30], { start: '2026-05-03', prefix: 'x' }),
      { ...dailyPoints([99], { start: '2026-05-01', prefix: 'late' })[0]!, startedAtUtc: isoAt('2026-05-01', 22) },
      { ...dailyPoints([77], { start: '2026-05-02', prefix: 'inv' })[0]!, quality: 'invalid' as const },
    ];
    const s = buildDailySeries(pts, '2026-05-01', '2026-05-03');
    expect(s.map((e) => e.value)).toEqual([10, null, 30]);
  });

  it('includes limited sessions (quality is shown separately)', () => {
    const s = buildDailySeries(dailyPoints([5], { quality: 'limited' }), '2026-01-01', '2026-01-01');
    expect(s[0]?.value).toBe(5);
  });

  it('invalid ranges return []', () => {
    expect(buildDailySeries([], '2026-02-02', '2026-02-01')).toEqual([]);
    expect(buildDailySeries([], 'x', '2026-02-01')).toEqual([]);
    expect(buildDailySeries([], '1800-01-01', '2026-01-01')).toEqual([]);
  });

  it('single day range', () => {
    expect(buildDailySeries([], '2026-06-01', '2026-06-01')).toHaveLength(1);
  });
});

/** Builds association days with deterministic pseudo-noise. */
function makeDays(n: number, f: (i: number, noise: () => number) => AssociationDay['lifestyle'] & { z: number }): AssociationDay[] {
  const rng = mulberry32(2026);
  const noise = () => rng() - 0.5;
  return dateSeq('2026-01-01', n).map((localDate, i) => {
    const { z, ...lifestyle } = f(i, noise);
    return { localDate, lifestyle, domainZ: { attention: z } };
  });
}

describe('analyzeAssociations', () => {
  it('finds a strong detrended association and marks it reportable', () => {
    const days = makeDays(30, (i, noise) => {
      const sleep = 6 + 2 * noise();
      return { sleepHours: sleep, z: 0.1 * i + (sleep - 6) + 0.1 * noise() };
    });
    const r = analyzeAssociations(days);
    const a = r.tested.find((t) => t.variable === 'sleepHours' && t.domain === 'attention')!;
    expect(a.n).toBe(30);
    expect(a.rho).toBeGreaterThan(0.8);
    expect(a.direction).toBe('positive');
    expect(a.strength).toBe('strong');
    expect(a.reportable).toBe(true);
    // Other domains have no data → untested.
    expect(r.untested).toEqual(
      expect.arrayContaining([{ variable: 'sleepHours', domain: 'reaction', n: 0, reason: 'insufficient_pairs' }]),
    );
  });

  it('detrending removes a shared time trend (no spurious association)', () => {
    // Both rise over time; the deviations from trend follow orthogonal
    // patterns (+−+− vs ++−−), so any raw association is purely the trend.
    const days = makeDays(40, (i) => ({
      screenTimeMin: i + (i % 2 === 0 ? 1 : -1),
      z: 0.05 * i + (Math.floor(i / 2) % 2 === 0 ? 0.3 : -0.3),
    }));
    const raw = spearman(
      days.map((d) => d.lifestyle.screenTimeMin as number),
      days.map((d) => d.domainZ.attention as number),
    ) as number;
    expect(raw).toBeGreaterThan(0.8);
    const a = analyzeAssociations(days).tested.find((t) => t.variable === 'screenTimeMin')!;
    expect(Math.abs(a.rho)).toBeLessThan(0.3);
    expect(a.reportable).toBe(false);
  });

  it('negative direction and rho rounded to 2 dp', () => {
    const days = makeDays(20, (_i, noise) => {
      const v = noise();
      return { shortVideoMin: 30 + v, z: -v + 0.2 * noise() };
    });
    const a = analyzeAssociations(days).tested[0]!;
    expect(a.direction).toBe('negative');
    expect(a.rho).toBe(Math.round(a.rho * 100) / 100);
  });

  it('insufficient pairs when fewer than minPairs complete days (nulls/NaN skipped)', () => {
    const days = makeDays(20, (i, noise) => ({
      workHours: i % 2 === 0 ? 4 + noise() : null, z: noise(),
    }));
    days[0]!.lifestyle.workHours = NaN;
    const r = analyzeAssociations(days);
    expect(r.tested).toEqual([]);
    expect(r.untested.find((u) => u.domain === 'attention')).toEqual({
      variable: 'workHours',
      domain: 'attention',
      n: 9,
      reason: 'insufficient_pairs',
    });
  });

  it('constant or perfectly linear series → no_variation', () => {
    const days = makeDays(20, (i, noise) => ({ sleepHours: 7, workHours: i * 0.5, z: noise() }));
    const r = analyzeAssociations(days);
    expect(r.tested).toEqual([]);
    expect(r.untested.filter((u) => u.domain === 'attention').map((u) => u.reason)).toEqual(['no_variation', 'no_variation']);
  });

  it('applies BH across all tested pairs', () => {
    const days = makeDays(30, (_i, noise) => ({
      sleepHours: 7 + noise(), workHours: 4 + noise(), screenTimeMin: 60 + noise(), z: noise(),
    }));
    days.forEach((d) => {
      d.domainZ.reaction = (d.lifestyle.sleepHours as number) + 0.01 * (d.lifestyle.workHours as number);
    });
    const r = analyzeAssociations(days);
    expect(r.tested).toHaveLength(6);
    const qs = benjaminiHochberg(r.tested.map((t) => t.p));
    r.tested.forEach((t, i) => expect(t.q).toBeCloseTo(qs[i] as number, 15));
  });

  it('respects minAbsRho and alpha', () => {
    const days = makeDays(30, (_i, noise) => {
      const s = noise();
      return { sleepHours: 7 + s, z: s + 0.5 * noise() };
    });
    const base = analyzeAssociations(days).tested[0]!;
    expect(base.reportable).toBe(true);
    expect(base.rho).toBeLessThan(0.99);
    expect(analyzeAssociations(days, { minPairs: 14, alpha: 0.1, minAbsRho: 0.99 }).tested[0]?.reportable).toBe(false);
    expect(analyzeAssociations(days, { minPairs: 14, alpha: 0, minAbsRho: 0.3 }).tested[0]?.reportable).toBe(false);
  });

  it('is deterministic and independent of day order; duplicate dates use first after sort', () => {
    const days = makeDays(25, (i, noise) => ({ sleepHours: 7 + noise(), z: noise() + 0.01 * i }));
    const a = analyzeAssociations(days);
    expect(analyzeAssociations([...days].reverse())).toEqual(a);
    expect(analyzeAssociations([...days, { ...days[3]!, localDate: 'bad-date' }])).toEqual(a);
  });

  it('empty input', () => {
    expect(analyzeAssociations([])).toEqual({ tested: [], untested: [] });
  });
});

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
