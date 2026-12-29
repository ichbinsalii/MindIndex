/**
 * Change markers: the day from which a person changes a habit, with the everyday measures before and
 * after it (D-073). They are stored as "experiments". The habit plans of earlier versions are the same
 * records: each is read as a marker on its first day and keeps its own periods.
 * Test results are not compared (D-067). Pure TypeScript (no I/O, `today` passed in).
 * See SCORING_SPEC §9.3 and §9.7.
 */
import { addDays } from '../scoring-engine';

/** Only plans of earlier versions were completed or stopped. A marker stays "active". */
export type ExperimentStatus = 'active' | 'completed' | 'cancelled';
/** Daily note of a plan of an earlier version. Stored, exported and restored, no longer asked. */
export type Adherence = 'yes' | 'partly' | 'no';

export interface ExperimentRecord {
  id: string;
  /** Habit key, e.g. "less_short_video". */
  kind: string;
  durationDays: number;
  /** First day of the period before (inclusive). It ends the day before `startDate`. */
  referenceStart: string;
  /** The marked day. For an earlier plan: its first day. */
  startDate: string;
  /** Last day of the period after (inclusive). */
  endDate: string;
  status: ExperimentStatus;
  createdAtUtc: string;
  endedAtUtc: string | null;
  /** If–then sentence of an earlier plan. */
  ifThenPlan: string | null;
  /** Set-up steps ticked in an earlier plan. */
  setupDone: string[];
  isDemo: boolean;
}

/** Days on each side of a new marker. Fixed when it is set, so nobody can choose them by the result. */
export const MARKER_WINDOW_DAYS = 28;

export type ChangePeriods = Pick<ExperimentRecord, 'referenceStart' | 'startDate' | 'endDate'>;

/** The periods of a marker set on `today`: the 28 days before it and the 28 days after it. */
export function markerPeriods(today: string): ChangePeriods & Pick<ExperimentRecord, 'durationDays'> {
  const referenceStart = addDays(today, -MARKER_WINDOW_DAYS);
  const endDate = addDays(today, MARKER_WINDOW_DAYS);
  if (referenceStart === null || endDate === null) throw new Error('Invalid local date');
  return { durationDays: MARKER_WINDOW_DAYS, referenceStart, startDate: today, endDate };
}

/**
 * The periods a stored record covers. A plan stopped early ends on the day it was stopped
 * (`endedOn`, the local date of `endedAtUtc`). One stopped on or before its first day has no day
 * after it, so it marks no change: null.
 */
export function changePeriods(
  e: ChangePeriods & Pick<ExperimentRecord, 'status'>,
  endedOn: string | null,
): ChangePeriods | null {
  const { referenceStart, startDate, endDate } = e;
  if (e.status !== 'cancelled' || endedOn === null) return { referenceStart, startDate, endDate };
  if (endedOn <= startDate) return null;
  return { referenceStart, startDate, endDate: endedOn < endDate ? endedOn : endDate };
}

export * from './lifeOutcomes';
