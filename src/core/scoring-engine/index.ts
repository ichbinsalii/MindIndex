/**
 * MINDINDEX deterministic scoring engine. The ONLY source of performance
 * numbers in the app (LLMs never produce or modify scores). Every output is a
 * pure function of its input and SCORING_VERSION. See docs/SCORING_SPEC.md.
 */
export { SCORING_VERSION, TASK_SCORING } from './task-scoring';
export { isEligibleForTrend } from './eligibility';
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

// Phase 2.1 prototype, not used by any screen (docs/STATISTICAL_ENGINE_SPEC.md §3.6).
export {
  calendarAr1Test,
  DEVELOPMENT_CANDIDATES_V2,
  fixedBBootstrapTest,
  fixedBIidBootstrap,
  INFERENCE_V2_PARAMETERS,
  INFERENCE_V2_VERSION,
  V2_SELECTED,
} from './temporal-inference-v2';
export type { Ar1Result, V2Insufficient, V2Parameters, V2Reason, V2Result } from './temporal-inference-v2';

// Phase 3 prototype, not used by any screen (docs/STATISTICAL_ENGINE_PHASE3.md).
export {
  analyzeMultivariable,
  buildAlignedSample,
  EXPOSURE,
  fitMultivariableModel,
  isWeekendDay,
  MIN_OBSERVATION_CANDIDATES,
  MULTIVARIABLE_MODELS,
  MULTIVARIABLE_PARAMETERS,
  MULTIVARIABLE_VERSION,
} from './multivariable-association';
export type {
  AlignedRow,
  AlignedSample,
  AssumptionCode,
  CovariateId,
  CovariateSpec,
  Diagnostics as MultivariableDiagnostics,
  Estimate as MultivariableEstimate,
  FitterCache,
  InsufficientReason as MultivariableInsufficientReason,
  LimitationCode,
  ModelId,
  ModelSpec,
  MultivariableAnalysis,
  MultivariableParameters,
  MultivariableResult,
  SampleSummary,
} from './multivariable-association';

// Phase 3.1 prototype (protocol v2), not used by any screen (docs/STATISTICAL_ENGINE_PHASE3_1.md).
export {
  analyzeMultivariableV2,
  asV1Sample,
  buildSampleV2,
  buildV2Samples,
  commonCovariates,
  consolidateDays,
  exposureValidity,
  fitModelW,
  MULTIVARIABLE_V2_PARAMETERS,
  MULTIVARIABLE_V2_PROTOCOL,
  MULTIVARIABLE_V2_VERSION,
} from './multivariable-association-v2';
export type {
  ConsolidatedDay,
  DateConflict,
  DiagnosticsV2,
  EstimateV2,
  InvalidExposure,
  MultivariableV2Analysis,
  MultivariableV2Parameters,
  MultivariableV2Result,
  SampleDefinition,
  SampleSummaryV2,
  SampleV2,
  V2Assumption,
  V2Limitation,
  V2Reason as MultivariableV2Reason,
  V2Samples,
  W2Outcome,
  WildFitterCache,
} from './multivariable-association-v2';
