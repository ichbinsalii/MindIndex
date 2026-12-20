/**
 * Declared affected sets for D5 and D6 of the P0-4 evaluation (docs/PHASE5_P0-4_PROVENANCE.md
 * §3.1, §3.4 C4). Fixed and committed before the evaluation harness was run for the first time.
 * Day k counts from the first fixture day (tests/helpers/personalFixture.ts); every listed day has
 * a battery. Days 3, 5 and 6 lie inside the initial reference period of their task.
 */
import type { AssessmentId, MetricKey } from '@/core/assessment-engine/types';

/** D5: sessions given a version that is not in the equivalence table. */
export const D5_DECLARED: readonly { day: number; task: AssessmentId; field: 'scoringVersion' | 'assessmentVersion'; value: string }[] = [
  { day: 3, task: 'reaction_time', field: 'scoringVersion', value: 'score-9.0.0' },
  { day: 10, task: 'sustained_attention', field: 'scoringVersion', value: 'score-9.0.0' },
  { day: 25, task: 'symbol_match', field: 'scoringVersion', value: 'score-9.0.0' },
  { day: 5, task: 'working_memory_nback', field: 'assessmentVersion', value: '2.0.0' },
  { day: 18, task: 'reaction_time', field: 'assessmentVersion', value: '2.0.0' },
  { day: 33, task: 'sustained_attention', field: 'assessmentVersion', value: '2.0.0' },
];

/** D6: sessions whose stored primary metric is altered by a fixed amount (day 20 is an invalid run). */
export const D6_DECLARED: readonly { day: number; task: AssessmentId; metric: MetricKey; delta: number }[] = [
  { day: 6, task: 'reaction_time', metric: 'rt_median_ms', delta: 25 },
  { day: 13, task: 'working_memory_nback', metric: 'nback_dprime', delta: 0.25 },
  { day: 24, task: 'symbol_match', metric: 'correct_per_min', delta: 2 },
  { day: 34, task: 'sustained_attention', metric: 'dprime', delta: 0.25 },
  { day: 20, task: 'symbol_match', metric: 'correct_per_min', delta: 2 },
];
