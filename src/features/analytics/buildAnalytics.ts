import { ASSESSMENT_DOMAIN, type AssessmentId, type DomainId } from '@/core/assessment-engine/types';
import { BATTERY_ORDER, TASKS } from '@/core/assessment-engine/registry';
import {
  TASK_SCORING,
  computeComposite,
  computeTaskBaseline,
  dataState,
  firstSessionPerDay,
  isEligibleForTrend,
  isQualifiedForCalibration,
  recentResults,
  relativeScore,
  shownValue,
  timeOfDayContext,
  DEFAULT_BASELINE_CONFIG,
  type BaselineConfig,
  type BaselinePoint,
  type BaselineResult,
  type CompositeResult,
  type DataState,
  type RecentAnchor,
  type RecentResults,
  type RelativeScore,
  type ShownPoint,
  type TimeOfDayContext,
} from '@/core/scoring-engine';
import type { StoredSession } from '@/services/database/repositories';

/**
 * Glue between stored sessions and the pure scoring engine. Pure function of its inputs
 * (no I/O, `today` passed in) so screens and tests get identical numbers.
 *
 * Leakage rule: a day's session is scored against a baseline built ONLY from earlier days.
 */
interface TaskAnalytics {
  assessmentId: AssessmentId;
  domain: DomainId;
  variant: string;
  /** Baseline including every day up to and including today (for calibration progress). */
  baseline: BaselineResult;
  /** Scored points (first valid session per day), chronological. */
  points: BaselinePoint[];
  /** The same sessions as `points`, in the quantity the screens show (SCORING_SPEC §9.11). */
  shown: ShownPoint[];
  /** Per-day z vs. the baseline from earlier days only; null while calibrating. */
  dailyScores: { date: string; sessionId: string; value: number; score: RelativeScore | null; quality: BaselinePoint['quality'] }[];
  /** Per scored day: the set-ups (installation and task version) of the run and of its baseline. */
  scoreSetups: ReadonlyMap<string, readonly string[]>;
  todaySession: StoredSession | null;
  todayScore: RelativeScore | null;
  todayState: DataState;
  /** Today's session hour vs. the usual hour of earlier scored sessions (context only). */
  todayTimeOfDay: TimeOfDayContext | null;
}

/** Shown results of the days before `anchor`, for a row that shows the anchor's own result. */
export function recentBefore(analytics: Analytics, id: AssessmentId, anchor: RecentAnchor): RecentResults {
  return recentResults(id, analytics.tasks[id].shown, anchor, analytics.recalibratedAfterUtc);
}

/** The latest shown result up to today, or null. Its set-up decides which earlier results count. */
export function latestShown(analytics: Analytics, id: AssessmentId): ShownPoint | null {
  return analytics.tasks[id].shown.filter((p) => p.localDate <= analytics.today).at(-1) ?? null;
}

interface DayComposite {
  date: string;
  composite: CompositeResult;
}

export interface Analytics {
  tasks: Record<AssessmentId, TaskAnalytics>;
  today: string;
  todayComposite: CompositeResult | null;
  /** True once every battery task has a completed session today. */
  dailyDoneToday: boolean;
  composites: DayComposite[];
  /** Sessions-to-go until the first MindIndex can appear (max over tasks). */
  calibrationRemaining: number;
  calibrationRequired: number;
  calibrationDone: number;
  /** Earliest baseline status across tasks — the app is only as calibrated as its least-calibrated task. */
  overallBaselineStatus: BaselineResult['status'];
  /** Tasks whose results were still improving with practice when the baseline was formed (SCORING_SPEC §6.1). */
  learningTrendTasks: AssessmentId[];
  totalSessions: number;
  deviceChangeDates: string[];
  versionChangeDates: string[];
  recalibrationDates: string[];
  /** Instant of the latest recalibration; recent results start after it, like the baseline. */
  recalibratedAfterUtc: string | undefined;
  /** Local dates of the provenance migration on this device (P0-4 §4). */
  consistencyCheckDates: string[];
  /** Local dates of the current backup restore (integrity notices, D-060); chart context only. */
  restoreDates: string[];
  /**
   * Every personal session that is not consistency-checked (P0-4 §1.1), whatever its mode,
   * status or date: kept and shown, never calibrated or scored. Oldest first.
   */
  unverified: StoredSession[];
}

const STATUS_RANK: Record<BaselineResult['status'], number> = { calibrating: 0, provisional: 1, established: 2 };

/**
 * Extract a valid primary metric for raw display or analysis.
 * History also uses this for practice runs. Analysis callers must
 * apply isEligibleForTrend before selecting daily points.
 */
export function toPoint(s: StoredSession): BaselinePoint | null {
  if (s.status !== 'completed' || s.quality === 'invalid') return null;
  const v = s.metrics[TASK_SCORING[s.assessmentId].primaryMetric];
  if (v === undefined || !Number.isFinite(v)) return null;
  return {
    sessionId: s.id,
    startedAtUtc: s.startedAtUtc,
    localDate: s.localDate,
    value: v,
    installId: s.device.installId,
    quality: s.quality,
  };
}

export function buildAnalytics(
  sessions: readonly StoredSession[],
  today: string,
  recalibrations: readonly string[] = [],
  consistencyCheckDates: readonly string[] = [],
  restoreDates: readonly string[] = [],
): Analytics {
  const recalibratedAfterUtc = recalibrations.length ? [...recalibrations].sort().at(-1) : undefined;
  const cfg: BaselineConfig = { ...DEFAULT_BASELINE_CONFIG, ...(recalibratedAfterUtc ? { recalibratedAfterUtc } : {}) };
  const tasks = {} as Record<AssessmentId, TaskAnalytics>;

  // Exclude practice before daily selection, baseline construction,
  // today's fallback session and chart context are derived.
  // P0-4 (§1.1): only consistency-checked personal records enter calibration and scores; the
  // others stay visible as unverified history and never get a baseline-relative score.
  const eligibleSessions = sessions.filter((s) => isEligibleForTrend(s) && isQualifiedForCalibration(s));
  for (const id of BATTERY_ORDER) {
    const variant = TASKS[id].variantFor('daily');
    const own = eligibleSessions.filter((s) => s.assessmentId === id && s.variant === variant);
    const raw = own.map(toPoint).filter((p): p is BaselinePoint => p !== null);
    const points = firstSessionPerDay(raw) as BaselinePoint[];
    const byId = new Map(own.map((s) => [s.id, s]));
    const shown = points.flatMap((p): ShownPoint[] => {
      const s = byId.get(p.sessionId)!;
      const value = shownValue(s);
      return value === null ? [] : [{
        sessionId: p.sessionId, startedAtUtc: p.startedAtUtc, localDate: p.localDate, value,
        quality: p.quality, installId: p.installId, assessmentVersion: s.assessmentVersion,
      }];
    });
    const baseline = computeTaskBaseline(id, points, cfg);
    const higher = TASK_SCORING[id].higherIsBetter;

    const setupOf = (sessionId: string) => {
      const s = byId.get(sessionId)!;
      return `${s.device.installId}\u0000${s.assessmentVersion}`;
    };
    const scoreSetups = new Map<string, readonly string[]>();
    // An established reference is frozen (baseline.ts): results of later days never enter it, so it
    // is not built again. That holds only while days and start times run in the same order; a clock
    // that was set back can put an earlier session behind a later day.
    const inOrder = points.every((p, i) => i === 0 || points[i - 1]!.localDate < p.localDate);
    let frozen: BaselineResult | null = null;
    const dailyScores = points.map((p, i) => {
      const prior = () => (inOrder ? points.slice(0, i) : points.filter((q) => q.localDate < p.localDate));
      const b: BaselineResult = frozen ?? computeTaskBaseline(id, prior(), cfg);
      if (inOrder && b.status === 'established') frozen = b;
      if (b.status !== 'calibrating') {
        scoreSetups.set(p.localDate, [...new Set([p.sessionId, ...b.reference.sessionIds].map(setupOf))]);
      }
      const score = b.status === 'calibrating' ? null : relativeScore(p.value, b.reference, higher);
      return { date: p.localDate, sessionId: p.sessionId, value: p.value, score, quality: p.quality };
    });

    const todayAll = own.filter((s) => s.localDate === today).sort((a, b) => a.startedAtUtc.localeCompare(b.startedAtUtc));
    const todayPoint = points.find((p) => p.localDate === today) ?? null;
    const todaySession =
      (todayPoint ? todayAll.find((s) => s.id === todayPoint.sessionId) : todayAll.at(-1)) ?? null;
    const todayEntry = dailyScores.find((d) => d.date === today) ?? null;
    const priorBaseline = computeTaskBaseline(
      id,
      points.filter((q) => q.localDate < today),
      cfg,
    );

    const hourById = new Map(own.map((s) => [s.id, s.localHour]));
    const historyHours = points
      .filter((p) => p.localDate < today)
      .map((p) => hourById.get(p.sessionId))
      .filter((h): h is number => h !== undefined);
    const todayTimeOfDay = todaySession ? timeOfDayContext(historyHours, todaySession.localHour) : null;

    tasks[id] = {
      assessmentId: id,
      todayTimeOfDay,
      domain: ASSESSMENT_DOMAIN[id],
      variant,
      baseline,
      points,
      shown,
      dailyScores,
      scoreSetups,
      todaySession,
      todayScore: todayEntry?.score ?? null,
      todayState: dataState({
        sessionStatus: todaySession?.status ?? null,
        quality: todaySession?.quality ?? null,
        baselineStatus: todaySession ? priorBaseline.status : baseline.status,
      }),
    };
  }

  // Composite per day: domains whose day score exists.
  const dates = new Set<string>();
  for (const id of BATTERY_ORDER) for (const d of tasks[id].dailyScores) if (d.score) dates.add(d.date);
  const composites: DayComposite[] = [...dates].sort().map((date) => {
    const domains: Partial<Record<DomainId, { z: number; quality: BaselinePoint['quality'] }>> = {};
    for (const id of BATTERY_ORDER) {
      const d = tasks[id].dailyScores.find((x) => x.date === date);
      if (d?.score) domains[ASSESSMENT_DOMAIN[id]] = { z: d.score.z, quality: d.quality };
    }
    return { date, composite: computeComposite(domains) };
  });

  const remaining = BATTERY_ORDER.map((id) => {
    const b = tasks[id].baseline;
    return b.status === 'calibrating' ? b.remaining : 0;
  });
  const required = DEFAULT_BASELINE_CONFIG.familiarizationSessions + DEFAULT_BASELINE_CONFIG.minSessions;
  const calibrationRemaining = Math.max(...remaining);
  const overall = BATTERY_ORDER.map((id) => tasks[id].baseline.status).sort((a, b) => STATUS_RANK[a] - STATUS_RANK[b])[0]!;

  // Context markers for charts use the same eligible population.
  const sorted = [...eligibleSessions].sort((a, b) => a.startedAtUtc.localeCompare(b.startedAtUtc));
  const deviceChangeDates: string[] = [];
  const versionChangeDates: string[] = [];
  const lastVersion = new Map<AssessmentId, string>();
  let lastInstall: string | null = null;
  for (const s of sorted) {
    if (lastInstall !== null && s.device.installId !== lastInstall && !deviceChangeDates.includes(s.localDate)) {
      deviceChangeDates.push(s.localDate);
    }
    lastInstall = s.device.installId;
    const prev = lastVersion.get(s.assessmentId);
    if (prev && prev !== s.assessmentVersion && !versionChangeDates.includes(s.localDate)) versionChangeDates.push(s.localDate);
    lastVersion.set(s.assessmentId, s.assessmentVersion);
  }

  const todayComposite = composites.find((c) => c.date === today)?.composite ?? null;
  const dailyDoneToday = BATTERY_ORDER.every((id) =>
    eligibleSessions.some((s) => s.assessmentId === id && s.localDate === today && s.status === 'completed'),
  );

  return {
    tasks,
    today,
    todayComposite,
    dailyDoneToday,
    composites,
    calibrationRemaining,
    calibrationRequired: required,
    calibrationDone: Math.max(0, required - calibrationRemaining),
    overallBaselineStatus: overall,
    learningTrendTasks: BATTERY_ORDER.filter((id) => {
      const b = tasks[id].baseline;
      return b.status !== 'calibrating' && b.learningTrend !== 'none';
    }),
    totalSessions: sessions.length,
    deviceChangeDates,
    versionChangeDates,
    recalibrationDates: recalibrations.map((r) => r.slice(0, 10)),
    recalibratedAfterUtc,
    consistencyCheckDates: [...new Set(consistencyCheckDates)].sort(),
    restoreDates: [...new Set(restoreDates)].sort(),
    unverified: sessions
      .filter((s) => !s.isDemo && !isQualifiedForCalibration(s))
      .sort((a, b) => a.startedAtUtc.localeCompare(b.startedAtUtc)),
  };
}
