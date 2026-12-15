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
  return session.mode === 'daily' || session.mode === 'full';
}
