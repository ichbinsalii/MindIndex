import { requireOptionalNativeModule } from 'expo';

import type { TaskRunner } from '@/core/assessment-engine/runner';

/** modules/timing-probe (Android). */
export interface TimingProbe {
  /** Both Android clocks, in milliseconds: of the frame reports, and of touch events. */
  clock(): [nanoMs: number, uptimeMs: number];
  conditions(): Record<string, unknown>;
  /** False when this Android version gives no frame reports. */
  start(): boolean;
  /** When the first frame whose drawing began after `ms` was completed, or null. */
  drawnAfter(ms: number): number | null;
  stop(): FrameReports | null;
}

export interface FrameReports {
  frames: number[][];
  refresh: number[][];
  missedReports: number;
}

export const timingProbe = requireOptionalNativeModule<TimingProbe>('TimingProbe');

/** Android's own times while a run goes on. */
type NativeTiming = Pick<TimingProbe, 'drawnAfter' | 'stop'>;

/** Largest difference between the app clock and an Android clock, beyond what the reading itself takes. */
const CLOCK_LIMIT_MS = 1;

/**
 * Null when the phone cannot give these times: no Android, an old version, or clocks that differ. The
 * run is then timed as before 1.1.0. A failure in here must never disturb a run.
 */
function startNativeTiming(): NativeTiming | null {
  const now = () => globalThis.performance.now();
  const ask = <R>(call: (p: TimingProbe) => R): R | null => {
    try {
      return timingProbe && call(timingProbe);
    } catch {
      return null;
    }
  };
  const before = now();
  const clocks = ask((p) => p.clock());
  const after = now();
  if (!clocks?.every((at) => at >= before - CLOCK_LIMIT_MS && at <= after + CLOCK_LIMIT_MS)) return null;
  const stop = () => ask((p) => p.stop());
  if (ask((p) => p.start()) !== true) {
    stop();
    return null;
  }
  return { drawnAfter: (ms) => ask((p) => p.drawnAfter(ms)), stop };
}

export interface RunTiming {
  /** Null before the run, after it, and when the phone does not give these times. */
  readonly current: NativeTiming | null;
  /** Was the run timed this way? */
  readonly used: boolean;
  /** Everything reported, once the run is over. */
  readonly reports: FrameReports | null;
  cancel(): void;
}

/** Listens to Android from the first trial of the reaction test to its end (D-080). */
export function timeWithAndroid<T>(runner: TaskRunner<T>): RunTiming {
  const state = { current: null as NativeTiming | null, used: false, reports: null as FrameReports | null };
  const cancel = () => {
    const running = state.current;
    state.current = null;
    if (running) state.reports = running.stop();
  };
  let begun = false;
  runner.subscribe(({ phase }) => {
    if (!begun && (phase === 'practice' || phase === 'scored')) {
      begun = true;
      state.current = startNativeTiming();
      state.used = state.current !== null;
    } else if (phase === 'done' || phase === 'interrupted') cancel();
  });
  return Object.assign(state, { cancel });
}
