/**
 * Pure statistics primitives for the MINDINDEX scoring engine.
 * No React, no I/O, no clock, no Math.random(). Functions return null instead
 * of NaN/Infinity when a statistic is undefined for the given data.
 *
 * The research prototype `dependent` (docs/STATISTICAL_ENGINE_SPEC.md §3) is not exported here:
 * a barrel export would put it in the app bundle. Import its file directly.
 */
export { mulberry32, hashStringToSeed, shuffle, randInt } from './rng';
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
