import { mulberry32, randInt, shuffle } from '../../statistics/rng';
import type { AssessmentMode, PlannedTrial, TaskDefinition, TrialFlag, TrialOutcome } from '../types';
import { ANTICIPATION_THRESHOLD_MS } from '../types';

/**
 * Task D — symbol–number pair matching (processing speed).
 * A key maps 9 original abstract glyphs (src/features/assessments/glyphs.tsx) to digits 1–9.
 * The mapping is re-randomised per session from the seed to limit memorisation.
 * Each trial shows a glyph+digit pair; the user answers "matches the key" / "doesn't".
 * Two large buttons instead of a 9-digit keypad reduce motor/visual-search confounds on phones.
 */
export interface SymbolStimulus {
  glyph: number;
  digit: number;
  isMatch: boolean;
}

export const SYMBOL_CONFIG = {
  glyphCount: 9,
  practiceTrials: 6,
  /** Pool size; the scored phase ends at the time limit, not when the pool is used. */
  poolSize: 160,
  timeLimitMs: { daily: 45_000, full: 90_000, single: 60_000 } satisfies Record<AssessmentMode, number>,
  practiceResponseWindowMs: 10_000,
  responseWindowMs: 6_000,
  interTrialMs: 150,
};

/** glyph index → digit (1–9) for this session. */
export function symbolMapping(seed: number): number[] {
  return shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], mulberry32(seed ^ 0x5bd1e995));
}

export const symbolMatch: TaskDefinition<SymbolStimulus> = {
  id: 'symbol_match',
  version: '1.0.0',
  domain: 'processing_speed',
  primaryMetric: 'correct_per_min',
  higherIsBetter: true,
  variantFor: () => 'standard',
  buildPlan(seed, mode) {
    const rng = mulberry32(seed);
    const map = symbolMapping(seed);
    const trials: PlannedTrial<SymbolStimulus>[] = [];
    const total = SYMBOL_CONFIG.practiceTrials + SYMBOL_CONFIG.poolSize;
    let prevGlyph = -1;
    for (let i = 0; i < total; i++) {
      let glyph = randInt(rng, 0, SYMBOL_CONFIG.glyphCount - 1);
      if (glyph === prevGlyph) glyph = (glyph + 1 + randInt(rng, 0, 7)) % SYMBOL_CONFIG.glyphCount;
      prevGlyph = glyph;
      const isMatch = rng() < 0.5;
      const correctDigit = map[glyph]!;
      const digit = isMatch ? correctDigit : ((correctDigit - 1 + randInt(rng, 1, 8)) % 9) + 1;
      const practice = i < SYMBOL_CONFIG.practiceTrials;
      trials.push({
        index: i,
        practice,
        stimulus: { glyph, digit, isMatch },
        foreperiodMs: SYMBOL_CONFIG.interTrialMs,
        responseWindowMs: practice ? SYMBOL_CONFIG.practiceResponseWindowMs : SYMBOL_CONFIG.responseWindowMs,
        expectsResponse: null,
      });
    }
    return {
      assessmentId: 'symbol_match',
      version: this.version,
      variant: 'standard',
      seed,
      trials,
      timeLimitMs: SYMBOL_CONFIG.timeLimitMs[mode],
    };
  },
  serializeStimulus: (s) => `glyph:${s.glyph}|digit:${s.digit}|match:${s.isMatch ? 1 : 0}`,
  classify(trial, response, rt) {
    const flags: TrialFlag[] = [];
    if (response === null || rt === null) return { outcome: 'miss' as TrialOutcome, flags };
    if (rt < ANTICIPATION_THRESHOLD_MS) flags.push('anticipation');
    const said = response === 'match';
    return { outcome: said === trial.stimulus.isMatch ? 'correct' : 'incorrect', flags };
  },
};
