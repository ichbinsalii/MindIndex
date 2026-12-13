import { mulberry32, shuffle } from '../../statistics/rng';
import type { AssessmentMode, PlannedTrial, TaskDefinition } from '../types';
import { classifyGoNoGo } from './shared';

/**
 * Task C — letter n-back (default 2-back).
 * Letters chosen for visual and phonological distinctness. Exactly `targets` matches are
 * placed among eligible positions (index ≥ n), so every form has the same target density.
 * Variant "n2" is part of the baseline key: results at different n are never compared.
 */
export const NBACK_LETTERS = ['B', 'F', 'H', 'K', 'M', 'Q', 'R', 'T'] as const;

export const NBACK_CONFIG = {
  n: 2,
  practice: { length: 12, targets: 4 },
  scored: {
    daily: { length: 26, targets: 8 },
    full: { length: 50, targets: 15 },
    single: { length: 34, targets: 10 },
  } satisfies Record<AssessmentMode, { length: number; targets: number }>,
  /** Letter visible for this long; responses accepted until responseWindowMs. */
  stimulusVisibleMs: 500,
  responseWindowMs: 2000,
  interStimulusMs: 500,
};

export function generateNBackSequence(
  length: number,
  targets: number,
  n: number,
  rng: () => number,
): { letters: string[]; isTarget: boolean[] } {
  const eligible = Array.from({ length: Math.max(0, length - n) }, (_, i) => i + n);
  const targetSet = new Set(shuffle(eligible, rng).slice(0, Math.min(targets, eligible.length)));
  const letters: string[] = [];
  const isTarget: boolean[] = [];
  for (let i = 0; i < length; i++) {
    const back = i >= n ? letters[i - n] : undefined;
    if (targetSet.has(i) && back !== undefined) {
      letters.push(back);
      isTarget.push(true);
    } else {
      const pool = NBACK_LETTERS.filter((l) => l !== back);
      letters.push(pool[Math.floor(rng() * pool.length)]!);
      isTarget.push(false);
    }
  }
  return { letters, isTarget };
}

export const workingMemory: TaskDefinition<string> = {
  id: 'working_memory_nback',
  version: '1.0.0',
  domain: 'working_memory',
  primaryMetric: 'nback_dprime',
  higherIsBetter: true,
  variantFor: () => `n${NBACK_CONFIG.n}`,
  buildPlan(seed, mode) {
    const rng = mulberry32(seed);
    const { n } = NBACK_CONFIG;
    const p = generateNBackSequence(NBACK_CONFIG.practice.length, NBACK_CONFIG.practice.targets, n, rng);
    const cfg = NBACK_CONFIG.scored[mode];
    const s = generateNBackSequence(cfg.length, cfg.targets, n, rng);
    const letters = [...p.letters, ...s.letters];
    const targets = [...p.isTarget, ...s.isTarget];
    const trials: PlannedTrial<string>[] = letters.map((letter, i) => ({
      index: i,
      practice: i < p.letters.length,
      stimulus: letter,
      foreperiodMs: NBACK_CONFIG.interStimulusMs,
      responseWindowMs: NBACK_CONFIG.responseWindowMs,
      expectsResponse: targets[i] ?? false,
    }));
    return { assessmentId: 'working_memory_nback', version: this.version, variant: `n${n}`, seed, trials, timeLimitMs: null };
  },
  serializeStimulus: (s) => s,
  classify: (trial, response, rt) => classifyGoNoGo(trial, response, rt, false),
};
