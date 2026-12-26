/**
 * MINDINDEX deterministic scoring engine. The ONLY source of performance
 * numbers in the app (LLMs never produce or modify scores). Every output is a
 * pure function of its input and SCORING_VERSION. See docs/SCORING_SPEC.md.
 *
 * The research prototypes `temporal-associations` and `temporal-inference` are not exported here:
 * a barrel export would put them in the app bundle. Tests import their files directly.
 */
export { SCORING_VERSION, TASK_SCORING } from './task-scoring';
export { isEligibleForTrend, isQualifiedForCalibration, runLengthOf, RUN_LENGTHS } from './eligibility';
export type { RunLength } from './eligibility';
export { nbackTally } from './nbackTally';
export type { NBackTally } from './nbackTally';

export {
  computeSessionMetrics,
  isScoredTrial,
  hasValidRt,
  VALIDITY_RULES,
} from './session-metrics';
export type { SessionMetricsInput } from './session-metrics';
export {
  checkConsistency,
  metricValuesEqual,
  reconstructedOutcome,
  MATCHING_ASSESSMENT_VERSIONS,
  MATCHING_SCORING_VERSIONS,
} from './consistency';
export type { ConsistencyInput, ConsistencyReason, ConsistencyResult, ConsistencyState, Provenance } from './consistency';

export {
  computeBaseline,
  baselineFingerprint,
  firstSessionPerDay,
  practiceDrift,
  DEFAULT_BASELINE_CONFIG,
} from './baseline';
export type {
  BaselinePoint,
  BaselineConfig,
  BaselineResult,
  ActiveBaseline,
} from './baseline';

export {
  computeTaskBaseline,
  taskReferencesBeforeEachDay,
  relativeScore,
  computeComposite,
  dataState,
  Z_CLAMP,
} from './scores';
export type {
  RelativeScore,
  CompositeResult,
  DataState,
} from './scores';

export {
  buildDailySeries,
  MAX_SERIES_DAYS,
  analyzeAssociations,
  analyzeAssociationsWithLifestyle,
  DEFAULT_ASSOCIATION_CONFIG,
} from './analytics';
export type {
  AssociationDay,
  AssociationAnalysis,
} from './analytics';

export {
  RECENT_MINIMUM,
  RECENT_WINDOW,
  SHOWN_RESULTS_VERSION,
  answerCounts,
  periodResults,
  dailyTrials,
  recentResults,
  resultCounts,
  roundShown,
  shownValue,
  trialDesign,
} from './shown-results';
export type { PeriodResults, RecentAnchor, RecentResults, ShownPoint } from './shown-results';

export {
  localDateToDayNumber,
  dayNumberToLocalDate,
  isValidLocalDate,
  addDays,
  daysBetween,
  parseUtc,
} from './dates';

export {
  timeOfDayContext,
  typicalHour,
  hourDistance,
} from './time-of-day';
export type { TimeOfDayContext } from './time-of-day';

export { earlyObservations, weekOverWeek, LIFESTYLE_PAIRS } from './observations';
export {
  COMPARISON_BANDS,
  COMPARISON_MIN_PER_GROUP,
  COMPARISON_WINDOW_DAYS,
  DAY_COMPARISON_VERSION,
  bandOf,
  compareDays,
} from './day-comparison';
export type {
  ComparisonBands,
  DayComparison,
  ExposureEntry,
} from './day-comparison';
export type { WeekComparison } from './observations';
