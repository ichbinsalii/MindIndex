/**
 * MINDINDEX deterministic scoring engine. The ONLY source of performance
 * numbers in the app (LLMs never produce or modify scores). Every output is a
 * pure function of its input and SCORING_VERSION. See docs/SCORING_SPEC.md.
 */
export { SCORING_VERSION, TASK_SCORING } from './task-scoring';
export { isEligibleForTrend, isQualifiedForCalibration } from './eligibility';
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
  structuralProblem,
  MATCHING_ASSESSMENT_VERSIONS,
  MATCHING_SCORING_VERSIONS,
  METRIC_RELATIVE_TOLERANCE,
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
  relativeScore,
  computeComposite,
  dataState,
  Z_CLAMP,
  BAND_THRESHOLD,
  COMPOSITE_MIN,
  COMPOSITE_MAX,
} from './scores';
export type {
  RelativeScore,
  RelativeBand,
  CompositeResult,
  DataState,
} from './scores';

export {
  buildDailySeries,
  MAX_SERIES_DAYS,
  analyzeAssociations,
  analyzeAssociationsWithLifestyle,
  compareExperimentPeriods,
  DEFAULT_ASSOCIATION_CONFIG,
  DEFAULT_EXPERIMENT_CONFIG,
} from './analytics';
export type {
  AssociationDay,
  AssociationAnalysis,
  ExperimentComparison,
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
export type { PeriodResults, RecentAnchor, RecentResults, ResultCounts, ShownPoint, ShownSession } from './shown-results';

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
  Band,
  ComparisonBands,
  ComparisonInput,
  DayComparison,
  ExposureEntry,
  GroupSummary,
} from './day-comparison';
export type { EarlyObservation, WeekComparison } from './observations';

// Prototype, not used by any screen (docs/STATISTICAL_ENGINE_SPEC.md §2).
export {
  analyzeTemporalAssociations,
  buildLaggedPairs,
  calendarLag1Autocorrelation,
  isValidWindow,
  SHORT_VIDEO_WINDOWS,
  TEMPORAL_ANALYSIS_VERSION,
  TEMPORAL_FAMILY,
} from './temporal-associations';
export type {
  ExposureWindow,
  LaggedPairs,
  TemporalAnalysis,
  TemporalRow,
  TemporalTest,
  TemporalTested,
  TemporalUntested,
} from './temporal-associations';

// Prototype, not used by any screen (docs/STATISTICAL_ENGINE_SPEC.md §3).
export {
  DEVELOPMENT_CANDIDATES,
  detrendedSpearman,
  inferAssociation,
  INFERENCE_PARAMETERS,
  INFERENCE_VERSION,
} from './temporal-inference';
export type {
  InferenceInput,
  InferenceOptions,
  InferenceParameters,
  InferenceResult,
  Insufficient,
  InsufficientReason,
} from './temporal-inference';
