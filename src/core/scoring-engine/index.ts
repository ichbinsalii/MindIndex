/**
 * MINDINDEX deterministic scoring engine. The ONLY source of performance
 * numbers in the app (LLMs never produce or modify scores). Every output is a
 * pure function of its input and SCORING_VERSION. See docs/SCORING_SPEC.md.
 */
export { SCORING_VERSION, TASK_SCORING } from './task-scoring';
export type { SessionQuality, TaskScoring } from './task-scoring';
export { isEligibleForTrend } from './eligibility';

export {
  computeSessionMetrics,
  isScoredTrial,
  hasValidRt,
  MIN_PLAUSIBLE_RT_MS,
  LAPSE_THRESHOLD_MS,
  VALIDITY_RULES,
} from './session-metrics';
export type { SessionMetricsInput, SessionMetricsResult } from './session-metrics';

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
  BaselineReference,
  BaselineResult,
  CalibratingBaseline,
  ActiveBaseline,
  LearningTrend,
  MinScaleFn,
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
  DEFAULT_COMPOSITE_CONFIG,
} from './scores';
export type {
  RelativeScore,
  RelativeBand,
  CompositeConfig,
  CompositeResult,
  DataState,
  DataStateInput,
} from './scores';

export {
  buildDailySeries,
  analyzeAssociations,
  analyzeAssociationsWithLifestyle,
  compareExperimentPeriods,
  DEFAULT_ASSOCIATION_CONFIG,
  DEFAULT_EXPERIMENT_CONFIG,
  MAX_SERIES_DAYS,
} from './analytics';
export type {
  DailySeriesEntry,
  DailySeriesPoint,
  AssociationDay,
  AssociationConfig,
  AssociationStrength,
  TestedAssociation,
  UntestedAssociation,
  AssociationAnalysis,
  ExtendedAssociationAnalysis,
  ExperimentConfig,
  ExperimentComparison,
} from './analytics';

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
  DEFAULT_TIME_OF_DAY_CONFIG,
} from './time-of-day';
export type { TimeOfDayConfig, TimeOfDayContext } from './time-of-day';

export { earlyObservations, weekOverWeek, LIFESTYLE_PAIRS } from './observations';
export type { EarlyObservation, ObservationConfig, LifestylePair, WeekComparison } from './observations';
