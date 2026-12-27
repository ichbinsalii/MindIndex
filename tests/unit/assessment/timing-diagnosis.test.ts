import fs from 'node:fs';

import { TaskRunner, type Scheduler } from '@/core/assessment-engine/runner';
import { reactionTime, type ReactionStimulus } from '@/core/assessment-engine/tasks/reactionTime';
import type { TrialPlan } from '@/core/assessment-engine/types';
import { diagnoseTrials, summarizeReaction } from '@/core/timing/reactionDiagnosis';

type Probe = typeof import('@/features/timing-diagnosis/probe');

/** A clock that runs the timers in order; the test decides how late each step is. */
class Clock implements Scheduler {
  t = 10_000;
  private n = 0;
  private queue: { at: number; id: number; fn: () => void }[] = [];
  frame: ((fn: () => void) => void) | null = null;
  now = () => this.t;
  setTimeout = (fn: () => void, ms: number) => {
    const id = ++this.n;
    this.queue.push({ at: this.t + ms, id, fn });
    return id;
  };
  clearTimeout = (id: unknown) => void (this.queue = this.queue.filter((q) => q.id !== id));
  onNextFrame = (fn: () => void) => this.frame!(fn);
  /** Runs the next timer. False when none is left. */
  step() {
    const next = this.queue.sort((a, b) => a.at - b.at || a.id - b.id).shift();
    if (!next) return false;
    this.t = Math.max(this.t, next.at);
    next.fn();
    return true;
  }
}

/** What happens in each scored trial, in ms after the request for the light. */
interface Trial {
  commit: number;
  stamp: number;
  /** Frame with the light completed. */
  drawn: number;
  /** Android's touch time and the moment when the app handles it. */
  touch: number;
  handled: number;
  long: boolean;
}
const plain: Trial = { commit: 4, stamp: 14, drawn: 20, touch: 280, handled: 283, long: false };
const TRIALS: Trial[] = [
  plain,
  { ...plain, commit: 30, stamp: 42, drawn: 48, long: true },
  { ...plain, commit: 30, stamp: 72, drawn: 78 },
  { ...plain, commit: 150, stamp: 160, drawn: 170, touch: 140, handled: 155 },
];

const mockNative = {
  clock: jest.fn(),
  conditions: jest.fn(() => ({ androidApi: 36, powerSaving: false })),
  start: jest.fn(),
  stop: jest.fn(),
};
const mockRequire = jest.fn((_name: string): unknown => mockNative);
jest.mock('expo', () => ({ requireOptionalNativeModule: (name: string) => mockRequire(name) }));

const FLAG = 'EXPO_PUBLIC_TIMING_DIAGNOSIS';
function load(flag: string | undefined): Probe {
  if (flag === undefined) delete process.env[FLAG];
  else process.env[FLAG] = flag;
  let probe!: Probe;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- the build variable is read when the module loads
    probe = require('@/features/timing-diagnosis/probe') as Probe;
  });
  return probe;
}

const plan: TrialPlan<ReactionStimulus> = {
  ...reactionTime.buildPlan(7, 'single'),
  trials: reactionTime.buildPlan(7, 'single').trials.slice(0, 3 + TRIALS.length),
};

function play(probe: Probe | null, stopAfter = TRIALS.length) {
  const clock = new Clock();
  const spy = jest.spyOn(globalThis.performance, 'now').mockImplementation(clock.now);
  const drawn: number[][] = [];
  mockNative.clock.mockImplementation(() => [clock.t, Math.floor(clock.t)]);
  mockNative.stop.mockImplementation(() => ({ frames: drawn, refresh: [[clock.t, 60]], missedReports: 0 }));
  let k = -1;
  let watch: ReturnType<Probe['watchReaction']> | null = null;
  const runner = new TaskRunner(reactionTime, plan, clock, {
    earlyResponse: 'false_start',
    isTimingUnstableAt: () => {
      watch?.checked(15.6, TRIALS[k]!.long);
      return TRIALS[k]!.long;
    },
  });
  watch = probe?.watchReaction(runner, () => [[clock.t, 15.6]]) ?? null;
  clock.frame = (fn) => {
    k += 1;
    const at = clock.t;
    const trial = TRIALS[k]!;
    drawn.push([at - 5, at - 5, trial.drawn + 5, 16]);
    clock.setTimeout(() => watch?.committed(), trial.commit);
    clock.setTimeout(() => {
      fn();
      watch?.stamped();
    }, trial.stamp);
    clock.setTimeout(() => {
      probe?.noteTouch(clock.t, at + trial.touch);
      runner.respond('tap');
      if (k + 1 === stopAfter) runner.interrupt();
    }, trial.handled);
  };
  runner.startScored();
  while (runner.getSnapshot().phase === 'scored' && clock.step());
  spy.mockRestore();
  return runner;
}

beforeEach(() => jest.clearAllMocks());

describe('timing diagnosis', () => {
  it('finds the reason of each flag, the frame with the light and the delay of the touch', () => {
    const probe = load('1');
    play(probe);
    const [run] = probe.useTimingRuns.getState().runs;
    const near = (n: number) => expect.closeTo(n, 1);
    expect(diagnoseTrials(run!)).toEqual([
      { index: 3, flagged: false, longInterval: false, lateStamp: false, noStamp: false, renderMs: near(4), stampDelayMs: near(10), drawnAfterMs: near(6), touchDelayMs: near(3) },
      { index: 4, flagged: true, longInterval: true, lateStamp: false, noStamp: false, renderMs: near(30), stampDelayMs: near(12), drawnAfterMs: near(6), touchDelayMs: near(3) },
      { index: 5, flagged: true, longInterval: false, lateStamp: true, noStamp: false, renderMs: near(30), stampDelayMs: near(42), drawnAfterMs: near(6), touchDelayMs: near(3) },
      // The touch came before the callback: the app dates the light from the request.
      { index: 6, flagged: true, longInterval: false, lateStamp: false, noStamp: true, renderMs: near(150), stampDelayMs: null, drawnAfterMs: near(170), touchDelayMs: near(15) },
    ]);
    expect(summarizeReaction(run!)).toEqual({
      trials: 4, flagged: 3, longInterval: 1, lateStamp: 1, noStamp: 1,
      drawnAfterFlaggedMs: near(6), drawnAfterKeptMs: near(6),
      touchDelayMedianMs: near(3), touchDelayP95Ms: near(13.2), clockGapMs: expect.any(Number),
    });
    expect(summarizeReaction(run!).clockGapMs).toBeLessThan(1);
    expect(run!.conditions).toEqual({ androidApi: 36, powerSaving: false });
    expect(run!.traces.map((x) => x.plannedWaitMs)).toEqual(plan.trials.slice(3).map((x) => x.foreperiodMs));
    expect(mockNative.start).toHaveBeenCalledTimes(1);
    expect(mockNative.stop).toHaveBeenCalledTimes(1);
  });

  it('does not change what the task records', () => {
    const probe = load('1');
    expect(play(probe).getRecords()).toEqual(play(null).getRecords());
  });

  it('keeps nothing of an interrupted run and stops listening', () => {
    const probe = load('1');
    play(probe, 2);
    expect(probe.useTimingRuns.getState().runs).toEqual([]);
    expect(mockNative.stop).toHaveBeenCalledTimes(1);
  });

  it('completes the run when the phone gives no reports or the probe fails', () => {
    mockRequire.mockReturnValueOnce(null);
    const without = load('1');
    expect(without.hasFrameReports).toBe(false);
    play(without);
    expect(without.useTimingRuns.getState().runs[0]).toMatchObject({ frames: null, clocks: [], conditions: null });
    expect(summarizeReaction(without.useTimingRuns.getState().runs[0]!)).toMatchObject({ trials: 4, drawnAfterKeptMs: null, clockGapMs: null });

    const failing = load('1');
    const runner = (() => {
      mockNative.start.mockImplementationOnce(() => { throw new Error('no activity'); });
      return play(failing);
    })();
    expect(runner.getSnapshot().phase).toBe('done');
    expect(failing.useTimingRuns.getState().runs).toHaveLength(1);
  });

  it.each([undefined, '', '0', 'true'])('is off when the build variable is %p', (flag) => {
    const probe = load(flag);
    expect(probe.TIMING_DIAGNOSIS).toBe(false);
    expect(mockRequire).not.toHaveBeenCalled();
  });

  it('is switched on by the diagnosis profile only', () => {
    const { build } = JSON.parse(fs.readFileSync('eas.json', 'utf8')) as { build: Record<string, { env?: Record<string, string> }> };
    expect(Object.keys(build).filter((name) => JSON.stringify(build[name]).includes(FLAG))).toEqual(['diagnosis']);
    expect(build.diagnosis!.env).toEqual({ [FLAG]: '1' });
  });
});
