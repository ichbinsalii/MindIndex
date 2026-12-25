/** Change markers and the plans of earlier versions read as markers (D-073, SCORING_SPEC §9.3). */
import { MARKER_WINDOW_DAYS, changePeriods, markerPeriods, type ExperimentRecord } from '@/core/experiments';
import { addDays } from '@/core/scoring-engine';
import { guideEn } from '@/content/guide/en';
import { guideTr } from '@/content/guide/tr';
import { buildChanges, everydayAround } from '@/features/changes/buildChanges';
import { isChangeKind } from '@/features/changes/kinds';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

const today = '2026-12-14';
const d = (n: number) => addDays(today, n)!;
const noon = (n: number) => new Date(`${d(n)}T12:00:00`).toISOString();

function marker(n: number, over: Partial<ExperimentRecord> = {}): ExperimentRecord {
  return {
    id: `m${n}`, kind: 'less_short_video', ...markerPeriods(d(n)), status: 'active', createdAtUtc: noon(n),
    endedAtUtc: null, ifThenPlan: null, setupDone: [], isDemo: false, ...over,
  };
}
/** A plan of an earlier version: 14 days before and 14 days of the plan. */
const plan = (n: number, over: Partial<ExperimentRecord> = {}) => marker(n, {
  durationDays: 14, referenceStart: d(n - 14), endDate: d(n + 13), ...over,
});
const log = (n: number, values: Partial<LifestyleLog>): LifestyleLog => ({ ...emptyLog(d(n), noon(n)), ...values });

describe('markerPeriods', () => {
  it('fixes 28 days on each side of the marked day', () => {
    expect(markerPeriods(today)).toEqual({
      durationDays: MARKER_WINDOW_DAYS, referenceStart: d(-28), startDate: today, endDate: d(28),
    });
  });

  it('rejects a day that does not exist', () => {
    expect(() => markerPeriods('2026-02-30')).toThrow('Invalid local date');
  });
});

describe('changePeriods', () => {
  it('ends a stopped plan on the day it was stopped, never after its planned end', () => {
    const stopped = plan(-10, { status: 'cancelled' });
    expect(changePeriods(stopped, d(-6))?.endDate).toBe(d(-6));
    expect(changePeriods(stopped, d(9))?.endDate).toBe(stopped.endDate);
    expect(changePeriods(stopped, null)?.endDate).toBe(stopped.endDate);
  });

  it('marks nothing when a plan was stopped before a day after its first one', () => {
    expect(changePeriods(plan(-10, { status: 'cancelled' }), d(-12))).toBeNull();
    expect(changePeriods(plan(-10, { status: 'cancelled' }), d(-10))).toBeNull();
    expect(changePeriods(plan(-10, { status: 'cancelled' }), d(-9))).not.toBeNull();
  });

  it('ignores the closing time of a finished plan', () => {
    const done = plan(-20, { status: 'completed' });
    expect(changePeriods(done, d(-30))?.endDate).toBe(done.endDate);
  });
});

describe('buildChanges', () => {
  it('has no day after a marker on its own day, and one from the next day on', () => {
    expect(buildChanges([marker(0)], today)[0]).toMatchObject({ date: today, before: { from: d(-28), to: d(-1) }, after: null });
    expect(buildChanges([marker(-1)], today)[0]!.after).toEqual({ from: today, to: today });
    expect(buildChanges([marker(-40)], today)[0]!.after).toEqual({ from: d(-39), to: d(-12) });
  });

  it('keeps a scheduled plan visible before its first day', () => {
    expect(buildChanges([plan(5)], today)[0]).toMatchObject({ date: d(5), after: null });
  });

  it('lists newest first, without unknown habits and plans that never took effect', () => {
    const records = [
      marker(-30), marker(0), marker(-5, { kind: 'something_newer' }),
      plan(-9, { status: 'cancelled', endedAtUtc: noon(-11) }), plan(-12, { status: 'completed', endedAtUtc: 'x' }),
    ];
    expect(buildChanges(records, today).map((c) => c.id)).toEqual(['m0', 'm-12', 'm-30']);
  });

  it('names other markers inside the periods, whichever side they are on', () => {
    const others = Object.fromEntries(buildChanges([marker(0), marker(-10), marker(-50)], today).map((c) => [c.id, c.others]));
    expect(others).toEqual({ m0: [d(-10)], 'm-10': [today], 'm-50': [] });
  });
});

describe('everydayAround', () => {
  it('puts the measure of the change first and leaves the others in a fixed order', () => {
    const order = (kind: string) => everydayAround(buildChanges([marker(-10, { kind })], today)[0]!, []).map((x) => x.metric);
    expect(order('less_short_video')).toEqual(['shortVideoMin', 'sleepHours', 'screenTimeMin', 'focus']);
    expect(order('less_late_screen')).toEqual(['screenTimeMin', 'shortVideoMin', 'sleepHours', 'focus']);
    expect(order('more_reading')).toEqual(['shortVideoMin', 'sleepHours', 'screenTimeMin', 'focus']);
  });

  it('leaves out the marked day, days outside the periods and ratings of the old scale', () => {
    const change = buildChanges([marker(-6)], today)[0]!;
    const logs = [
      log(-35, { shortVideoMin: 500 }),
      ...[-11, -10, -9, -8, -7].map((n) => log(n, { shortVideoMin: 60, focus: 4 })),
      log(-6, { shortVideoMin: 999 }),
      ...[-5, -4, -3, -2, -1].map((n) => ({ ...log(n, { shortVideoMin: 20 }), legacyRatings: { ...emptyLog(d(n), '').legacyRatings, focus: 5 } })),
    ];
    const outcome = Object.fromEntries(everydayAround(change, logs).map((x) => [x.metric, x.outcome]));
    expect(outcome.shortVideoMin).toEqual({ status: 'ok', preN: 5, afterN: 5, preMedian: 60, afterMedian: 20 });
    expect(outcome.focus).toEqual({ status: 'insufficient', preN: 5, afterN: 0, preMedian: null, afterMedian: null });
  });
});

it('offers only known habits in the guide, the same in both languages', () => {
  const kinds = (g: typeof guideEn) => Object.values(g.domains).flatMap((x) => x.actions.map((a) => a.changeKind));
  expect(kinds(guideEn)).toEqual(kinds(guideTr));
  expect(kinds(guideEn).filter((k) => k !== undefined).every(isChangeKind)).toBe(true);
});
