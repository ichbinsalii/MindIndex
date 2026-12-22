/**
 * Personal experiments: an observational before/after comparison of the user's own data.
 * Pure TypeScript (no I/O, `today` passed in). NOT a randomized trial — see SCORING_SPEC §9.3.
 */
import {
  DEFAULT_EXPERIMENT_CONFIG,
  addDays,
  compareExperimentPeriods,
  daysBetween,
  type ExperimentComparison,
} from '../scoring-engine';

export const EXPERIMENT_DURATIONS = [7, 14, 21, 28] as const;
export type ExperimentDuration = (typeof EXPERIMENT_DURATIONS)[number];

export type ExperimentStatus = 'active' | 'completed' | 'cancelled';
export type ExperimentPhase = 'reference' | 'running' | 'finished' | 'cancelled';
export type Adherence = 'yes' | 'partly' | 'no';

export interface ExperimentRecord {
  id: string;
  /** Template key, e.g. "less_short_video". */
  kind: string;
  durationDays: number;
  /** First day of the pre-experiment reference period (inclusive). */
  referenceStart: string;
  /** First experiment day (inclusive). The reference period ends the day before. */
  startDate: string;
  /** Last experiment day (inclusive). */
  endDate: string;
  status: ExperimentStatus;
  createdAtUtc: string;
  endedAtUtc: string | null;
  /** Optional if–then plan written or accepted by the user. */
  ifThenPlan: string | null;
  /** Stable ids of completed set-up steps for this experiment. */
  setupDone: string[];
  isDemo: boolean;
}

export interface ExperimentPlan {
  referenceStart: string;
  startDate: string;
  endDate: string;
  /** Logged days already inside the look-back window. */
  referenceDaysAvailable: number;
  /** True when enough past data exists to start today; otherwise a reference period comes first. */
  startsNow: boolean;
}

function req(d: string | null): string {
  if (d === null) throw new Error('Invalid local date');
  return d;
}

/** Inclusive date-range membership on YYYY-MM-DD strings. */
function inRange(date: string, from: string, to: string): boolean {
  return date >= from && date <= to;
}

/**
 * Chooses the periods for a new experiment.
 * - If the `durationDays` before today already contain ≥ `minPerPeriod` logged days, that window is
 *   the reference and the experiment starts today.
 * - Otherwise a reference period of `durationDays` starts today and the experiment follows it.
 * The periods depend on the daily log only, never on a task result (D-067).
 */
export function planExperiment(
  today: string,
  durationDays: number,
  loggedDates: readonly string[],
  minPerPeriod: number = DEFAULT_EXPERIMENT_CONFIG.minPerPeriod,
): ExperimentPlan {
  if (!Number.isInteger(durationDays) || durationDays < 1) throw new Error('durationDays must be a positive integer');
  const lookBackStart = req(addDays(today, -durationDays));
  const yesterday = req(addDays(today, -1));
  const available = new Set(loggedDates.filter((d) => inRange(d, lookBackStart, yesterday))).size;
  if (available >= minPerPeriod) {
    return {
      referenceStart: lookBackStart,
      startDate: today,
      endDate: req(addDays(today, durationDays - 1)),
      referenceDaysAvailable: available,
      startsNow: true,
    };
  }
  const startDate = req(addDays(today, durationDays));
  return {
    referenceStart: today,
    startDate,
    endDate: req(addDays(startDate, durationDays - 1)),
    referenceDaysAvailable: available,
    startsNow: false,
  };
}

export function experimentPhase(e: Pick<ExperimentRecord, 'status' | 'startDate' | 'endDate'>, today: string): ExperimentPhase {
  if (e.status === 'cancelled') return 'cancelled';
  if (e.status === 'completed') return 'finished';
  if (today < e.startDate) return 'reference';
  if (today > e.endDate) return 'finished';
  return 'running';
}

export interface ExperimentProgress {
  phase: ExperimentPhase;
  /** 1-based experiment day while running; null otherwise. */
  day: number | null;
  total: number;
  /** Days until the experiment starts (reference phase only). */
  daysUntilStart: number | null;
}

export function experimentProgress(e: ExperimentRecord, today: string): ExperimentProgress {
  const phase = experimentPhase(e, today);
  return {
    phase,
    day: phase === 'running' ? (daysBetween(e.startDate, today) ?? 0) + 1 : null,
    total: e.durationDays,
    daysUntilStart: phase === 'reference' ? daysBetween(today, e.startDate) : null,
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
  const refEnd = req(addDays(e.startDate, -1));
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

export interface AdherenceSummary {
  yes: number;
  partly: number;
  no: number;
  /** Experiment days so far (today included), capped at the duration. */
  elapsed: number;
  logged: number;
}

export function summarizeAdherence(
  e: Pick<ExperimentRecord, 'startDate' | 'endDate' | 'durationDays'>,
  days: readonly { date: string; adherence: Adherence }[],
  today: string,
): AdherenceSummary {
  const inWindow = days.filter((d) => inRange(d.date, e.startDate, e.endDate) && d.date <= today);
  const sinceStart = daysBetween(e.startDate, today);
  const elapsed = sinceStart === null || sinceStart < 0 ? 0 : Math.min(e.durationDays, sinceStart + 1);
  return {
    yes: inWindow.filter((d) => d.adherence === 'yes').length,
    partly: inWindow.filter((d) => d.adherence === 'partly').length,
    no: inWindow.filter((d) => d.adherence === 'no').length,
    elapsed,
    logged: inWindow.length,
  };
}

export * from './lifeOutcomes';
