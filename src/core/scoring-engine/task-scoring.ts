import type { AssessmentId, DomainId, MetricKey } from '@/core/assessment-engine/types';

/**
 * Version of every output of this module. Bump on ANY change that can alter a
 * stored or displayed number (formula, threshold, exclusion rule, rounding).
 * See docs/SCORING_SPEC.md § Versioning.
 */
export const SCORING_VERSION = 'score-1.6.0';

export type SessionQuality = 'usable' | 'limited' | 'invalid';

export interface TaskScoring {
  domain: DomainId;
  primaryMetric: MetricKey;
  higherIsBetter: boolean;
  /**
   * Engineering floor for the baseline scale (same unit as the primary metric).
   * With few, very consistent sessions the MAD can be ~0, which would turn a
   * trivial change into an enormous z. This floor is a pragmatic guard, NOT a
   * scientific constant; values are initial assumptions requiring validation.
   */
  minScale(median: number): number;
}

export const TASK_SCORING: Record<AssessmentId, TaskScoring> = {
  reaction_time: {
    domain: 'reaction',
    primaryMetric: 'rt_median_ms',
    higherIsBetter: false,
    // ≥10 ms or 3% of the median: below this, RT differences are within
    // typical touchscreen/display latency jitter.
    minScale: (median) => Math.max(10, 0.03 * Math.abs(median)),
  },
  sustained_attention: {
    domain: 'attention',
    primaryMetric: 'dprime',
    higherIsBetter: true,
    minScale: () => 0.15,
  },
  working_memory_nback: {
    domain: 'working_memory',
    primaryMetric: 'nback_dprime',
    higherIsBetter: true,
    minScale: () => 0.15,
  },
  symbol_match: {
    domain: 'processing_speed',
    primaryMetric: 'correct_per_min',
    higherIsBetter: true,
    minScale: (median) => Math.max(1, 0.03 * Math.abs(median)),
  },
};
