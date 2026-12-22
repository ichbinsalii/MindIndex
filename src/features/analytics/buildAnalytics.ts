import { ASSESSMENT_DOMAIN, type AssessmentId, type DomainId } from '@/core/assessment-engine/types';
import { BATTERY_ORDER, TASKS } from '@/core/assessment-engine/registry';
import {
  TASK_SCORING,
  computeComposite,
  computeTaskBaseline,
  dataState,
  firstSessionPerDay,
  isEligibleForTrend,
  isEstablishedReference,
  relativeScore,
  runLengthOf,
  RUN_LENGTHS,
  taskReferencesBeforeEachDay,
  timeOfDayContext,
  DEFAULT_BASELINE_CONFIG,
  type BaselineConfig,
  type BaselinePoint,
  type BaselineResult,
  type CompositeResult,
  type DataState,
  type RelativeScore,
  type RunLength,
  type TimeOfDayContext,
} from '@/core/scoring-engine';
import type { StoredSession } from '@/services/database/repositories';
import { localDateOf } from '@/utils/time';

/**
 * Glue between stored sessions and the pure scoring engine. Pure function of its inputs
 * (no I/O, `today` passed in) so screens and tests get identical numbers.
 *
 * Leakage rule: a day's session is scored against a baseline built ONLY from earlier days.
 * Length rule: Daily and Full runs are scored only against earlier runs of the same length.
 */
export type RunPoint = BaselinePoint & { length: RunLength };

interface LengthSeries {
  /** Baseline including every day up to and including today (for calibration progress). */
  baseline: BaselineResult;
  /** The day's points that came from runs of this length, chronological. */
  points: RunPoint[];
}

/** How far the baseline of one run length is, over all tasks. */
interface LengthProgress {
  /** Earliest status across tasks: only as calibrated as the least-calibrated task. */
  status: BaselineResult['status'];
  /** Days until the first MindIndex can appear (max over tasks). */
  remaining: number;
  required: number;
  done: number;
  /** Usable days collected for the baseline so far (min over tasks). */
  baselineDays: number;
}

interface TaskAnalytics {
  assessmentId: AssessmentId;
  domain: DomainId;
  variant: string;
  /** Scored points (first valid session per day, whatever its length), chronological. */
  points: RunPoint[];
  /** The same points split by run length, each with its own baseline. Never mix them in one chart. */
  byLength: Record<RunLength, LengthSeries>;
  /** Per-day z vs. the baseline from earlier days of the same length; null while calibrating. */
  dailyScores: DailyScore[];
  todaySession: StoredSession | null;
  todayScore: RelativeScore | null;
  todayState: DataState;
  /** Today's session hour vs. the usual hour of earlier scored sessions (context only). */
  todayTimeOfDay: TimeOfDayContext | null;
}

interface DailyScore {
  date: string;
  sessionId: string;
  length: RunLength;
  value: number;
  score: RelativeScore | null;
  /** The reference behind `score` was already frozen that day. */
  established: boolean;
  quality: BaselinePoint['quality'];
}

interface DayComposite {
  date: string;
  composite: CompositeResult;
  /** Every task score in the composite came from an established baseline. */
  established: boolean;
}

export interface Analytics {
  tasks: Record<AssessmentId, TaskAnalytics>;
  today: string;
  todayComposite: CompositeResult | null;
  /** True once every battery task has a completed session today. */
  dailyDoneToday: boolean;
  composites: DayComposite[];
  progress: Record<RunLength, LengthProgress>;
  /** The run length whose baseline is furthest along (then more days, then Daily). */
  mainLength: RunLength;
  /** Length of today's run that counts; null before one is taken. */
  todayLength: RunLength | null;
  /** The four below describe `mainLength`. */
  calibrationRemaining: number;
  calibrationRequired: number;
  calibrationDone: number;
  overallBaselineStatus: BaselineResult['status'];
  /** Tasks whose results were still improving with practice when the baseline was formed (SCORING_SPEC §6.1). */
  learningTrendTasks: AssessmentId[];
  totalSessions: number;
  deviceChangeDates: string[];
  versionChangeDates: string[];
  recalibrationDates: string[];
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

function furthestStatus(byLength: Record<RunLength, LengthSeries>): BaselineResult['status'] {
  return RUN_LENGTHS.map((l) => byLength[l].baseline.status).sort((a, b) => STATUS_RANK[b] - STATUS_RANK[a])[0]!;
}

/** Progress of one length over all tasks. */
function lengthProgress(tasks: Record<AssessmentId, TaskAnalytics>, length: RunLength): LengthProgress {
  const baselines = BATTERY_ORDER.map((id) => tasks[id].byLength[length].baseline);
  const required = DEFAULT_BASELINE_CONFIG.familiarizationSessions + DEFAULT_BASELINE_CONFIG.minSessions;
  const remaining = Math.max(...baselines.map((b) => (b.status === 'calibrating' ? b.remaining : 0)));
  return {
    status: baselines.map((b) => b.status).sort((a, b) => STATUS_RANK[a] - STATUS_RANK[b])[0]!,
    remaining,
    required,
    done: Math.max(0, required - remaining),
    baselineDays: Math.min(
      ...baselines.map((b) => (b.status === 'calibrating' ? b.validSessions : b.familiarizationUsed + b.reference.n)),
    ),
  };
}

export function buildAnalytics(
  sessions: readonly StoredSession[],
  today: string,
  recalibrations: readonly string[] = [],
): Analytics {
  const recalibratedAfterUtc = recalibrations.length ? [...recalibrations].sort().at(-1) : undefined;
  const cfg: BaselineConfig = { ...DEFAULT_BASELINE_CONFIG, ...(recalibratedAfterUtc ? { recalibratedAfterUtc } : {}) };
  const tasks = {} as Record<AssessmentId, TaskAnalytics>;

  // Exclude practice before daily selection, baseline construction,
  // today's fallback session and chart context are derived.
  const eligibleSessions = sessions.filter(isEligibleForTrend);
  for (const id of BATTERY_ORDER) {
    const variant = TASKS[id].variantFor('daily');
    const own = eligibleSessions.filter((s) => s.assessmentId === id && s.variant === variant);
    const raw = own.flatMap((s): RunPoint[] => {
      const point = toPoint(s);
      const length = runLengthOf(s);
      return point && length ? [{ ...point, length }] : [];
    });
    // One session per day over both lengths, so a second run can never replace the first.
    const points: RunPoint[] = firstSessionPerDay(raw);
    const higher = TASK_SCORING[id].higherIsBetter;

    const byLength = {} as Record<RunLength, LengthSeries>;
    const scored = new Map<string, DailyScore>();
    for (const length of RUN_LENGTHS) {
      const series = points.filter((p) => p.length === length);
      byLength[length] = { baseline: computeTaskBaseline(id, series, cfg), points: series };
      const references = taskReferencesBeforeEachDay(id, series, cfg);
      series.forEach((p, i) => {
        const reference = references[i] ?? null;
        scored.set(p.sessionId, {
          date: p.localDate,
          sessionId: p.sessionId,
          length,
          value: p.value,
          score: reference && relativeScore(p.value, reference, higher),
          established: reference !== null && isEstablishedReference(reference, cfg),
          quality: p.quality,
        });
      });
    }
    const dailyScores = points.map((p) => scored.get(p.sessionId)!);

    const todayAll = own.filter((s) => s.localDate === today).sort((a, b) => a.startedAtUtc.localeCompare(b.startedAtUtc));
    const todayPoint = points.find((p) => p.localDate === today) ?? null;
    const todaySession =
      (todayPoint ? todayAll.find((s) => s.id === todayPoint.sessionId) : todayAll.at(-1)) ?? null;
    const todayEntry = dailyScores.find((d) => d.date === today) ?? null;
    const todayLength = todaySession && runLengthOf(todaySession);
    const priorStatus = todayLength
      ? computeTaskBaseline(id, byLength[todayLength].points.filter((q) => q.localDate < today), cfg).status
      : null;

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
      points,
      byLength,
      dailyScores,
      todaySession,
      todayScore: todayEntry?.score ?? null,
      todayState: dataState({
        sessionStatus: todaySession?.status ?? null,
        quality: todaySession?.quality ?? null,
        baselineStatus: priorStatus ?? furthestStatus(byLength),
      }),
    };
  }

  // Composite per day: domains whose day score exists.
  const dates = new Set<string>();
  for (const id of BATTERY_ORDER) for (const d of tasks[id].dailyScores) if (d.score) dates.add(d.date);
  const composites: DayComposite[] = [...dates].sort().map((date) => {
    const domains: Partial<Record<DomainId, { z: number; quality: BaselinePoint['quality'] }>> = {};
    const established = new Set<DomainId>();
    for (const id of BATTERY_ORDER) {
      const d = tasks[id].dailyScores.find((x) => x.date === date);
      if (!d?.score) continue;
      domains[ASSESSMENT_DOMAIN[id]] = { z: d.score.z, quality: d.quality };
      if (d.established) established.add(ASSESSMENT_DOMAIN[id]);
    }
    const composite = computeComposite(domains);
    return { date, composite, established: composite.domainsUsed.every((d) => established.has(d)) };
  });

  const progress = { daily: lengthProgress(tasks, 'daily'), full: lengthProgress(tasks, 'full') };
  const days = (length: RunLength) =>
    new Set(BATTERY_ORDER.flatMap((id) => tasks[id].byLength[length].points.map((p) => p.localDate))).size;
  const mainLength: RunLength =
    (STATUS_RANK[progress.full.status] - STATUS_RANK[progress.daily.status] || days('full') - days('daily')) > 0
      ? 'full'
      : 'daily';
  const main = progress[mainLength];
  const todayRun = BATTERY_ORDER.map((id) => tasks[id].todaySession).find((s) => s !== null);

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
    progress,
    mainLength,
    todayLength: todayRun ? runLengthOf(todayRun) : null,
    calibrationRemaining: main.remaining,
    calibrationRequired: main.required,
    calibrationDone: main.done,
    overallBaselineStatus: main.status,
    learningTrendTasks: BATTERY_ORDER.filter((id) => {
      const b = tasks[id].byLength[mainLength].baseline;
      return b.status !== 'calibrating' && b.learningTrend !== 'none';
    }),
    totalSessions: sessions.length,
    deviceChangeDates,
    versionChangeDates,
    recalibrationDates: recalibrations.map(localDateOf).filter((d): d is string => d !== null),
  };
}
