/// <reference types="node" />
import { createHash } from 'node:crypto';

import { BATTERY_ORDER, TASKS } from '@/core/assessment-engine/registry';
import { emptyLog } from '@/types/lifestyle';
import {
  addDays,
  isEligibleForTrend,
  SCORING_VERSION,
  TASK_SCORING,
} from '@/core/scoring-engine';
import { buildAssociations } from '@/features/analytics/associations';
import {
  COMPARISON_VARIABLES,
  comparisonSource,
  domainComparisons,
  logPairComparisons,
} from '@/features/analytics/dayComparisons';
import { buildAnalytics, toPoint } from '@/features/analytics/buildAnalytics';
import {
  buildWeeklySummary,
  weekStartOf,
} from '@/features/analytics/weeklySummary';
import { generateLegacyDemo } from '../../helpers/legacyDemoFixture';
import { scoreComparison } from '../../helpers/experimentAnalysis';
import type { StoredSession } from '@/services/database/repositories';

const today = '2026-12-14';
// Frozen pre-redesign fixture: the score-1.5.0 pin below was captured on these sessions.
const { sessions, logs } = generateLegacyDemo(today, 70);

const firstDay = sessions[0]!.localDate;
const firstBattery = sessions.filter((s) => s.localDate === firstDay);
const firstReaction = firstBattery.find(
  (s) => s.assessmentId === 'reaction_time',
)!;

const lastDay = sessions[sessions.length - 1]!.localDate;
const lastBattery = sessions.filter((s) => s.localDate === lastDay);

/**
 * Generate a deliberately different, earlier practice measurement
 * with the same task variant as its Daily counterpart.
 */
function practiceOf(session: StoredSession): StoredSession {
  const metric = TASK_SCORING[session.assessmentId].primaryMetric;
  const value = session.metrics[metric];

  if (value === undefined) {
    throw new Error(`Missing fixture metric for ${session.assessmentId}`);
  }

  const started = `${session.localDate}T06:00:00.000Z`;

  return {
    ...session,
    id: `practice-${session.id}`,
    mode: 'single',
    variant: TASKS[session.assessmentId].variantFor('single'),
    batteryId: null,
    startedAtUtc: started,
    endedAtUtc: started,
    localHour: 6,
    metrics: {
      ...session.metrics,
      [metric]: value + 100,
    },
  };
}

function fullOf(session: StoredSession): StoredSession {
  return {
    ...session,
    id: `full-${session.id}`,
    mode: 'full',
    variant: TASKS[session.assessmentId].variantFor('full'),
    batteryId: `full-${session.localDate}`,
  };
}

describe('practice session isolation', () => {
  it('allows Daily and Full modes and excludes Single mode', () => {
    expect(isEligibleForTrend({ mode: 'daily' })).toBe(true);
    expect(isEligibleForTrend({ mode: 'full' })).toBe(true);
    expect(isEligibleForTrend({ mode: 'single' })).toBe(false);
  });

  it('selects Daily when a same-variant Single run came first', () => {
    const practice = practiceOf(firstReaction);

    expect(practice.variant).toBe(firstReaction.variant);
    expect(practice.startedAtUtc < firstReaction.startedAtUtc).toBe(true);

    const a = buildAnalytics([practice, firstReaction], firstDay);
    const task = a.tasks.reaction_time;

    expect(task.points).toHaveLength(1);
    expect(task.points[0]!.sessionId).toBe(firstReaction.id);
    expect(task.points[0]!.value).toBe(
      firstReaction.metrics.rt_median_ms,
    );
    expect(task.dailyScores).toHaveLength(1);
    expect(task.dailyScores[0]!.sessionId).toBe(firstReaction.id);
    expect(task.todaySession?.id).toBe(firstReaction.id);

    // Input order must not change the selected session.
    const reversed = buildAnalytics([firstReaction, practice], firstDay);
    expect(reversed.tasks.reaction_time).toEqual(task);
  });

  it('does not create a performance day or advance calibration for Single runs', () => {
    // Every domain has a valid raw practice measurement.
    // This also detects accidental advancement of overall calibration.
    const practice = firstBattery.map(practiceOf);
    const a = buildAnalytics(practice, firstDay);
    const empty = buildAnalytics([], firstDay);

    expect(practice).toHaveLength(BATTERY_ORDER.length);
    expect(a.totalSessions).toBe(practice.length);
    expect(a.dailyDoneToday).toBe(false);
    expect(a.calibrationDone).toBe(0);
    expect(a.calibrationRemaining).toBe(empty.calibrationRemaining);
    expect(a.overallBaselineStatus).toBe('calibrating');
    expect(a.todayComposite).toBeNull();
    expect(a.composites).toEqual([]);

    for (const id of BATTERY_ORDER) {
      const task = a.tasks[id];

      expect(task.points).toEqual([]);
      expect(task.dailyScores).toEqual([]);
      expect(task.todaySession).toBeNull();
      expect(task.todayScore).toBeNull();
      expect(task.todayTimeOfDay).toBeNull();
      expect(task.baselines).toEqual(empty.tasks[id].baselines);
      expect(task.baselines.daily).toMatchObject({
        status: 'calibrating',
        validSessions: 0,
      });
    }
  });

  it('counts a Full battery for calibration and daily completion', () => {
    const full = firstBattery.map(fullOf);
    const a = buildAnalytics(full, firstDay);
    const daily = buildAnalytics(firstBattery, firstDay);

    expect(a.dailyDoneToday).toBe(true);
    expect(a.calibrationDone).toBe(1);
    expect(a.calibrationDone).toBe(daily.calibrationDone);
    expect(a.calibrationRemaining).toBe(daily.calibrationRemaining);

    for (const session of full) {
      const task = a.tasks[session.assessmentId];

      expect(task.points).toHaveLength(1);
      expect(task.points[0]!.sessionId).toBe(session.id);
      expect(task.todaySession?.id).toBe(session.id);
      expect(task.baselines.full).toMatchObject({
        status: 'calibrating',
        validSessions: 1,
      });
    }
  });

  it('allows Full to occupy the first eligible position after practice', () => {
    const practice = practiceOf(firstReaction);
    const full = fullOf(firstReaction);
    const a = buildAnalytics([practice, full], firstDay);

    expect(a.tasks.reaction_time.points).toHaveLength(1);
    expect(a.tasks.reaction_time.points[0]!.sessionId).toBe(full.id);
    expect(a.tasks.reaction_time.todaySession?.id).toBe(full.id);
  });

  it('rebuilds historical analytics using current eligibility without rewriting stored records', () => {
    const historical: StoredSession[] = sessions.map((s) => ({
      ...s,
      scoringVersion: 'score-1.4.0',
    }));

    const oldPractice: StoredSession[] = historical.map((s) => ({
      ...practiceOf(s),
      scoringVersion: 'score-1.4.0',
    }));

    const stored = [...oldPractice, ...historical];
    const original = JSON.stringify(stored);

    const expected = buildAnalytics(historical, lastDay);
    const actual = buildAnalytics(stored, lastDay);

    expect(SCORING_VERSION).toBe('score-1.8.0');

    // Ensure the fixture has progressed beyond calibration.
    expect(expected.overallBaselineStatus).not.toBe('calibrating');
    expect(expected.composites.length).toBeGreaterThan(0);

    expect(actual.tasks).toEqual(expected.tasks);
    expect(actual.composites).toEqual(expected.composites);
    expect(actual.calibrationDone).toBe(expected.calibrationDone);
    expect(actual.calibrationRemaining).toBe(
      expected.calibrationRemaining,
    );
    expect(actual.learningTrendTasks).toEqual(
      expected.learningTrendTasks,
    );

    // Raw storage accounting and historical versions are preserved.
    expect(actual.totalSessions).toBe(stored.length);
    expect(JSON.stringify(stored)).toBe(original);

    for (const session of stored) {
      expect(session.scoringVersion).toBe('score-1.4.0');
    }
  });

  it('removes historical practice-only days from existing references', () => {
    const practiceOnlyDay = firstDay;

    const historical: StoredSession[] = sessions.map((s) =>
      s.localDate === practiceOnlyDay
        ? { ...practiceOf(s), scoringVersion: 'score-1.4.0' }
        : s,
    );

    const expected = buildAnalytics(
      sessions.filter((s) => s.localDate !== practiceOnlyDay),
      lastDay,
    );
    const actual = buildAnalytics(historical, lastDay);

    for (const id of BATTERY_ORDER) {
      const task = actual.tasks[id];

      expect(
        task.points.some((p) => p.localDate === practiceOnlyDay),
      ).toBe(false);
      expect(task.baselines).toEqual(expected.tasks[id].baselines);
      expect(task.dailyScores).toEqual(expected.tasks[id].dailyScores);
    }

    expect(actual.composites).toEqual(expected.composites);
  });

  it('leaves an existing composite unchanged when earlier practice is added', () => {
    const expected = buildAnalytics(sessions, lastDay);
    const practice = lastBattery.map(practiceOf);
    const actual = buildAnalytics([...practice, ...sessions], lastDay);

    // Prevent a null-equals-null assertion from passing vacuously.
    expect(expected.todayComposite?.status).toBe('ok');
    expect(actual.todayComposite).toEqual(expected.todayComposite);
    expect(actual.composites).toEqual(expected.composites);
    expect(actual.dailyDoneToday).toBe(true);

    for (const session of lastBattery) {
      const id = session.assessmentId;

      expect(actual.tasks[id].todaySession?.id).toBe(session.id);
      expect(actual.tasks[id].todayScore).toEqual(
        expected.tasks[id].todayScore,
      );
      expect(actual.tasks[id].todayTimeOfDay).toEqual(
        expected.tasks[id].todayTimeOfDay,
      );
    }
  });

  it('keeps a practice-only day empty after calibration', () => {
    const previous = sessions.filter((s) => s.localDate < lastDay);
    const practice = lastBattery.map(practiceOf);

    const expected = buildAnalytics(previous, lastDay);
    const actual = buildAnalytics([...previous, ...practice], lastDay);

    expect(expected.overallBaselineStatus).not.toBe('calibrating');
    expect(actual.todayComposite).toBeNull();
    expect(actual.dailyDoneToday).toBe(false);
    expect(actual.tasks).toEqual(expected.tasks);
    expect(actual.composites).toEqual(expected.composites);

    for (const id of BATTERY_ORDER) {
      expect(actual.tasks[id].todaySession).toBeNull();
      expect(actual.tasks[id].todayScore).toBeNull();
      expect(actual.tasks[id].todayTimeOfDay).toBeNull();
    }
  });

  it('excludes completed and interrupted practice from weekly counts', () => {
    const completed = practiceOf(firstReaction);
    const interrupted: StoredSession = {
      ...completed,
      id: `${completed.id}-interrupted`,
      status: 'interrupted',
      quality: 'invalid',
      invalidReasons: ['interrupted'],
    };

    const practice = [completed, interrupted];
    const a = buildAnalytics(practice, firstDay);
    const week = buildWeeklySummary(
      a,
      practice,
      [],
      weekStartOf(firstDay),
    );

    expect(week.checkInDays).toBe(0);
    expect(week.unscoredRuns).toBe(0);
    for (const task of week.tasks) {
      expect(task).toMatchObject({ usable: 0, limited: 0, unscored: 0, median: null });
    }
  });

  it('preserves weekly summaries and performance associations', () => {
    const mixed = [...sessions.map(practiceOf), ...sessions];
    const expected = buildAnalytics(sessions, lastDay);
    const actual = buildAnalytics(mixed, lastDay);

    const start = weekStartOf(lastDay);

    expect(buildWeeklySummary(actual, mixed, logs, start)).toEqual(
      buildWeeklySummary(expected, sessions, logs, start),
    );

    const expectedAssociations = buildAssociations(expected, logs);
    expect(expectedAssociations.pairedDays).toBeGreaterThan(0);

    expect(buildAssociations(actual, logs)).toEqual(
      expectedAssociations,
    );

    // The descriptive day comparisons shown on Insights (§9.10) ignore practice too.
    const expectedSource = comparisonSource(expected, logs);
    const actualSource = comparisonSource(actual, logs);
    expect(actualSource).toEqual(expectedSource);
    for (const variable of COMPARISON_VARIABLES) {
      expect(domainComparisons(actualSource, variable)).toEqual(domainComparisons(expectedSource, variable));
    }
    expect([...expectedSource.domainZ.values()].some((m) => m.size > 0)).toBe(true);
  });

  it('preserves experiment comparisons across both periods', () => {
    const expected = buildAnalytics(sessions, today);
    const actual = buildAnalytics(
      [...sessions.map(practiceOf), ...sessions],
      today,
    );

    const experiment = {
      id: 'practice-isolation',
      kind: 'less_short_video',
      durationDays: 14,
      referenceStart: addDays(today, -34)!,
      startDate: addDays(today, -20)!,
      endDate: addDays(today, -7)!,
      status: 'completed' as const,
      createdAtUtc: '2026-11-10T09:00:00.000Z',
      endedAtUtc: null,
      ifThenPlan: null,
      setupDone: [],
      isDemo: true,
    };

    expect(scoreComparison(experiment, actual)).toEqual(scoreComparison(experiment, expected));
  });

  it('does not create device or assessment-version markers from practice', () => {
    const practice: StoredSession = {
      ...practiceOf(firstReaction),
      device: {
        ...firstReaction.device,
        installId: 'practice-only-installation',
      },
      assessmentVersion: `${firstReaction.assessmentVersion}-practice`,
    };

    const expected = buildAnalytics(sessions, lastDay);
    const actual = buildAnalytics([practice, ...sessions], lastDay);

    expect(actual.deviceChangeDates).toEqual(
      expected.deviceChangeDates,
    );
    expect(actual.versionChangeDates).toEqual(
      expected.versionChangeDates,
    );
  });

  it('keeps valid practice metrics available to raw history display', () => {
    const practice = practiceOf(firstReaction);
    const point = toPoint(practice);

    expect(point).not.toBeNull();
    expect(point?.sessionId).toBe(practice.id);
    expect(point?.value).toBe(practice.metrics.rt_median_ms);

    const a = buildAnalytics([practice], firstDay);
    expect(a.tasks.reaction_time.points).toEqual([]);
    expect(a.totalSessions).toBe(1);
  });
});

it('preserves the score-1.5.0 composites and all task baselines for the same sessions', () => {
  // Captured from 7a9aa14 before changing lifestyle eligibility.
  // generateLegacyDemo('2026-12-14', 70) (the demo generator at the time), at its last recorded date.
  const historical = sessions.map((session) => ({
    ...session, scoringVersion: 'score-1.5.0',
  }));
  const previous = buildAnalytics(historical, lastDay);
  const current = buildAnalytics(sessions, lastDay);
  expect(lastDay).toBe('2026-12-13');
  expect(current.composites).toHaveLength(52);
  expect(current.composites).toEqual(previous.composites);
  for (const id of BATTERY_ORDER) {
    expect(current.tasks[id].baselines).toEqual(previous.tasks[id].baselines);
    expect(current.tasks[id].dailyScores).toEqual(previous.tasks[id].dailyScores);
  }

  // The hash predates score-1.8.0: a history of Daily runs alone keeps every score and baseline.
  const performance = JSON.stringify([
    current.composites,
    BATTERY_ORDER.map((id) => current.tasks[id].baselines.daily),
  ]);
  expect(createHash('sha256').update(performance).digest('hex')).toBe(
    'b39b631c67c153efa85adf41e945880932ae7d07f42a0424ea96fa19cc994d44',
  );
});

it('keeps archived data out of both performance association families', () => {
  const analytics = buildAnalytics(sessions, lastDay);
  const archived = logs.map((log, i) => ({
    ...log,
    activityMin: i % 4,
    caffeineCups: i % 3,
    longVideoMin: i % 5,
    legacyRatings: { ...log.legacyRatings, stress: 1 + i % 5, focus: 5 - i % 5 },
  }));
  for (const extended of [false, true]) {
    const original = buildAssociations(analytics, logs, extended);
    expect(original.pairedDays).toBeGreaterThan(0);
    expect(original.analysis.tested.length).toBeGreaterThan(0);
    expect(buildAssociations(analytics, archived, extended)).toEqual(original);
  }
  const source = comparisonSource(analytics, logs);
  const archivedSource = comparisonSource(analytics, archived);
  for (const variable of COMPARISON_VARIABLES) {
    expect(domainComparisons(archivedSource, variable)).toEqual(domainComparisons(source, variable));
  }
  expect(logPairComparisons(archivedSource)).toEqual(logPairComparisons(source));

  const historicalOnly = logs.map((log) => ({
    ...emptyLog(log.localDate, log.updatedAtUtc),
    isDemo: log.isDemo,
    caffeineCups: 1,
    activityMin: 30,
    longVideoMin: 45,
    legacyRatings: { ...log.legacyRatings, focus: 4, stress: 3 },
  }));
  for (const extended of [false, true]) {
    const result = buildAssociations(analytics, historicalOnly, extended);
    expect(result.pairedDays).toBe(0);
    expect(result.analysis.tested).toEqual([]);
    expect(result.extended?.tested ?? []).toEqual([]);
  }
  const historicalSource = comparisonSource(analytics, historicalOnly);
  for (const variable of COMPARISON_VARIABLES) {
    for (const { comparison } of domainComparisons(historicalSource, variable)) {
      expect(comparison?.daysWithExposure).toBe(0);
      expect(comparison?.daysPaired).toBe(0);
    }
  }
});

it('counts distinct nonempty weekly history dates separately from analytical eligibility', () => {
  const start = '2026-12-07';
  const old = emptyLog(start, '');
  old.legacyRatings.focus = 4;
  const retired = { ...emptyLog('2026-12-08', ''), activityMin: 0 };
  const current = { ...emptyLog('2026-12-09', ''), energy: 0 };
  const week = buildWeeklySummary(buildAnalytics([], today), [], [
    old,
    old,
    retired,
    current,
    emptyLog('2026-12-10', ''),
    { ...emptyLog('2026-12-14', ''), sleepHours: 7 },
  ], start);
  expect(week.loggedDays).toBe(3);
  expect(week.checkInDays).toBe(0);
  expect(week.tasks.every((task) => task.usable + task.limited === 0)).toBe(true);
});
