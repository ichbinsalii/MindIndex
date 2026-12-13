/**
 * Deterministic builders for scoring-engine tests. No randomness: every
 * builder derives values from the trial index so fixtures are reproducible.
 */
import type {
  TimingReport,
  TrialFlag,
  TrialOutcome,
  TrialRecord,
} from '@/core/assessment-engine/types';
import type { BaselinePoint } from '@/core/scoring-engine';

export const GOOD_TIMING: TimingReport = {
  clock: 'performance.now',
  frameIntervalMedianMs: 16.7,
  frameIntervalP95Ms: 18,
  longFrameRatio: 0.01,
  quality: 'good',
};

export function timing(quality: TimingReport['quality']): TimingReport {
  return { ...GOOD_TIMING, quality };
}

export interface TrialSpec {
  outcome: TrialOutcome;
  rtMs?: number | null;
  expectsResponse?: boolean | null;
  practice?: boolean;
  flags?: TrialFlag[];
  stimulus?: string;
  response?: string | null;
}

/** Builds TrialRecords with onsets every 2000 ms; index is the array position. */
export function buildTrials(specs: readonly TrialSpec[]): TrialRecord[] {
  return specs.map((s, index) => {
    const onsetMs = 1000 + index * 2000;
    const responded =
      s.outcome === 'hit' ||
      s.outcome === 'false_alarm' ||
      s.outcome === 'false_start' ||
      s.outcome === 'correct' ||
      s.outcome === 'incorrect';
    const rtMs = s.rtMs !== undefined ? s.rtMs : responded ? 300 : null;
    return {
      index,
      practice: s.practice ?? false,
      stimulus: s.stimulus ?? 'stim',
      expectsResponse: s.expectsResponse ?? null,
      response: s.response !== undefined ? s.response : responded ? 'tap' : null,
      onsetMs,
      responseMs: rtMs === null ? null : onsetMs + rtMs,
      rtMs,
      outcome: s.outcome,
      flags: s.flags ?? [],
    };
  });
}

export function repeat(spec: TrialSpec, n: number): TrialSpec[] {
  return Array.from({ length: n }, () => ({ ...spec }));
}

/** Reaction-time hits with RTs 250, 260, ... (deterministic). */
export function rtHits(n: number, start = 250, step = 10): TrialSpec[] {
  return Array.from({ length: n }, (_, i) => ({ outcome: 'hit' as const, rtMs: start + i * step }));
}

/** Go/no-go trials: go hits/misses and no-go FA/CR counts. */
export function goNoGo(c: { hits: number; misses: number; fa: number; cr: number; rt?: number }): TrialSpec[] {
  return [
    ...repeat({ outcome: 'hit', expectsResponse: true, rtMs: c.rt ?? 350 }, c.hits),
    ...repeat({ outcome: 'miss', expectsResponse: true }, c.misses),
    ...repeat({ outcome: 'false_alarm', expectsResponse: false, rtMs: 320 }, c.fa),
    ...repeat({ outcome: 'correct_rejection', expectsResponse: false }, c.cr),
  ];
}

/** ISO instant for a given date at a given hour (UTC). */
export function isoAt(date: string, hour = 9): string {
  return `${date}T${String(hour).padStart(2, '0')}:00:00.000Z`;
}

/** Consecutive dates starting at `start` (YYYY-MM-DD), computed in UTC. */
export function dateSeq(start: string, n: number): string[] {
  const base = Date.parse(`${start}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(base + i * 86_400_000).toISOString().slice(0, 10));
}

/** One usable baseline point per day starting 2026-01-01 with the given values. */
export function dailyPoints(
  values: readonly number[],
  opts: { start?: string; installId?: string; quality?: BaselinePoint['quality']; prefix?: string } = {},
): BaselinePoint[] {
  const dates = dateSeq(opts.start ?? '2026-01-01', values.length);
  return values.map((value, i) => ({
    sessionId: `${opts.prefix ?? 's'}${String(i).padStart(3, '0')}`,
    startedAtUtc: isoAt(dates[i] as string),
    localDate: dates[i] as string,
    value,
    installId: opts.installId ?? 'install-A',
    quality: opts.quality ?? 'usable',
  }));
}
