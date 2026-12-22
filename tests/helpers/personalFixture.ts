/**
 * D2 of the P0-4 evaluation (docs/PHASE5_P0-4_PROVENANCE.md §3.1): a deterministic personal-use
 * fixture produced by the current scorer from synthetic trials. About 40 days of four-task Daily
 * batteries with gaps, practice runs, interrupted, abandoned and invalid runs, and two device
 * changes, plus self-reported logs for the descriptive comparisons. Synthetic data only; no
 * research data. Every stored field is derived from the trials exactly as saveRun derives it.
 */
import { BATTERY_ORDER, TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId, AssessmentMode, SessionStatus, TimingReport, TrialOutcome, TrialRecord } from '@/core/assessment-engine/types';
import { computeSessionMetrics, SCORING_VERSION } from '@/core/scoring-engine';
import type { StoredSession } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

export const FIXTURE_TODAY = '2026-12-14';
export const FIXTURE_DAYS = 40;
const OFFSET_MIN = 180;
const GOOD: TimingReport = { clock: 'performance.now', frameIntervalMedianMs: 16.7, frameIntervalP95Ms: 18.1, longFrameRatio: 0.01, quality: 'good' };

/** Deterministic integer in [0, n) from a key (FNV-1a); no Math.random. */
function draw(key: string, n: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % n;
}

function trial(index: number, p: Partial<TrialRecord> & { outcome: TrialOutcome; rtMs?: number | null }): TrialRecord {
  const onsetMs = 1000 + index * 1500;
  const responds = p.response !== undefined ? p.response !== null : p.outcome !== 'miss' && p.outcome !== 'correct_rejection';
  const rtMs = p.rtMs ?? 300;
  return {
    index,
    practice: p.practice ?? false,
    stimulus: p.stimulus ?? 'go',
    expectsResponse: p.expectsResponse ?? true,
    response: responds ? (p.response ?? 'tap') : null,
    onsetMs,
    responseMs: responds ? onsetMs + rtMs : null,
    rtMs: responds ? rtMs : null,
    outcome: p.outcome,
    flags: p.flags ?? [],
  };
}

/** Day k's ability drift: a slow practice gain over the first two weeks plus day-level noise. */
const practiceGain = (k: number) => Math.min(k, 14) / 14;

function reaction(k: number, n = 14, falseStarts = 0): TrialRecord[] {
  const base = 300 - 25 * practiceGain(k) + draw(`rt-day-${k}`, 40) - 20;
  const out = [trial(0, { outcome: 'hit', practice: true }), trial(1, { outcome: 'hit', practice: true })];
  for (let j = 0; j < n; j++) {
    if (j < falseStarts) out.push(trial(2 + j, { outcome: 'false_start', rtMs: -40 }));
    else out.push(trial(2 + j, { outcome: 'hit', rtMs: Math.round(base + draw(`rt-${k}-${j}`, 120) - 60) }));
  }
  return out;
}

function sustained(k: number, go = 26, nogo = 7): TrialRecord[] {
  const misses = draw(`att-m-${k}`, 4);
  const fa = draw(`att-f-${k}`, 3);
  const out: TrialRecord[] = [];
  let i = 0;
  for (let j = 0; j < go; j++) out.push(trial(i++, { outcome: j < misses ? 'miss' : 'hit', rtMs: 320 + draw(`att-${k}-${j}`, 160) }));
  for (let j = 0; j < nogo; j++) out.push(trial(i++, { outcome: j < fa ? 'false_alarm' : 'correct_rejection', stimulus: 'nogo', expectsResponse: false, rtMs: 300 }));
  return out;
}

function nback(k: number): TrialRecord[] {
  const misses = draw(`wm-m-${k}`, 3);
  const fa = draw(`wm-f-${k}`, 4);
  const out: TrialRecord[] = [];
  let i = 0;
  for (let j = 0; j < 14; j++) {
    out.push(trial(i++, { outcome: j < fa ? 'false_alarm' : 'correct_rejection', stimulus: 'K', expectsResponse: false, response: j < fa ? 'match' : null, rtMs: 600 }));
    if (j < 7) out.push(trial(i++, { outcome: j < misses ? 'miss' : 'hit', stimulus: 'B', expectsResponse: true, response: j < misses ? null : 'match', rtMs: 550 + draw(`wm-${k}-${j}`, 300) }));
  }
  return out;
}

function symbols(k: number, invalid = false): TrialRecord[] {
  const correct = invalid ? 6 : 18 + Math.round(4 * practiceGain(k)) + draw(`sym-c-${k}`, 6);
  const incorrect = invalid ? 9 : draw(`sym-i-${k}`, 3);
  const out: TrialRecord[] = [];
  for (let j = 0; j < correct + incorrect; j++) {
    out.push(trial(j, { outcome: j < incorrect ? 'incorrect' : 'correct', stimulus: `sym:${j % 9}|digit:${(j * 4) % 9}`, expectsResponse: null, response: String(j % 9), rtMs: 1500 + draw(`sym-${k}-${j}`, 900) }));
  }
  return out;
}

export type FixtureSession = StoredSession & { trials: TrialRecord[] };

interface RunSpec {
  trials: TrialRecord[];
  outcome: 'completed' | 'interrupted' | 'abandoned';
  timing?: TimingReport;
  interruptionCount?: number;
}

/** The run each task produces on day k; a few days carry a deliberate interruption or invalid run. */
function runFor(id: AssessmentId, k: number): RunSpec {
  if (id === 'reaction_time' && k === 7) return { trials: reaction(k, 5), outcome: 'interrupted' };
  if (id === 'reaction_time' && k === 31) return { trials: reaction(k), outcome: 'completed', timing: { ...GOOD, quality: 'poor' } };
  if (id === 'reaction_time' && k === 17) return { trials: reaction(k, 14, 6), outcome: 'completed' };
  if (id === 'sustained_attention' && k === 26) return { trials: sustained(k, 6, 2), outcome: 'abandoned' };
  if (id === 'symbol_match' && k === 20) return { trials: symbols(k, true), outcome: 'completed' };
  if (id === 'working_memory_nback' && k === 12) return { trials: nback(k), outcome: 'completed', interruptionCount: 1 };
  switch (id) {
    case 'reaction_time': return { trials: reaction(k), outcome: 'completed' };
    case 'sustained_attention': return { trials: sustained(k), outcome: 'completed' };
    case 'working_memory_nback': return { trials: nback(k), outcome: 'completed' };
    case 'symbol_match': return { trials: symbols(k), outcome: 'completed' };
  }
}

const installFor = (k: number) => (k < 14 ? 'install-a' : k < 28 ? 'install-b' : 'install-c');
/** Days without a battery: real gaps, never filled. */
export const GAP_DAYS: readonly number[] = [4, 9, 15, 22, 29, 36];
/** Days with one extra Single-task practice run before the battery. */
const PRACTICE: Readonly<Record<number, AssessmentId>> = { 2: 'reaction_time', 11: 'working_memory_nback', 23: 'symbol_match', 35: 'sustained_attention' };

function session(id: AssessmentId, k: number, mode: AssessmentMode, slot: number, spec: RunSpec): FixtureSession {
  const date = addDays(FIXTURE_TODAY, k - (FIXTURE_DAYS - 1)) as string;
  const localMinute = 9 * 60 + draw(`start-${k}`, 90) + slot * 3;
  const startMs = Date.parse(`${date}T00:00:00.000Z`) + (localMinute - OFFSET_MIN) * 60_000;
  const timeLimitMs = id === 'symbol_match' ? 45_000 : null;
  const timing = spec.timing ?? GOOD;
  const interruptionCount = spec.interruptionCount ?? 0;
  const res = computeSessionMetrics({ assessmentId: id, trials: spec.trials, timeLimitMs, timing, interruptionCount, status: spec.outcome });
  const status: SessionStatus = spec.outcome === 'completed' ? (res.validity.valid ? 'completed' : 'invalid') : spec.outcome;
  return {
    id: `p-${date}-${mode}-${id}`,
    assessmentId: id,
    assessmentVersion: TASKS[id].version,
    variant: TASKS[id].variantFor(mode),
    mode,
    batteryId: mode === 'daily' ? `battery-${date}` : null,
    seed: 1000 + k * 10 + slot,
    startedAtUtc: new Date(startMs).toISOString(),
    endedAtUtc: new Date(startMs + 150_000).toISOString(),
    localDate: date,
    utcOffsetMin: OFFSET_MIN,
    localHour: Math.floor(localMinute / 60),
    device: { platform: 'ios', osVersion: '19.1', model: null, deviceClass: 'phone', installId: installFor(k) },
    status,
    invalidReasons: res.validity.reasons,
    interruptionCount,
    timing: { ...timing },
    trials: spec.trials,
    metrics: res.metrics,
    quality: status === 'completed' ? res.quality : 'invalid',
    scoringVersion: SCORING_VERSION,
    timeLimitMs,
    isDemo: false,
  };
}

/** D2 sessions, chronological, without P0-4 labels (the path under test assigns them). */
export function personalSessions(): FixtureSession[] {
  const out: FixtureSession[] = [];
  for (let k = 0; k < FIXTURE_DAYS; k++) {
    if (GAP_DAYS.includes(k)) continue;
    const practice = PRACTICE[k];
    if (practice) out.push(session(practice, k, 'single', 0, runFor(practice, k + 100)));
    BATTERY_ORDER.forEach((id, i) => out.push(session(id, k, 'daily', i + 1, runFor(id, k))));
  }
  return out;
}

/** Self-reported logs on most days (some missing), for the descriptive comparisons (item 6). */
export function personalLogs(): LifestyleLog[] {
  const out: LifestyleLog[] = [];
  for (let k = 0; k < FIXTURE_DAYS; k++) {
    if (draw(`log-${k}`, 7) === 0) continue;
    const date = addDays(FIXTURE_TODAY, k - (FIXTURE_DAYS - 1)) as string;
    out.push({
      ...emptyLog(date, `${date}T20:00:00.000Z`),
      sleepHours: [5, 5.5, 6.5, 7.5, 8][draw(`sleep-${k}`, 5)]!,
      shortVideoMin: [10, 20, 45, 70, 120][draw(`video-${k}`, 5)]!,
      stress: draw(`stress-${k}`, 11),
      isDemo: false,
    });
  }
  return out;
}
