/** Synthetic runs of a counting task with chosen mistakes, scored by the current scorer. Test-only. */
import type { AssessmentId, AssessmentMode, TimingReport, TrialRecord } from '@/core/assessment-engine/types';
import { computeSessionMetrics, resultCounts, trialDesign } from '@/core/scoring-engine';
import { dPrime } from '@/core/statistics';
import { generateDemo } from '@/features/demo/generateDemo';
import type { StoredSession } from '@/services/database/repositories';

export const GOOD_TIMING: TimingReport = { clock: 'performance.now', frameIntervalMedianMs: 16.7, frameIntervalP95Ms: 18, longFrameRatio: 0, quality: 'good' };

type CountTask = Extract<AssessmentId, 'sustained_attention' | 'working_memory_nback'>;

/** `design` overrides the planned numbers of targets and other trials. */
export function countTrials(id: CountTask, mode: AssessmentMode, missed: number, tapped: number, design = trialDesign(id, mode)!): TrialRecord[] {
  const { targets, others } = design;
  return Array.from({ length: targets + others }, (_, i): TrialRecord => {
    const target = i < targets;
    const wrong = target ? i < missed : i - targets < tapped;
    const taps = target !== wrong;
    return {
      index: i, practice: false, stimulus: 'x', expectsResponse: target, response: taps ? 'tap' : null,
      onsetMs: i * 1000, responseMs: taps ? i * 1000 + 400 : null, rtMs: taps ? 400 : null,
      outcome: target ? (wrong ? 'miss' : 'hit') : wrong ? 'false_alarm' : 'correct_rejection', flags: [],
    };
  });
}

export const countMetrics = (id: CountTask, trials: readonly TrialRecord[]) =>
  computeSessionMetrics({ assessmentId: id, trials, timeLimitMs: null, interruptionCount: 0, status: 'completed', timing: GOOD_TIMING });

const template = generateDemo('2026-12-14').sessions;

/** One finished personal run on a day. `install` names the app installation it was recorded with. */
export function countRun(id: CountTask, date: string, missed: number, tapped: number, over: Partial<StoredSession> & { install?: string } = {}): StoredSession {
  const { install = 'A', ...rest } = over;
  const mode = rest.mode ?? 'daily';
  const base = template.find((s) => s.assessmentId === id && s.quality === 'usable')!;
  const { metrics, quality } = countMetrics(id, countTrials(id, mode, missed, tapped));
  return {
    ...base, id: `${id}-${date}`, batteryId: `b-${date}`, mode, localDate: date, startedAtUtc: `${date}T08:00:00.000Z`,
    status: 'completed', quality, invalidReasons: [], metrics, isDemo: false,
    provenance: 'local', consistency: 'consistent', consistencyReason: null, device: { ...base.device, installId: install }, ...rest,
  };
}

/** A finished personal reaction run of 300 ms taps and missed signals, labelled as saveRun labels it. */
export function reactionRun(date: string, hits: number, missed: number, timing: TimingReport['quality'] = 'good', over: Partial<StoredSession> = {}): StoredSession & { trials: TrialRecord[] } {
  const trials = Array.from({ length: hits + missed }, (_, i): TrialRecord => {
    const hit = i < hits;
    return {
      index: i, practice: false, stimulus: 'signal', expectsResponse: true, response: hit ? 'tap' : null,
      onsetMs: i * 3000, responseMs: hit ? i * 3000 + 300 : null, rtMs: hit ? 300 : null, outcome: hit ? 'hit' : 'miss', flags: [],
    };
  });
  const report = { ...GOOD_TIMING, quality: timing };
  const { metrics, quality, validity } = computeSessionMetrics({ assessmentId: 'reaction_time', trials, timeLimitMs: null, interruptionCount: 0, status: 'completed', timing: report });
  const base = template.find((s) => s.assessmentId === 'reaction_time')!;
  return {
    ...base, id: `reaction-${date}`, batteryId: `b-${date}`, mode: 'daily', localDate: date, startedAtUtc: `${date}T08:00:00.000Z`,
    status: validity.valid ? 'completed' : 'invalid', quality, invalidReasons: validity.reasons, metrics, timing: report, trials,
    isDemo: false, provenance: 'local', consistency: 'consistent', consistencyReason: null, ...over,
  };
}

/**
 * A sample session as a personal one. The sample keeps a simulated d′ next to the closest whole
 * counts; a recorded run has the d′ of its counts, and the screens check that they agree.
 */
export function asPersonal(s: StoredSession, over: Partial<StoredSession> = {}): StoredSession {
  const counts = resultCounts({ ...s, isDemo: true });
  const key = s.assessmentId === 'sustained_attention' ? 'dprime' : 'nback_dprime';
  const metrics = counts
    ? { ...s.metrics, [key]: dPrime(counts.targets - counts.missed, counts.missed, counts.tapped, counts.others - counts.tapped)! }
    : s.metrics;
  return { ...s, metrics, isDemo: false, provenance: 'local', consistency: 'consistent', consistencyReason: null, ...over };
}
