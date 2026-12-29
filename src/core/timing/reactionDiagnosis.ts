import type { TrialRecord } from '../assessment-engine/types';
import { finiteValues, median, quantile } from '../statistics';

/**
 * Reading of the timing diagnosis (docs/release/RT_TIMING_DIAGNOSIS.md). Diagnostics only: nothing
 * here enters a result. All times are milliseconds of the same monotonic clock.
 */

/** What the probe notes about one trial while it runs. */
export interface TrialTrace {
  index: number;
  plannedWaitMs: number;
  startMs: number;
  /** The app asked for the light. */
  emitMs: number | null;
  /** React handed the change to the native side. */
  commitMs: number | null;
  /** The onset callback ran while the trial was still open. */
  stampMs: number | null;
  /** The touch, when the app handled it and as Android dated it. */
  touchMs: number | null;
  touchNativeMs: number | null;
  /** What the flag rule saw: median interval of the timer loop, and a long interval near the onset. */
  loopMedianMs: number | null;
  longInterval: boolean | null;
}

/** The app clock around one native call that read both Android clocks. */
export interface ClockSample {
  beforeMs: number;
  nanoMs: number;
  uptimeMs: number;
  afterMs: number;
}

export interface ReactionTimingRun {
  startedAtUtc: string;
  /** Origin of the times in `records`. */
  originMs: number;
  traces: TrialTrace[];
  records: TrialRecord[];
  /** Timer loop: time and interval. */
  loop: (readonly [number, number])[];
  /**
   * Drawn frames: intended vsync, vsync, duration from the intended vsync until completed, time allowed,
   * start of layout and drawing. Null without native reports.
   */
  frames: number[][] | null;
  /** Time and refresh rate, at the start and at each change that Android reported. */
  refresh: number[][];
  missedReports: number;
  clocks: ClockSample[];
  conditions: Record<string, unknown> | null;
}

export interface TrialDiagnosis {
  index: number;
  flagged: boolean;
  /** The three rules that can flag a trial (finding F-S4A-1, section 2). */
  longInterval: boolean;
  lateStamp: boolean;
  noStamp: boolean;
  /** Request to commit, and commit to onset callback. */
  renderMs: number | null;
  stampDelayMs: number | null;
  /** The frame with the light was completed this long after the onset that the app used. */
  drawnAfterMs: number | null;
  /** The app handled the touch this long after Android dated it. */
  touchDelayMs: number | null;
}

/** Same limit as in the runner. */
const LATE_STAMP_MS = 50;
/** A frame whose drawing began later than this after the commit is not taken for the light. */
const FRAME_SEARCH_MS = 500;

const minus = (a: number | null | undefined, b: number | null | undefined) =>
  a === null || a === undefined || b === null || b === undefined ? null : a - b;

/** Scored trials in which the light was shown. False starts before the light have no onset to check. */
export function diagnoseTrials(run: ReactionTimingRun): TrialDiagnosis[] {
  const frames = [...(run.frames ?? [])].sort((a, b) => a[4]! - b[4]!);
  return run.records.flatMap((record) => {
    const trace = run.traces.find((x) => x.index === record.index);
    if (record.practice || !trace || trace.emitMs === null) return [];
    const { emitMs, commitMs, stampMs } = trace;
    // As in the test itself: the first frame whose drawing began after the commit holds the light.
    const light = commitMs === null ? undefined : frames.find((f) => f[4]! >= commitMs && f[4]! < commitMs + FRAME_SEARCH_MS);
    const drawn = light && light[0]! + light[2]!;
    return [{
      index: record.index,
      flagged: record.flags.includes('timing_unstable'),
      longInterval: trace.longInterval === true,
      lateStamp: stampMs !== null && stampMs - emitMs > LATE_STAMP_MS,
      noStamp: stampMs === null,
      renderMs: minus(commitMs, emitMs),
      stampDelayMs: minus(stampMs, commitMs),
      drawnAfterMs: minus(drawn, run.originMs + record.onsetMs),
      touchDelayMs: minus(trace.touchMs, trace.touchNativeMs),
    }];
  });
}

export interface ReactionTimingSummary {
  trials: number;
  flagged: number;
  longInterval: number;
  lateStamp: number;
  noStamp: number;
  drawnAfterFlaggedMs: number | null;
  drawnAfterKeptMs: number | null;
  touchDelayMedianMs: number | null;
  touchDelayP95Ms: number | null;
  /** Largest distance between the app clock and either Android clock, beyond what the reading itself took. */
  clockGapMs: number | null;
}

export function summarizeReaction(run: ReactionTimingRun): ReactionTimingSummary {
  const trials = diagnoseTrials(run);
  const count = (test: (x: TrialDiagnosis) => boolean) => trials.filter(test).length;
  const drawn = (flagged: boolean) =>
    median(finiteValues(trials.filter((x) => x.flagged === flagged).map((x) => x.drawnAfterMs)));
  const touch = finiteValues(trials.map((x) => x.touchDelayMs));
  const gaps = run.clocks.flatMap(({ beforeMs, nanoMs, uptimeMs, afterMs }) =>
    [nanoMs, uptimeMs].map((at) => Math.max(0, beforeMs - at, at - afterMs)));
  return {
    trials: trials.length,
    flagged: count((x) => x.flagged),
    longInterval: count((x) => x.longInterval),
    lateStamp: count((x) => x.lateStamp),
    noStamp: count((x) => x.noStamp),
    drawnAfterFlaggedMs: drawn(true),
    drawnAfterKeptMs: drawn(false),
    touchDelayMedianMs: median(touch),
    touchDelayP95Ms: quantile(touch, 0.95),
    clockGapMs: gaps.length ? Math.max(...gaps) : null,
  };
}
