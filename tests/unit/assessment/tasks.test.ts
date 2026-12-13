import { TASKS, batteryFor } from '@/core/assessment-engine/registry';
import { reactionTime, REACTION_CONFIG } from '@/core/assessment-engine/tasks/reactionTime';
import { sequenceGoNoGo, sustainedAttention } from '@/core/assessment-engine/tasks/sustainedAttention';
import { symbolMapping, symbolMatch } from '@/core/assessment-engine/tasks/symbolMatch';
import { generateNBackSequence, workingMemory } from '@/core/assessment-engine/tasks/workingMemory';
import { mulberry32 } from '@/core/statistics/rng';
import type { AssessmentId, AssessmentMode } from '@/core/assessment-engine/types';

const MODES: AssessmentMode[] = ['daily', 'full', 'single'];

describe('task plans are deterministic and well-formed', () => {
  for (const id of Object.keys(TASKS) as AssessmentId[]) {
    const task = TASKS[id];
    it(`${id}: same seed → identical plan; different seed → different plan`, () => {
      const a = task.buildPlan(1234, 'daily');
      const b = task.buildPlan(1234, 'daily');
      const c = task.buildPlan(9999, 'daily');
      expect(a).toEqual(b);
      expect(JSON.stringify(a.trials)).not.toEqual(JSON.stringify(c.trials));
    });
    it(`${id}: practice trials come first and indices are sequential`, () => {
      for (const mode of MODES) {
        const plan = task.buildPlan(42, mode);
        plan.trials.forEach((t, i) => expect(t.index).toBe(i));
        const firstScored = plan.trials.findIndex((t) => !t.practice);
        expect(firstScored).toBeGreaterThan(0);
        expect(plan.trials.slice(firstScored).every((t) => !t.practice)).toBe(true);
        expect(plan.assessmentId).toBe(id);
        expect(plan.variant).toBe(task.variantFor(mode));
      }
    });
  }
});

describe('reaction time', () => {
  it('uses foreperiods within the configured range and the configured trial counts', () => {
    const plan = reactionTime.buildPlan(7, 'full');
    expect(plan.trials).toHaveLength(REACTION_CONFIG.practiceTrials + REACTION_CONFIG.scoredTrials.full);
    for (const t of plan.trials) {
      expect(t.foreperiodMs).toBeGreaterThanOrEqual(1000);
      expect(t.foreperiodMs).toBeLessThanOrEqual(4000);
    }
  });
  it('classifies hits, misses, anticipations and early taps', () => {
    const t = reactionTime.buildPlan(1, 'daily').trials[0]!;
    expect(reactionTime.classify(t, 'tap', 250).outcome).toBe('hit');
    expect(reactionTime.classify(t, null, null).outcome).toBe('miss');
    expect(reactionTime.classify(t, 'tap', 60)).toEqual({ outcome: 'false_start', flags: ['anticipation'] });
    expect(reactionTime.classify(t, 'tap', -300).outcome).toBe('false_start');
  });
});

describe('go/no-go sequencing', () => {
  it('places exactly the requested no-go count, never adjacent, never in lead slots', () => {
    for (let seed = 0; seed < 200; seed++) {
      const seq = sequenceGoNoGo(48, 12, 2, mulberry32(seed));
      expect(seq.filter((s) => s === 'nogo')).toHaveLength(12);
      expect(seq[0]).toBe('go');
      expect(seq[1]).toBe('go');
      for (let i = 1; i < seq.length; i++) expect(seq[i] === 'nogo' && seq[i - 1] === 'nogo').toBe(false);
    }
  });
  it('classifies commission and omission errors', () => {
    const plan = sustainedAttention.buildPlan(3, 'daily');
    const go = plan.trials.find((t) => t.stimulus === 'go')!;
    const nogo = plan.trials.find((t) => t.stimulus === 'nogo')!;
    expect(sustainedAttention.classify(go, 'tap', 320).outcome).toBe('hit');
    expect(sustainedAttention.classify(go, null, null).outcome).toBe('miss');
    expect(sustainedAttention.classify(nogo, 'tap', 300).outcome).toBe('false_alarm');
    expect(sustainedAttention.classify(nogo, null, null).outcome).toBe('correct_rejection');
    // fast hit is kept as a hit but flagged so its RT is excluded
    expect(sustainedAttention.classify(go, 'tap', 50)).toEqual({ outcome: 'hit', flags: ['anticipation'] });
  });
});

describe('n-back', () => {
  it('marks a trial as target iff it equals the letter n back, with exact target count', () => {
    for (let seed = 0; seed < 100; seed++) {
      const { letters, isTarget } = generateNBackSequence(26, 8, 2, mulberry32(seed));
      expect(isTarget.filter(Boolean)).toHaveLength(8);
      letters.forEach((l, i) => {
        const match = i >= 2 && letters[i - 2] === l;
        expect(isTarget[i]).toBe(match);
      });
    }
  });
  it('uses variant n2', () => {
    expect(workingMemory.buildPlan(1, 'daily').variant).toBe('n2');
  });
});

describe('symbol match', () => {
  it('mapping is a permutation of 1..9 and seed-dependent', () => {
    const m = symbolMapping(5);
    expect([...m].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(symbolMapping(5)).toEqual(m);
    expect(symbolMapping(6)).not.toEqual(m);
  });
  it('stimulus isMatch agrees with the mapping', () => {
    const seed = 77;
    const map = symbolMapping(seed);
    for (const t of symbolMatch.buildPlan(seed, 'daily').trials) {
      const { glyph, digit, isMatch } = t.stimulus;
      expect(digit).toBeGreaterThanOrEqual(1);
      expect(digit).toBeLessThanOrEqual(9);
      expect(map[glyph] === digit).toBe(isMatch);
    }
  });
  it('has a time limit per mode and classifies answers', () => {
    const plan = symbolMatch.buildPlan(1, 'daily');
    expect(plan.timeLimitMs).toBe(45_000);
    const t = plan.trials[0]!;
    const right = t.stimulus.isMatch ? 'match' : 'nomatch';
    const wrong = t.stimulus.isMatch ? 'nomatch' : 'match';
    expect(symbolMatch.classify(t, right, 800).outcome).toBe('correct');
    expect(symbolMatch.classify(t, wrong, 800).outcome).toBe('incorrect');
    expect(symbolMatch.classify(t, null, null).outcome).toBe('miss');
  });
});

describe('battery', () => {
  it('daily battery has all four tasks; single has one', () => {
    expect(batteryFor('daily')).toHaveLength(4);
    expect(batteryFor('single', 'symbol_match')).toEqual(['symbol_match']);
  });
});
