import type { AssessmentMode } from '@/core/assessment-engine/types';

/**
 * Mode eligibility for longitudinal performance analysis (SCORING_SPEC §5, since score-1.5.0).
 *
 * Single-task runs are practice. Their raw metrics remain available
 * for inspection, but they never contribute to comparisons.
 *
 * Apply before first-session-per-day selection.
 * Completion, quality, variant and demo isolation are separate rules.
 */
export function isEligibleForTrend(session: { readonly mode: AssessmentMode }): boolean {
  return runLengthOf(session) !== null;
}

/**
 * Length of a run that counts. Daily and Full runs have different numbers of trials, and d′ and its
 * spread depend on that number, so each length has its own baseline (SCORING_SPEC §5, since
 * score-1.7.0).
 */
export type RunLength = 'daily' | 'full';
export const RUN_LENGTHS: readonly RunLength[] = ['daily', 'full'];

/** Null for single-task practice, which has no baseline. */
export function runLengthOf(session: { readonly mode: AssessmentMode }): RunLength | null {
  return session.mode === 'daily' || session.mode === 'full' ? session.mode : null;
}
