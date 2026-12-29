import { create } from 'zustand';

import type { TaskRunner } from '@/core/assessment-engine/runner';
import type { ClockSample, ReactionTimingRun, TrialTrace } from '@/core/timing/reactionDiagnosis';
import { timingProbe, type FrameReports, type TimingProbe } from '@/features/assessments/nativeTiming';

/** Set only by the EAS profile `diagnosis`. In every other build the probe does not run. */
export const TIMING_DIAGNOSIS = process.env.EXPO_PUBLIC_TIMING_DIAGNOSIS === '1';

export const hasFrameReports = timingProbe !== null;

const now = () => globalThis.performance.now();

/** A failure of the probe must never disturb a run. */
function ask<R>(call: (probe: TimingProbe) => R): R | null {
  try {
    return timingProbe && call(timingProbe);
  } catch {
    return null;
  }
}

/** Kept in memory only, separate from the person's records; gone when the app closes. */
export const useTimingRuns = create<{ runs: ReactionTimingRun[]; clear: () => void }>((set) => ({
  runs: [],
  clear: () => set({ runs: [] }),
}));

/** The trial on screen, or null when nothing is being watched. */
let open: TrialTrace | null = null;

export function noteTouch(touchMs: number, touchNativeMs: number | null) {
  if (!open || open.touchMs !== null) return;
  open.touchMs = touchMs;
  open.touchNativeMs = touchNativeMs;
}

export interface ReactionWatch {
  committed(): void;
  stamped(): void;
  checked(loopMedianMs: number, longInterval: boolean): void;
}

/** Notes the times of the scored trials of one reaction run. It only listens to the runner. */
export function watchReaction<T>(
  runner: TaskRunner<T>,
  loop: () => readonly [number, number][],
  frameReports: () => FrameReports | null,
): ReactionWatch {
  let run: Pick<ReactionTimingRun, 'startedAtUtc' | 'conditions' | 'traces' | 'clocks'> | null = null;

  const readClocks = (into: ClockSample[]) => {
    const beforeMs = now();
    const clocks = ask((probe) => probe.clock());
    const afterMs = now();
    if (clocks) into.push({ beforeMs, nanoMs: clocks[0], uptimeMs: clocks[1], afterMs });
  };
  runner.subscribe((s) => {
    if (s.phase === 'scored' && !run) {
      run = { startedAtUtc: new Date().toISOString(), conditions: ask((probe) => probe.conditions()), traces: [], clocks: [] };
      readClocks(run.clocks);
    }
    if (!run) return;
    if (s.phase === 'done') {
      const finished = run;
      readClocks(finished.clocks);
      const reports = frameReports();
      run = null;
      open = null;
      const saved: ReactionTimingRun = {
        ...finished,
        originMs: runner.originMs,
        records: runner.getRecords().filter((r) => !r.practice),
        loop: [...loop()],
        frames: reports?.frames ?? null,
        refresh: reports?.refresh ?? [],
        missedReports: reports?.missedReports ?? 0,
      };
      useTimingRuns.setState(({ runs }) => ({ runs: [...runs, saved] }));
    } else if (s.phase === 'interrupted') {
      run = null;
      open = null;
    } else if (s.stage === 'fore' && s.trial) {
      open = {
        index: s.trial.index, plannedWaitMs: s.trial.foreperiodMs, startMs: now(),
        emitMs: null, commitMs: null, stampMs: null,
        touchMs: null, touchNativeMs: null, loopMedianMs: null, longInterval: null,
      };
      run.traces.push(open);
    } else if (s.stage === 'stim' && open) {
      open.emitMs = now();
    }
  });

  return {
    committed: () => {
      if (open && open.emitMs !== null) open.commitMs ??= now();
    },
    stamped: () => {
      if (open && runner.getSnapshot().stage === 'stim') open.stampMs ??= now();
    },
    checked: (loopMedianMs, longInterval) => {
      if (open) Object.assign(open, { loopMedianMs, longInterval });
    },
  };
}
