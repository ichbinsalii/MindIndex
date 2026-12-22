/**
 * The former comparison of test scores between two periods. The app no longer computes or shows it
 * (D-067). It stays here because the acceptance checks of the demo generator use it.
 */
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { ASSESSMENT_DOMAIN } from '@/core/assessment-engine/types';
import type { ExperimentRecord } from '@/core/experiments';
import { addDays } from '@/core/scoring-engine';
import { isFiniteNumber, mannWhitney, median, type MannWhitneyResult } from '@/core/statistics';
import type { Analytics } from '@/features/analytics/buildAnalytics';

export interface ExperimentConfig {
  minPerPeriod: number;
}

export const DEFAULT_EXPERIMENT_CONFIG: Readonly<ExperimentConfig> = Object.freeze({ minPerPeriod: 5 });

export type ExperimentComparison =
  | {
      status: 'insufficient';
      reason: 'too_few_pre' | 'too_few_during' | 'too_few_both';
      nPre: number;
      nDuring: number;
      required: number;
    }
  | {
      status: 'ok';
      preMedian: number;
      duringMedian: number;
      /** duringMedian − preMedian (pass sign-adjusted z values so positive = better). */
      difference: number;
      nPre: number;
      nDuring: number;
      /** Mann–Whitney of during vs pre: positive z / rank-biserial = during tends higher. */
      mannWhitney: MannWhitneyResult;
      rankBiserial: number;
    };

/**
 * Compares an experiment period with its pre-experiment reference period.
 * Observational, not a randomized trial: expectation, seasonality and practice
 * effects are not controlled. `minPerPeriod` is raised to at least 3, the
 * minimum for the Mann–Whitney normal approximation used here.
 */
export function compareExperimentPeriods(
  pre: readonly number[],
  during: readonly number[],
  cfg: ExperimentConfig = DEFAULT_EXPERIMENT_CONFIG,
): ExperimentComparison {
  const required = Math.max(3, Number.isFinite(cfg.minPerPeriod) ? Math.ceil(cfg.minPerPeriod) : 5);
  const a = pre.filter(isFiniteNumber);
  const b = during.filter(isFiniteNumber);
  const preShort = a.length < required;
  const duringShort = b.length < required;
  if (preShort || duringShort) {
    return {
      status: 'insufficient',
      reason: preShort && duringShort ? 'too_few_both' : preShort ? 'too_few_pre' : 'too_few_during',
      nPre: a.length,
      nDuring: b.length,
      required,
    };
  }
  const mw = mannWhitney(b, a) as MannWhitneyResult;
  const preMedian = median(a) as number;
  const duringMedian = median(b) as number;
  return {
    status: 'ok',
    preMedian,
    duringMedian,
    difference: duringMedian - preMedian,
    nPre: a.length,
    nDuring: b.length,
    mannWhitney: mw,
    rankBiserial: mw.rankBiserial,
  };
}

export interface DayValue {
  date: string;
  /** Sign-adjusted: positive = better than the user's own reference. */
  z: number;
}

export interface ExperimentAnalysis {
  comparison: ExperimentComparison;
  preDates: string[];
  duringDates: string[];
}

/**
 * Splits daily values into the reference and experiment windows and compares them.
 * Values outside both windows are ignored. Days after `today` cannot exist, so a running
 * experiment is compared on the days observed so far.
 */
export function analyzeExperiment(
  e: Pick<ExperimentRecord, 'referenceStart' | 'startDate' | 'endDate'>,
  values: readonly DayValue[],
  minPerPeriod: number = DEFAULT_EXPERIMENT_CONFIG.minPerPeriod,
): ExperimentAnalysis {
  const refEnd = addDays(e.startDate, -1)!;
  const pre = values.filter((v) => inRange(v.date, e.referenceStart, refEnd));
  const during = values.filter((v) => inRange(v.date, e.startDate, e.endDate));
  return {
    comparison: compareExperimentPeriods(
      pre.map((v) => v.z),
      during.map((v) => v.z),
      { minPerPeriod },
    ),
    preDates: pre.map((v) => v.date),
    duringDates: during.map((v) => v.date),
  };
}

const inRange = (date: string, from: string, to: string) => date >= from && date <= to;

/** Composite and per-task comparison of a plan's two periods, from the daily baseline-relative scores. */
export function scoreComparison(experiment: ExperimentRecord, analytics: Analytics) {
  const composite: DayValue[] = analytics.composites
    .flatMap((c) => (c.composite.status === 'ok' ? [{ date: c.date, z: c.composite.zMean }] : []));
  return {
    overall: analyzeExperiment(experiment, composite),
    domains: BATTERY_ORDER.map((id) => ({
      domain: ASSESSMENT_DOMAIN[id],
      analysis: analyzeExperiment(experiment, analytics.tasks[id].dailyScores
        .filter((d) => d.score !== null && d.quality === 'usable')
        .map((d) => ({ date: d.date, z: d.score!.z }))),
    })),
  };
}
