import {
  ACTIVE_ANALYSIS_KEYS,
  LIFESTYLE_VARIABLES,
  RATING_KEYS,
  type ActiveLifestyleVariable,
  type LifestyleLog,
} from '@/types/lifestyle';

/** Current observations only. A median may be fractional, an input rating may not. */
export function isCurrentRating(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 10;
}

export function isActiveVariable(key: string): key is ActiveLifestyleVariable {
  return ACTIVE_ANALYSIS_KEYS.some((candidate) => candidate === key);
}

/** Never read legacyRatings as a fallback, including on mixed-scale dates. */
export function eligibleValue(
  key: ActiveLifestyleVariable,
  value: number | null | undefined,
): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (RATING_KEYS.some((rating) => rating === key)) {
    return isCurrentRating(value) ? value : null;
  }
  return value;
}

export function hasAnalysisValue(log: LifestyleLog): boolean {
  return ACTIVE_ANALYSIS_KEYS.some((key) => eligibleValue(key, log[key]) !== null);
}

/** Historical activity includes archived fields. Analytical counts use eligibleValue. */
export function hasRecordedValue(log: LifestyleLog): boolean {
  return LIFESTYLE_VARIABLES.some((key) => Number.isFinite(log[key])) ||
    RATING_KEYS.some((key) => Number.isFinite(log.legacyRatings[key]));
}
