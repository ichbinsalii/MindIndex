/**
 * Deterministic recorded run inputs for consistency and historical-equivalence tests (P0-4,
 * protocol revision 1 §2.2). Plain data only: no scorer is called here, so the same inputs can be
 * fed to historical scorer revisions extracted from git.
 */
import type { AssessmentId, SessionStatus, TimingReport, TrialFlag, TrialOutcome, TrialRecord } from '@/core/assessment-engine/types';

export interface RecordedRun {
  name: string;
  assessmentId: AssessmentId;
  trials: TrialRecord[];
  timeLimitMs: number | null;
  timing: TimingReport;
  interruptionCount: number;
  /** The run outcome that saveRun receives. */
  outcome: Extract<SessionStatus, 'completed' | 'interrupted' | 'abandoned'>;
}

const GOOD: TimingReport = { clock: 'performance.now', frameIntervalMedianMs: 16.7, frameIntervalP95Ms: 18.1, longFrameRatio: 0.01, quality: 'good' };

function trial(index: number, p: Partial<TrialRecord> & { outcome: TrialOutcome }): TrialRecord {
  const onsetMs = 1000 + index * 1500;
  const rtMs = p.rtMs === undefined ? 240 + ((index * 37) % 180) : p.rtMs;
  const responds = p.response !== undefined ? p.response !== null : p.outcome !== 'miss' && p.outcome !== 'correct_rejection';
  return {
    index,
    practice: p.practice ?? false,
    stimulus: p.stimulus ?? 'go',
    expectsResponse: p.expectsResponse ?? true,
    response: responds ? (p.response ?? 'tap') : null,
    onsetMs,
    responseMs: responds && rtMs !== null ? onsetMs + rtMs : null,
    rtMs: responds ? rtMs : null,
    outcome: p.outcome,
    flags: (p.flags ?? []) as TrialFlag[],
  };
}

function reaction(opts: { n?: number; unstableEvery?: number; falseStarts?: number; practice?: number } = {}): TrialRecord[] {
  const out: TrialRecord[] = [];
  const practice = opts.practice ?? 2;
  for (let i = 0; i < practice; i++) out.push(trial(i, { outcome: 'hit', practice: true }));
  const n = opts.n ?? 14;
  for (let k = 0; k < n; k++) {
    const i = practice + k;
    if (k < (opts.falseStarts ?? 0)) out.push(trial(i, { outcome: 'false_start', rtMs: -40 }));
    else out.push(trial(i, { outcome: 'hit', rtMs: 230 + ((k * 53) % 330), flags: opts.unstableEvery && k % opts.unstableEvery === 0 ? ['timing_unstable'] : [] }));
  }
  return out;
}

function sustained(go = 26, nogo = 7, misses = 2, fa = 1): TrialRecord[] {
  const out: TrialRecord[] = [];
  let i = 0;
  for (let k = 0; k < go; k++) out.push(trial(i++, { outcome: k < misses ? 'miss' : 'hit', stimulus: 'go', expectsResponse: true }));
  for (let k = 0; k < nogo; k++) out.push(trial(i++, { outcome: k < fa ? 'false_alarm' : 'correct_rejection', stimulus: 'nogo', expectsResponse: false }));
  return out;
}

function nback(targets = 7, nonTargets = 14, misses = 1, fa = 2): TrialRecord[] {
  const out: TrialRecord[] = [];
  let i = 0;
  for (let k = 0; k < nonTargets; k++) {
    out.push(trial(i++, { outcome: k < fa ? 'false_alarm' : 'correct_rejection', stimulus: 'K', expectsResponse: false, response: k < fa ? 'match' : null }));
    if (k < targets) out.push(trial(i++, { outcome: k < misses ? 'miss' : 'hit', stimulus: 'B', expectsResponse: true, response: k < misses ? null : 'match' }));
  }
  return out;
}

function symbols(correct = 22, incorrect = 3): TrialRecord[] {
  const out: TrialRecord[] = [];
  for (let k = 0; k < correct + incorrect; k++) {
    out.push(trial(k, { outcome: k < incorrect ? 'incorrect' : 'correct', stimulus: `sym:${k % 9}|digit:${(k * 4) % 9}`, expectsResponse: null, response: String(k % 9) }));
  }
  return out;
}

const run = (r: Omit<RecordedRun, 'timing' | 'interruptionCount' | 'outcome' | 'timeLimitMs'> & Partial<RecordedRun>): RecordedRun => ({
  timing: GOOD,
  interruptionCount: 0,
  outcome: 'completed',
  timeLimitMs: null,
  ...r,
});

/** Every task × completed (usable / limited), invalid, interrupted and abandoned, plus timing edge cases. */
export const RECORDED_RUNS: readonly RecordedRun[] = [
  run({ name: 'rt-usable', assessmentId: 'reaction_time', trials: reaction() }),
  run({ name: 'rt-limited-fair-timing', assessmentId: 'reaction_time', trials: reaction(), timing: { ...GOOD, quality: 'fair' } }),
  run({ name: 'rt-invalid-poor-timing', assessmentId: 'reaction_time', trials: reaction(), timing: { ...GOOD, quality: 'poor' } }),
  run({ name: 'rt-invalid-false-starts', assessmentId: 'reaction_time', trials: reaction({ falseStarts: 6 }) }),
  run({ name: 'rt-invalid-unstable-above-25', assessmentId: 'reaction_time', trials: reaction({ n: 10, unstableEvery: 2 }) }),
  run({ name: 'rt-usable-unstable-below-25', assessmentId: 'reaction_time', trials: reaction({ n: 14, unstableEvery: 7 }) }),
  run({ name: 'rt-limited-interruptions', assessmentId: 'reaction_time', trials: reaction(), interruptionCount: 1 }),
  run({ name: 'rt-interrupted', assessmentId: 'reaction_time', trials: reaction({ n: 5 }), outcome: 'interrupted' }),
  run({ name: 'rt-abandoned', assessmentId: 'reaction_time', trials: reaction({ n: 3 }), outcome: 'abandoned' }),
  run({ name: 'att-usable', assessmentId: 'sustained_attention', trials: sustained() }),
  run({ name: 'att-limited-poor-timing', assessmentId: 'sustained_attention', trials: sustained(), timing: { ...GOOD, quality: 'poor' } }),
  run({ name: 'att-invalid-omissions', assessmentId: 'sustained_attention', trials: sustained(26, 7, 15, 1) }),
  run({ name: 'att-invalid-too-few', assessmentId: 'sustained_attention', trials: sustained(12, 3, 1, 0) }),
  run({ name: 'att-abandoned', assessmentId: 'sustained_attention', trials: sustained(6, 2, 0, 0), outcome: 'abandoned' }),
  run({ name: 'wm-usable', assessmentId: 'working_memory_nback', trials: nback() }),
  run({ name: 'wm-invalid-too-few-targets', assessmentId: 'working_memory_nback', trials: nback(3, 14, 0, 1) }),
  run({ name: 'wm-interrupted', assessmentId: 'working_memory_nback', trials: nback(3, 5, 0, 0), outcome: 'interrupted' }),
  run({ name: 'sym-usable', assessmentId: 'symbol_match', trials: symbols(), timeLimitMs: 45_000 }),
  run({ name: 'sym-invalid-errors', assessmentId: 'symbol_match', trials: symbols(6, 9), timeLimitMs: 45_000 }),
  run({ name: 'sym-limited-interruptions', assessmentId: 'symbol_match', trials: symbols(), timeLimitMs: 90_000, interruptionCount: 2 }),
  run({ name: 'sym-abandoned', assessmentId: 'symbol_match', trials: symbols(4, 1), timeLimitMs: 60_000, outcome: 'abandoned' }),
];
