import { mulberry32, randInt } from '../../statistics/rng';
import type { AssessmentMode, PlannedTrial, TaskDefinition } from '../types';
import { classifyGoNoGo } from './shared';

/**
 * Task A — simple visual reaction time.
 * Randomised foreperiod 1–4 s (uniform) so the onset cannot be predicted from rhythm.
 * Response window 1.5 s; no response = lapse/miss.
 */
export type ReactionStimulus = 'signal';

export const REACTION_CONFIG = {
  practiceTrials: 3,
  scoredTrials: { daily: 15, full: 30, single: 20 } satisfies Record<AssessmentMode, number>,
  foreperiodMinMs: 1000,
  foreperiodMaxMs: 4000,
  responseWindowMs: 1500,
};

export const reactionTime: TaskDefinition<ReactionStimulus> = {
  id: 'reaction_time',
  // 1.1.0 (D-080): the onset is checked against its frame and Android dates the touch. The trials are unchanged.
  version: '1.1.0',
  domain: 'reaction',
  primaryMetric: 'rt_median_ms',
  higherIsBetter: false,
  variantFor: () => 'standard',
  buildPlan(seed, mode) {
    const rng = mulberry32(seed);
    const total = REACTION_CONFIG.practiceTrials + REACTION_CONFIG.scoredTrials[mode];
    const trials: PlannedTrial<ReactionStimulus>[] = [];
    for (let i = 0; i < total; i++) {
      trials.push({
        index: i,
        practice: i < REACTION_CONFIG.practiceTrials,
        stimulus: 'signal',
        foreperiodMs: randInt(rng, REACTION_CONFIG.foreperiodMinMs, REACTION_CONFIG.foreperiodMaxMs),
        responseWindowMs: REACTION_CONFIG.responseWindowMs,
        expectsResponse: true,
      });
    }
    return { assessmentId: 'reaction_time', version: this.version, variant: 'standard', seed, trials, timeLimitMs: null };
  },
  serializeStimulus: (s) => s,
  classify: (trial, response, rt) => classifyGoNoGo(trial, response, rt, true),
};
