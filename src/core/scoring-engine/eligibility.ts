import type { AssessmentMode } from '@/core/assessment-engine/types';

import type { ConsistencyState } from './consistency';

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

/**
 * Consistency eligibility for calibration, baselines and baseline-relative scores (P0-4,
 * docs/PHASE5_P0-4_PROVENANCE.md §1.1, since score-1.7.0). An additional condition: it never
 * overrides mode, completion, quality, variant or demo isolation. Only `consistent` personal
 * records qualify, whatever their provenance; `not_verifiable`, `inconsistent` and unlabelled
 * personal records do not. Demo records are outside the policy and keep their own isolation.
 */
export function isQualifiedForCalibration(session: {
  readonly isDemo: boolean;
  readonly consistency?: ConsistencyState | null;
}): boolean {
  return session.isDemo || session.consistency === 'consistent';
}
