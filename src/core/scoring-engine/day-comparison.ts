/**
 * Descriptive day comparison: Insights from analysis version `compare-1.0.0` (SCORING_SPEC §9.10;
 * Phase 4 audit §3.3, remediation item P0-2).
 *
 * It DESCRIBES the person's own days; it does not test anything. For one exposure variable and one
 * outcome it splits the days of a fixed window into two groups by a fixed, pre-stated band that is
 * the same for every user, and reports the size, median and interquartile range of each group and
 * the difference of the medians. There is no p-value, q-value, interval, strength label or ranking,
 * and nothing here makes a claim of statistical error control.
 *
 * Pure: no I/O and no clock. `today` is passed in. Days without data are counted, never filled.
 */
import { isFiniteNumber, quantile } from '@/core/statistics';
import type { ActiveLifestyleVariable } from '@/types/lifestyle';
import { addDays } from './dates';

/** Analysis version of the Insights comparison (recorded in SCORING_SPEC §9.10). */
export const DAY_COMPARISON_VERSION = 'compare-1.0.0';
/** The window: the last 90 calendar days ending yesterday (today is never included). */
export const COMPARISON_WINDOW_DAYS = 90;
/** Each group needs at least this many eligible days before any statistic is shown. */
export const COMPARISON_MIN_PER_GROUP = 7;

/**
 * A fixed two-band split. `low` and `high` are explicit inequalities, so a value equal to a
 * threshold belongs to exactly one group (or to the excluded middle). Never tuned to a user's data.
 */
export interface ComparisonBands {
  low: { op: 'lt' | 'le'; value: number };
  high: { op: 'ge' | 'gt'; value: number };
}

const RATING_BANDS: ComparisonBands = frozenBands({ low: { op: 'le', value: 3 }, high: { op: 'ge', value: 7 } });

/**
 * The bands, set once (SCORING_SPEC §9.10). Units are the stored units: hours for sleep and work,
 * minutes for screen time and short-form video, 0–10 for ratings.
 */
/** Freezes a band definition and both of its edges, so no nested value can be changed. */
function frozenBands(bands: ComparisonBands): ComparisonBands {
  return Object.freeze({ low: Object.freeze({ ...bands.low }), high: Object.freeze({ ...bands.high }) });
}

export const COMPARISON_BANDS: Readonly<Record<ActiveLifestyleVariable, ComparisonBands>> = Object.freeze({
  sleepHours: frozenBands({ low: { op: 'lt', value: 6 }, high: { op: 'ge', value: 7 } }),
  screenTimeMin: frozenBands({ low: { op: 'lt', value: 120 }, high: { op: 'ge', value: 240 } }),
  shortVideoMin: frozenBands({ low: { op: 'lt', value: 30 }, high: { op: 'ge', value: 60 } }),
  workHours: frozenBands({ low: { op: 'lt', value: 4 }, high: { op: 'ge', value: 8 } }),
  sleepQuality: RATING_BANDS,
  stress: RATING_BANDS,
  fatigue: RATING_BANDS,
  focus: RATING_BANDS,
  energy: RATING_BANDS,
  mood: RATING_BANDS,
});

export type Band = 'low' | 'high' | 'middle';

export function bandOf(value: number, bands: ComparisonBands): Band {
  const low = bands.low.op === 'lt' ? value < bands.low.value : value <= bands.low.value;
  const high = bands.high.op === 'ge' ? value >= bands.high.value : value > bands.high.value;
  if (low && high) throw new Error('overlapping comparison bands');
  return low ? 'low' : high ? 'high' : 'middle';
}

/** The exposure recorded on a date. `value: null` = recorded, but outside the allowed range. */
export interface ExposureEntry {
  value: number | null;
}

export interface ComparisonInput {
  /** Outcome per local date: a usable domain z, or an eligible log value. */
  outcome: ReadonlyMap<string, number>;
  /** Exposure per local date. Absent = nothing recorded that day. */
  exposure: ReadonlyMap<string, ExposureEntry>;
  bands: ComparisonBands;
  /** The person's local date. The window ends the day before. */
  today: string;
  windowDays?: number;
  minPerGroup?: number;
}

export interface GroupSummary {
  n: number;
  /** null until the comparison is shown (both groups at the minimum). */
  median: number | null;
  q1: number | null;
  q3: number | null;
}

export interface DayComparison {
  windowStart: string;
  /** Yesterday. Also the "as of" date. */
  windowEnd: string;
  windowDays: number;
  minPerGroup: number;
  /** Missingness, all within the window. */
  daysWithOutcome: number;
  daysWithExposure: number;
  /** Exposure recorded but outside the allowed range (not compared). */
  daysExcludedByRule: number;
  /** Days with both an outcome and an eligible exposure. */
  daysPaired: number;
  /** Paired days between the two bands (not compared). */
  daysInMiddle: number;
  low: GroupSummary;
  high: GroupSummary;
  /** `ok` only if each group has at least `minPerGroup` days. */
  status: 'ok' | 'insufficient';
  /** high median − low median; null unless status is ok. */
  difference: number | null;
}

function summarize(values: readonly number[], show: boolean): GroupSummary {
  if (!show) return { n: values.length, median: null, q1: null, q3: null };
  return {
    n: values.length,
    median: quantile(values, 0.5),
    q1: quantile(values, 0.25),
    q3: quantile(values, 0.75),
  };
}

function positiveInt(value: number | undefined, fallback: number): number {
  return isFiniteNumber(value) && value >= 1 ? Math.floor(value) : fallback;
}

/** Returns null only if `today` is not a valid local date. */
export function compareDays(input: ComparisonInput): DayComparison | null {
  const windowDays = positiveInt(input.windowDays, COMPARISON_WINDOW_DAYS);
  const minPerGroup = positiveInt(input.minPerGroup, COMPARISON_MIN_PER_GROUP);
  const windowEnd = addDays(input.today, -1);
  const windowStart = windowEnd === null ? null : addDays(windowEnd, -(windowDays - 1));
  if (windowEnd === null || windowStart === null) return null;

  let daysWithOutcome = 0;
  let daysWithExposure = 0;
  let daysExcludedByRule = 0;
  let daysInMiddle = 0;
  const low: number[] = [];
  const high: number[] = [];
  for (let i = 0; i < windowDays; i++) {
    const date = addDays(windowStart, i);
    if (date === null) continue;
    const y = input.outcome.get(date);
    const hasOutcome = isFiniteNumber(y);
    if (hasOutcome) daysWithOutcome++;
    const entry = input.exposure.get(date);
    if (entry && entry.value === null) daysExcludedByRule++;
    const x = entry?.value;
    if (!isFiniteNumber(x)) continue;
    daysWithExposure++;
    if (!hasOutcome) continue;
    const band = bandOf(x, input.bands);
    if (band === 'low') low.push(y);
    else if (band === 'high') high.push(y);
    else daysInMiddle++;
  }
  const ok = low.length >= minPerGroup && high.length >= minPerGroup;
  const lowSummary = summarize(low, ok);
  const highSummary = summarize(high, ok);
  const difference = ok && lowSummary.median !== null && highSummary.median !== null
    ? highSummary.median - lowSummary.median
    : null;
  return {
    windowStart,
    windowEnd,
    windowDays,
    minPerGroup,
    daysWithOutcome,
    daysWithExposure,
    daysExcludedByRule,
    daysPaired: low.length + high.length + daysInMiddle,
    daysInMiddle,
    low: lowSummary,
    high: highSummary,
    status: ok ? 'ok' : 'insufficient',
    difference,
  };
}
