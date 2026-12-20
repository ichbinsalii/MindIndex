/**
 * P0-4 §1.1 / §3.6: only consistency-checked personal records qualify for calibration and scoring,
 * whatever their provenance. Excluded records stay visible as unverified history.
 */
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import {
  isEligibleForTrend,
  isQualifiedForCalibration,
  type ConsistencyState,
  type Provenance,
} from '@/core/scoring-engine';
import { buildAnalytics, type Analytics } from '@/features/analytics/buildAnalytics';
import { consistencyCheckDates, type StoredSession } from '@/services/database/repositories';

import { generateLegacyDemo } from '../../helpers/legacyDemoFixture';

jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));

const today = '2026-12-14';
const demo = generateLegacyDemo(today, 40).sessions;

function personal(s: StoredSession, consistency: ConsistencyState = 'consistent', provenance: Provenance = 'local'): StoredSession {
  return {
    ...s,
    isDemo: false,
    provenance,
    consistency,
    consistencyReason: consistency === 'consistent' ? null : consistency === 'inconsistent' ? 'mismatch' : 'version',
  };
}

/** What the scores depend on, without the P0-4 bookkeeping fields. */
function scored(a: Analytics) {
  const { unverified: _u, consistencyCheckDates: _c, totalSessions: _t, ...rest } = a;
  const label = new Set(['isDemo', 'provenance', 'consistency', 'consistencyReason']);
  return JSON.parse(JSON.stringify(rest, (k, v: unknown) => (label.has(k) ? undefined : v))) as unknown;
}

const allConsistent = demo.map((s) => personal(s));
const days = [...new Set(allConsistent.filter(isEligibleForTrend).map((s) => s.localDate))].sort();

describe('isQualifiedForCalibration truth table', () => {
  const provenances: Provenance[] = ['local', 'restored', 'unknown'];
  const states: ConsistencyState[] = ['consistent', 'not_verifiable', 'inconsistent'];
  for (const provenance of provenances) {
    for (const consistency of states) {
      it(`${provenance} × ${consistency} → ${consistency === 'consistent'}`, () => {
        // Provenance is carried by the record but deliberately not consulted.
        const record = { isDemo: false, provenance, consistency };
        expect(isQualifiedForCalibration(record)).toBe(consistency === 'consistent');
      });
    }
  }
  it('demo records are exempt and isolated', () => {
    expect(isQualifiedForCalibration({ isDemo: true })).toBe(true);
    expect(isQualifiedForCalibration({ isDemo: true, consistency: 'inconsistent' })).toBe(true);
  });
  it('an unlabelled personal record never qualifies', () => {
    expect(isQualifiedForCalibration({ isDemo: false })).toBe(false);
    expect(isQualifiedForCalibration({ isDemo: false, consistency: null })).toBe(false);
  });
});

describe('buildAnalytics consistency gate', () => {
  it('consistent personal records score exactly like the same records as demo', () => {
    expect(scored(buildAnalytics(allConsistent, today))).toEqual(scored(buildAnalytics(demo, today)));
    expect(buildAnalytics(allConsistent, today).unverified).toEqual([]);
  });

  for (const state of ['not_verifiable', 'inconsistent'] as const) {
    for (const provenance of ['local', 'restored', 'unknown'] as const) {
      it(`${provenance}/${state} records inside the reference period are dropped as if absent`, () => {
        // Days 3–5 lie inside the initial reference period.
        const excludedDays = new Set(days.slice(2, 5));
        const mixed = allConsistent.map((s) => (excludedDays.has(s.localDate) ? personal(s, state, provenance) : s));
        const without = allConsistent.filter((s) => !excludedDays.has(s.localDate));
        const a = buildAnalytics(mixed, today);
        expect(scored(a)).toEqual(scored(buildAnalytics(without, today)));
        const expected = mixed
          .filter((s) => excludedDays.has(s.localDate) && isEligibleForTrend(s))
          .sort((x, y) => x.startedAtUtc.localeCompare(y.startedAtUtc));
        expect(a.unverified.map((s) => s.id)).toEqual(expected.map((s) => s.id));
        for (const id of BATTERY_ORDER) {
          expect(a.tasks[id].points.some((p) => excludedDays.has(p.localDate))).toBe(false);
          expect(a.tasks[id].dailyScores.some((d) => excludedDays.has(d.date) && d.score !== null)).toBe(false);
        }
        expect(a.composites.some((c) => excludedDays.has(c.date))).toBe(false);
      });
    }
  }

  it('a history that is entirely not verifiable is never scored', () => {
    const a = buildAnalytics(allConsistent.map((s) => personal(s, 'not_verifiable', 'restored')), today);
    expect(a.overallBaselineStatus).toBe('calibrating');
    expect(a.calibrationDone).toBe(0);
    expect(a.todayComposite).toBeNull();
    expect(a.composites.filter((c) => c.composite.status === 'ok')).toEqual([]);
    for (const id of BATTERY_ORDER) {
      expect(a.tasks[id].points).toEqual([]);
      expect(a.tasks[id].dailyScores.every((d) => d.score === null)).toBe(true);
    }
    expect(a.unverified).toHaveLength(allConsistent.filter(isEligibleForTrend).length);
  });

  it('every excluded personal record is listed, practice, invalid and future-dated runs included (review I3)', () => {
    const practice = personal({ ...demo[0]!, id: 'practice', mode: 'single', batteryId: null }, 'not_verifiable', 'restored');
    const interrupted = personal({ ...demo[1]!, id: 'interrupted', status: 'interrupted', quality: 'invalid', metrics: {} }, 'inconsistent', 'unknown');
    const future = personal({ ...demo[2]!, id: 'future', localDate: '2027-01-02', startedAtUtc: '2027-01-02T09:00:00.000Z' }, 'not_verifiable', 'local');
    const checked = allConsistent[3]!;
    expect(isEligibleForTrend(practice)).toBe(false);
    const a = buildAnalytics([practice, interrupted, future, checked], today);
    expect(a.unverified.map((s) => s.id).sort()).toEqual(['future', 'interrupted', 'practice']);
  });

  it('no unverified record ever carries a baseline-relative score (review I3)', () => {
    const excludedDays = new Set(days.filter((_, i) => i % 3 === 0));
    const mixed = allConsistent.map((s) => (excludedDays.has(s.localDate) ? personal(s, 'not_verifiable', 'restored') : s));
    const a = buildAnalytics(mixed, days.at(-1)!);
    const ids = new Set(a.unverified.map((s) => s.id));
    expect(ids.size).toBeGreaterThan(0);
    for (const id of BATTERY_ORDER) {
      const t = a.tasks[id];
      expect(t.points.some((p) => ids.has(p.sessionId))).toBe(false);
      expect(t.dailyScores.some((d) => ids.has(d.sessionId))).toBe(false);
      expect(t.todaySession && ids.has(t.todaySession.id)).toBeFalsy();
      if (t.baseline.status !== 'calibrating') expect(t.baseline.reference.sessionIds.some((x) => ids.has(x))).toBe(false);
    }
  });

  it('just below, at and just above the calibration minimum', () => {
    const required = buildAnalytics(allConsistent, today).calibrationRequired;
    const exact = allConsistent.filter((s) => days.indexOf(s.localDate) < required);
    const enough = buildAnalytics(exact, today);
    expect(enough.calibrationDone).toBe(required);
    expect(enough.overallBaselineStatus).not.toBe('calibrating');

    const above = buildAnalytics(allConsistent.filter((s) => days.indexOf(s.localDate) <= required), today);
    expect(above.overallBaselineStatus).not.toBe('calibrating');
    const belowFromAbove = buildAnalytics(
      allConsistent
        .filter((s) => days.indexOf(s.localDate) <= required)
        .map((s) => (s.localDate === days[required]! ? personal(s, 'not_verifiable', 'restored') : s)),
      today,
    );
    // One excluded day above the minimum leaves exactly the minimum: still calibrated.
    expect(belowFromAbove.overallBaselineStatus).not.toBe('calibrating');
    expect(belowFromAbove.calibrationDone).toBe(required);

    const lastDay = days[required - 1]!;
    const short = buildAnalytics(exact.map((s) => (s.localDate === lastDay ? personal(s, 'inconsistent', 'unknown') : s)), today);
    expect(short.calibrationDone).toBe(required - 1);
    expect(short.overallBaselineStatus).toBe('calibrating');
    expect(short.unverified.every((s) => s.localDate === lastDay)).toBe(true);
  });

  it('an empty database yields calibrating analytics with no unverified history', () => {
    const a = buildAnalytics([], today);
    expect(a.overallBaselineStatus).toBe('calibrating');
    expect(a.unverified).toEqual([]);
    expect(a.consistencyCheckDates).toEqual([]);
    expect(a.totalSessions).toBe(0);
  });
});

describe('consistency-check markers', () => {
  it('buildAnalytics deduplicates and sorts the marker dates without changing scores', () => {
    const a = buildAnalytics(allConsistent, today, [], ['2026-12-10', '2026-11-01', '2026-12-10']);
    expect(a.consistencyCheckDates).toEqual(['2026-11-01', '2026-12-10']);
    expect(scored(a)).toEqual(scored(buildAnalytics(allConsistent, today)));
  });

  it('only the provenance migration event becomes a marker; unreadable times are skipped', () => {
    const dates = consistencyCheckDates([
      { kind: 'provenance-v8', occurredAtUtc: '2026-12-10T12:00:00.000Z' },
      { kind: 'something-else', occurredAtUtc: '2026-12-11T12:00:00.000Z' },
      { kind: 'provenance-v8', occurredAtUtc: 'not a time' },
    ]);
    expect(dates).toHaveLength(1);
    expect(dates[0]).toMatch(/^2026-12-1[01]$/);
  });
});
