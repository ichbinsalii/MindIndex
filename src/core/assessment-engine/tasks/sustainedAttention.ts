import { mulberry32, randInt } from '../../statistics/rng';
import type { AssessmentMode, PlannedTrial, TaskDefinition } from '../types';
import { classifyGoNoGo } from './shared';

/**
 * Task B — Go/No-Go-inspired sustained attention task.
 * Go = filled circle (respond), No-Go = outlined diamond (withhold). Shape AND fill differ,
 * so the task never depends on colour discrimination.
 * ~20% no-go; no-go never in the first two scored trials and never twice in a row, which
 * keeps a prepotent "go" tendency (the point of the task).
 */
export type AttentionStimulus = 'go' | 'nogo';

export const ATTENTION_CONFIG = {
  practice: { go: 6, nogo: 2 },
  scored: {
    daily: { go: 48, nogo: 12 },
    full: { go: 96, nogo: 24 },
    single: { go: 64, nogo: 16 },
  } satisfies Record<AssessmentMode, { go: number; nogo: number }>,
  itiMinMs: 500,
  itiMaxMs: 900,
  responseWindowMs: 800,
};

/** Deterministically place `nogo` no-go trials among `go+nogo`, avoiding adjacency and the first `lead` slots. */
export function sequenceGoNoGo(go: number, nogo: number, lead: number, rng: () => number): AttentionStimulus[] {
  const n = go + nogo;
  const seq: AttentionStimulus[] = Array.from({ length: n }, () => 'go');
  // Candidate slots; pick greedily in random order, skipping neighbours of already-chosen slots.
  const slots = Array.from({ length: n - lead }, (_, i) => i + lead);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j]!, slots[i]!];
  }
  let placed = 0;
  for (const s of slots) {
    if (placed >= nogo) break;
    if (seq[s - 1] === 'nogo' || seq[s + 1] === 'nogo') continue;
    seq[s] = 'nogo';
    placed++;
  }
  // With ≤25% no-go and n ≥ 8 a valid arrangement always exists; fill any shortfall linearly.
  for (let s = lead; placed < nogo && s < n; s++) {
    if (seq[s] === 'go' && seq[s - 1] !== 'nogo' && seq[s + 1] !== 'nogo') {
      seq[s] = 'nogo';
      placed++;
    }
  }
  return seq;
}

export const sustainedAttention: TaskDefinition<AttentionStimulus> = {
  id: 'sustained_attention',
  version: '1.0.0',
  domain: 'attention',
  primaryMetric: 'dprime',
  higherIsBetter: true,
  variantFor: () => 'standard',
  buildPlan(seed, mode) {
    const rng = mulberry32(seed);
    const practice = sequenceGoNoGo(ATTENTION_CONFIG.practice.go, ATTENTION_CONFIG.practice.nogo, 2, rng);
    const scoredCfg = ATTENTION_CONFIG.scored[mode];
    const scored = sequenceGoNoGo(scoredCfg.go, scoredCfg.nogo, 2, rng);
    const trials: PlannedTrial<AttentionStimulus>[] = [...practice, ...scored].map((stimulus, i) => ({
      index: i,
      practice: i < practice.length,
      stimulus,
      foreperiodMs: randInt(rng, ATTENTION_CONFIG.itiMinMs, ATTENTION_CONFIG.itiMaxMs),
      responseWindowMs: ATTENTION_CONFIG.responseWindowMs,
      expectsResponse: stimulus === 'go',
    }));
    return { assessmentId: 'sustained_attention', version: this.version, variant: 'standard', seed, trials, timeLimitMs: null };
  },
  serializeStimulus: (s) => s,
  classify: (trial, response, rt) => classifyGoNoGo(trial, response, rt, false),
};
