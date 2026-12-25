/**
 * Validation metrics for a demo dataset, computed through the app's own analysis pipeline
 * (buildAnalytics → buildAssociations, compareLifeOutcomes). The comparison of test scores between the
 * two periods is no longer part of the app; it comes from ./experimentAnalysis. Test-only.
 */
import { BATTERY_ORDER, TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { compareLifeOutcomes, type Adherence, type ExperimentRecord } from '@/core/experiments';
import { eligibleValue } from '@/core/lifestyle/eligibility';
import { spearman } from '@/core/statistics';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { buildAssociations } from '@/features/analytics/associations';
import { demoPracticeGain, type DemoDataset } from '@/features/demo/generateDemo';
import type { StoredSession } from '@/services/database/repositories';
import { ACTIVE_ANALYSIS_KEYS, type LifestyleLog } from '@/types/lifestyle';
import { addDays } from '@/utils/time';
import { scoreComparison } from './experimentAnalysis';

export interface MetricsInput {
  today: string;
  days: number;
  sessions: readonly StoredSession[];
  logs: readonly LifestyleLog[];
  experiment: ExperimentRecord | null;
  experimentDays: readonly { date: string; adherence: Adherence }[];
}

const round = (v: number | null | undefined, dp = 2) => (v === null || v === undefined ? null : Math.round(v * 10 ** dp) / 10 ** dp);

function taskValue(s: StoredSession): number | null {
  const v = s.metrics[TASKS[s.assessmentId].primaryMetric];
  if (typeof v !== 'number') return null;
  return TASKS[s.assessmentId].higherIsBetter ? v : -v;
}

export function demoMetrics(input: MetricsInput) {
  const { today, days, sessions, logs, experiment } = input;
  const dates = Array.from({ length: days }, (_, i) => addDays(today, i - (days - 1)));
  const sessionDates = new Set(sessions.map((s) => s.localDate));
  const logByDate = new Map(logs.map((l) => [l.localDate, l]));
  const count = (f: (d: string) => boolean) => dates.filter(f).length;

  const coverage = {
    days,
    assessmentDays: sessionDates.size,
    logDays: logByDate.size,
    both: count((d) => sessionDates.has(d) && logByDate.has(d)),
    assessmentOnly: count((d) => sessionDates.has(d) && !logByDate.has(d)),
    logOnly: count((d) => !sessionDates.has(d) && logByDate.has(d)),
    neither: count((d) => !sessionDates.has(d) && !logByDate.has(d)),
    assessmentMissingRate: round(1 - sessionDates.size / days),
    logMissingRate: round(1 - logByDate.size / days),
    fieldNullRateOnLoggedDays: Object.fromEntries(
      ACTIVE_ANALYSIS_KEYS.map((k) => [k, round(logs.filter((l) => l[k] === null).length / Math.max(1, logs.length))]),
    ),
  };

  // Raw Spearman between each log field and each task (task sign-adjusted: + = better).
  const byTaskDate = new Map<AssessmentId, Map<string, number>>();
  for (const id of BATTERY_ORDER) byTaskDate.set(id, new Map());
  for (const s of sessions) {
    const v = taskValue(s);
    if (v !== null && !byTaskDate.get(s.assessmentId)!.has(s.localDate)) byTaskDate.get(s.assessmentId)!.set(s.localDate, v);
  }
  const rawLogTask: Record<string, Record<string, number | null>> = {};
  for (const k of ACTIVE_ANALYSIS_KEYS) {
    rawLogTask[k] = {};
    for (const id of BATTERY_ORDER) {
      const xs: number[] = [];
      const ys: number[] = [];
      for (const [date, v] of byTaskDate.get(id)!) {
        const x = eligibleValue(k, logByDate.get(date)?.[k]);
        if (x !== null) { xs.push(x); ys.push(v); }
      }
      rawLogTask[k]![id] = round(spearman(xs, ys));
    }
  }
  const logLog: { a: string; b: string; rho: number | null; n: number }[] = [];
  ACTIVE_ANALYSIS_KEYS.forEach((a, i) => ACTIVE_ANALYSIS_KEYS.slice(i + 1).forEach((b) => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const l of logs) {
      const x = eligibleValue(a, l[a]);
      const y = eligibleValue(b, l[b]);
      if (x !== null && y !== null) { xs.push(x); ys.push(y); }
    }
    logLog.push({ a, b, rho: round(spearman(xs, ys)), n: xs.length });
  }));
  const taskTask: { a: string; b: string; rho: number | null }[] = [];
  BATTERY_ORDER.forEach((a, i) => BATTERY_ORDER.slice(i + 1).forEach((b) => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const [date, v] of byTaskDate.get(a)!) {
      const w = byTaskDate.get(b)!.get(date);
      if (w !== undefined) { xs.push(v); ys.push(w); }
    }
    taskTask.push({ a, b, rho: round(spearman(xs, ys)) });
  }));

  // What the app itself would compute and show.
  const analytics = buildAnalytics(sessions, today);
  const assoc = buildAssociations(analytics, logs, true);
  const tested = (assoc.extended?.tested ?? []).map((r) => ({
    pair: 'domain' in r ? `${r.variable}~${r.domain}` : `${r.variable}~${(r as { outcome: string }).outcome}`,
    n: r.n,
    rho: r.rho,
    q: round(r.q, 3),
    reportable: r.reportable,
  }));

  let experimentSummary = null;
  if (experiment) {
    const view = scoreComparison(experiment, analytics);
    const cmp = (a: typeof view.overall) =>
      a.comparison.status === 'ok'
        ? {
            nPre: a.comparison.nPre,
            nDuring: a.comparison.nDuring,
            preMedianZ: round(a.comparison.preMedian),
            duringMedianZ: round(a.comparison.duringMedian),
            differenceZ: round(a.comparison.difference),
            rankBiserial: round(a.comparison.rankBiserial),
            p: round(a.comparison.mannWhitney.p, 3),
          }
        : { status: a.comparison.status, nPre: a.comparison.nPre, nDuring: a.comparison.nDuring };
    const life = compareLifeOutcomes(
      logs.map((l) => ({
        localDate: l.localDate,
        sleepHours: l.sleepHours,
        screenTimeMin: l.screenTimeMin,
        shortVideoMin: l.shortVideoMin,
        focus: eligibleValue('focus', l.focus),
      })),
      experiment,
      5,
    );
    experimentSummary = {
      overall: cmp(view.overall),
      domains: Object.fromEntries(view.domains.map((d) => [d.domain, cmp(d.analysis)])),
      life,
      adherence: Object.fromEntries((['yes', 'partly', 'no'] as const)
        .map((a) => [a, input.experimentDays.filter((d) => d.adherence === a).length])),
    };
  }

  return {
    coverage,
    rawLogTask,
    logLog,
    maxAbsLogLog: logLog.reduce((m, r) => (r.rho !== null && Math.abs(r.rho) > Math.abs(m.rho ?? 0) ? r : m), logLog[0]!),
    taskTask,
    learningTrendTasks: analytics.learningTrendTasks,
    overallBaselineStatus: analytics.overallBaselineStatus,
    associations: tested,
    reportable: tested.filter((t) => t.reportable),
    experiment: experimentSummary,
  };
}

/** Task scale parameters of the demo model (generateDemo TASK_MODEL.sd). */
export const DEMO_TASK_SD: Record<AssessmentId, number> = { reaction_time: 16, sustained_attention: 0.3, working_memory_nback: 0.38, symbol_match: 2.6 };

/** Fewest assessed days a window needs before its practice mean is compared. */
export const MIN_PRACTICE_WINDOW_DAYS = 5;

/** Mean practice component on assessed experiment days minus assessed reference days, in task-SD units. */
export function practiceContribution(data: DemoDataset): Record<AssessmentId, number> {
  const out = {} as Record<AssessmentId, number>;
  for (const id of BATTERY_ORDER) {
    // Too few assessed days in a window gives NaN, so a caller cannot mistake it for 0.
    const mean = (phase: string) => {
      const xs = data.simulation.filter((d) => d.assessed && d.phase === phase).map((d) => d.practice[id]);
      return xs.length < MIN_PRACTICE_WINDOW_DAYS ? NaN : xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    out[id] = Math.round(((mean('experiment') - mean('reference')) / DEMO_TASK_SD[id]) * 1000) / 1000;
  }
  return out;
}

export type PracticeWindowCheck =
  | { status: 'insufficient'; nReference: number; nExperiment: number }
  | {
      status: 'ok';
      nReference: number;
      nExperiment: number;
      /** Batteries completed by the first assessed reference day, that day included. */
      batteriesAtReferenceStart: number;
      contribution: Record<AssessmentId, number>;
      /**
       * Largest contribution the practice curve allows, in task-SD units:
       * (gain − practice on the first assessed reference day) / sd. Practice only grows and every
       * experiment day comes after every reference day, so 0 ≤ contribution ≤ bound.
       */
      bound: Record<AssessmentId, number>;
    };

/**
 * Practice contribution with its window sizes, so "too few observations" is a status of its own
 * and never reaches an assertion as NaN.
 */
export function practiceWindowCheck(data: DemoDataset): PracticeWindowCheck {
  const assessed = (phase: string) => data.simulation.filter((d) => d.assessed && d.phase === phase);
  const reference = assessed('reference');
  const nReference = reference.length;
  const nExperiment = assessed('experiment').length;
  const first = reference[0];
  if (!first || nReference < MIN_PRACTICE_WINDOW_DAYS || nExperiment < MIN_PRACTICE_WINDOW_DAYS) {
    return { status: 'insufficient', nReference, nExperiment };
  }
  const bound = {} as Record<AssessmentId, number>;
  for (const id of BATTERY_ORDER) bound[id] = (demoPracticeGain(id, Infinity) - first.practice[id]) / DEMO_TASK_SD[id];
  return {
    status: 'ok',
    nReference,
    nExperiment,
    batteriesAtReferenceStart: first.priorBatteries + 1,
    contribution: practiceContribution(data),
    bound,
  };
}
