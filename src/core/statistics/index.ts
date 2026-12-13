/**
 * Pure statistics primitives for the MINDINDEX scoring engine.
 * No React, no I/O, no clock, no Math.random(). Functions return null instead
 * of NaN/Infinity when a statistic is undefined for the given data.
 */
export { mulberry32, hashStringToSeed, shuffle, randInt, pick } from './rng';
export type { Rng } from './rng';
export {
  MAD_SCALE_FACTOR,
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
export { benjaminiHochberg, dPrime, mannWhitney } from './inference';
export type { MannWhitneyResult } from './inference';
