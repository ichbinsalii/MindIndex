import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { TaskRunner, type RunnerOptions, type RunnerSnapshot, type Scheduler } from '@/core/assessment-engine/runner';
import type { TaskDefinition, TimingReport, TrialPlan } from '@/core/assessment-engine/types';
import { computeTimingReport, longFrameNear } from '@/core/timing/frameStats';
import { TIMING_DIAGNOSIS, watchReaction, type ReactionWatch } from '@/features/timing-diagnosis/probe';

const now = () => globalThis.performance.now();

/**
 * React binding for TaskRunner.
 *
 * Onset alignment: the runner asks for "next frame" when it shows a stimulus. We defer that
 * request until React has committed the stimulus (useLayoutEffect) and then wait for the next
 * animation frame, so onset ≈ the frame on which the stimulus is drawn.
 *
 * Frame monitor: a requestAnimationFrame loop records frame intervals while trials run; the
 * resulting TimingReport (and per-trial jank flags) travels with the session.
 *
 * Backgrounding: any AppState change away from 'active' interrupts the runner.
 */
export function useTaskRunner<T>(task: TaskDefinition<T>, plan: TrialPlan<T>, options: RunnerOptions) {
  const pendingFrame = useRef<(() => void) | null>(null);
  const frames = useRef<[number, number][]>([]);
  const interruptions = useRef(0);

  const { runner, watch } = useMemo(() => {
    // Only in the timing diagnosis build; null everywhere else.
    let watch: ReactionWatch | null = null;
    const scheduler: Scheduler = {
      now,
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
      onNextFrame: (onFrame) => {
        const fn = () => {
          onFrame();
          watch?.stamped();
        };
        pendingFrame.current = fn;
        // Safety net in case no commit follows (should not happen).
        setTimeout(() => {
          if (pendingFrame.current === fn) {
            pendingFrame.current = null;
            fn();
          }
        }, 120);
      },
    };
    const medianInterval = () => {
      const xs = frames.current.slice(-120).map((f) => f[1]).sort((a, b) => a - b);
      return xs.length ? xs[Math.floor(xs.length / 2)]! : 16.7;
    };
    const runner = new TaskRunner(task, plan, scheduler, {
      ...options,
      isTimingUnstableAt: (onset) => {
        const median = medianInterval();
        const long = longFrameNear(frames.current, onset, median);
        watch?.checked(median, long);
        return long;
      },
    });
    if (TIMING_DIAGNOSIS && plan.assessmentId === 'reaction_time') watch = watchReaction(runner, () => frames.current);
    return { runner, watch };
    // plan identity defines a run
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);

  if (__DEV__) (globalThis as { __mindindexRunner?: unknown }).__mindindexRunner = runner;
  const [snap, setSnap] = useState<RunnerSnapshot<T>>(runner.getSnapshot());
  useEffect(() => runner.subscribe(setSnap), [runner]);
  useEffect(() => () => {
    runner.dispose();
    watch?.cancel();
  }, [runner, watch]);

  // Deliver the onset callback on the first frame after the stimulus is committed.
  useLayoutEffect(() => {
    if (snap.stage === 'stim' && pendingFrame.current) {
      const fn = pendingFrame.current;
      pendingFrame.current = null;
      watch?.committed();
      requestAnimationFrame(() => fn());
    }
  }, [snap.stage, snap.trial, watch]);

  // Frame monitor while running.
  const running = snap.phase === 'practice' || snap.phase === 'scored';
  useEffect(() => {
    if (!running) return;
    let last = now();
    let id = requestAnimationFrame(function loop(ts) {
      const tNow = typeof ts === 'number' && ts > 0 ? ts : now();
      if (snap.phase === 'scored') frames.current.push([tNow, tNow - last]);
      if (frames.current.length > 20_000) frames.current.splice(0, 10_000);
      last = tNow;
      id = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(id);
  }, [running, snap.phase]);

  // Interrupt on background / inactive.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        const phase = runner.getSnapshot().phase;
        if (phase === 'practice' || phase === 'scored') {
          interruptions.current += 1;
          runner.interrupt();
        }
      }
    });
    return () => sub.remove();
  }, [runner]);

  const timingReport = (): TimingReport =>
    computeTimingReport(
      frames.current.map((f) => f[1]),
      'performance.now+requestAnimationFrame',
    );

  return { runner, snap, timingReport, interruptionCount: () => interruptions.current };
}
