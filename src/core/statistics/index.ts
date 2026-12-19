/**
 * Pure statistics primitives for the MINDINDEX scoring engine.
 * No React, no I/O, no clock, no Math.random(). Functions return null instead
 * of NaN/Infinity when a statistic is undefined for the given data.
 */
export { mulberry32, hashStringToSeed, shuffle, randInt, pick } from './rng';
export {
  isFiniteNumber,
  finiteValues,
  sum,
  mean,
  sampleSd,
  median,
  quantile,
  mad,
  scaledMad,
  coefficientOfVariation,
  iqr,
  roundTo,
  clamp,
} from './descriptive';
export {
  ranks,
  finitePairs,
  pearson,
  spearman,
  linearResiduals,
  theilSenSlope,
} from './correlation';
export {
  normCdf,
  invNormCdf,
  lnGamma,
  regularizedIncompleteBeta,
  studentTCdf,
  studentTTwoSidedP,
  correlationPValue,
} from './distributions';
export { benjaminiHochberg, benjaminiYekutieli, dPrime, mannWhitney } from './inference';
export type { MannWhitneyResult } from './inference';
// Prototype inference for dependent daily series (docs/STATISTICAL_ENGINE_SPEC.md §3).
export {
  bartlettWeight,
  calendarAutocorrelation,
  calendarBlockBootstrap,
  calendarHacSlope,
  calendarShiftTest,
  effectiveSampleSize,
  fixedBTwoSidedP,
  normalTwoSidedP,
  percentileInterval,
  standardizedRanks,
} from './dependent';
export type { BlockBootstrapResult, HacSlope, ShiftTestResult } from './dependent';
// Phase 2.1 prototype: regression with calendar AR(1) errors (docs/STATISTICAL_ENGINE_SPEC.md §3.6).
export { createCalendarAr1Fitter, fitCalendarAr1Regression, normalGenerator, simulateCalendarAr1 } from './calendar-ar1';
export type { Ar1Fit, Ar1Options } from './calendar-ar1';
// Phase 3 prototype: design diagnostics and fixed-φ GLS (docs/STATISTICAL_ENGINE_PHASE3.md).
export {
  choleskyFactor,
  choleskySolveFactor,
  correlationMatrix,
  designDiagnostics,
  invertSpd,
  symmetricEigenvalues,
} from './regression-diagnostics';
export type { DesignDiagnostics } from './regression-diagnostics';
export { glsAtPhi, leaveOneDayOut } from './calendar-gls';
export type { GlsFit, LeaveOneOut } from './calendar-gls';
// Phase 3.1 prototype: calendar wild bootstrap with HC3 (docs/STATISTICAL_ENGINE_PHASE3_1.md §2).
export {
  HC3_MAX_LEVERAGE,
  calendarWildTest,
  createCalendarWildFitter,
  hc3Covariance,
  partialLeverage,
  rademacher,
  unwhiten,
  whiten,
  whiteningCoefficients,
  wildBootstrapSample,
} from './calendar-wild';
export type { CalendarWildFitter, WildFit, WildFitterOptions, WildTestResult } from './calendar-wild';
