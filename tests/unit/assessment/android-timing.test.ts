import { act, renderHook } from '@testing-library/react-native';

import { TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { useTaskRunner } from '@/features/assessments/useTaskRunner';

/** `drawn`: how long after React's commit the light is drawn. `gap`: Android's clocks against the app's. */
const phone = { drawn: 12 as number | null, gap: 0 };
/** The Android module as the app sees it. */
const mockProbe = {
  clock: jest.fn(() => [performance.now() + phone.gap, Math.floor(performance.now() + phone.gap)]),
  conditions: jest.fn(() => ({})),
  start: jest.fn(() => true),
  drawnAfter: jest.fn((ms: number) => (phone.drawn === null ? null : ms + phone.drawn)),
  stop: jest.fn(() => ({ frames: [], refresh: [], missedReports: 0 })),
};
let mockPresent = true;
/** What the rule of the frame loop says. */
let mockLongFrame = true;
jest.mock('@/core/timing/frameStats', () => ({
  ...jest.requireActual<typeof import('@/core/timing/frameStats')>('@/core/timing/frameStats'),
  longFrameNear: () => mockLongFrame,
}));
jest.mock('expo', () => {
  // The app asks for the module once, when it loads: this object looks the current mock up at each call.
  const call = (key: 'clock' | 'conditions' | 'start' | 'drawnAfter' | 'stop') => (...args: never[]) => {
    if (!mockPresent) throw new Error('absent');
    return (mockProbe[key] as (...a: never[]) => unknown)(...args);
  };
  return { requireOptionalNativeModule: () => ({ clock: call('clock'), conditions: call('conditions'), start: call('start'), drawnAfter: call('drawnAfter'), stop: call('stop') }) };
});

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  Object.assign(phone, { drawn: 12, gap: 0 });
  mockLongFrame = true;
  mockProbe.start.mockReturnValue(true);
  mockPresent = true;
});
afterEach(() => jest.useRealTimers());

const step = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

/** Plays three scored trials; every touch is dated 200 ms after the noted onset and handled 40 ms later. */
async function play(id: AssessmentId = 'reaction_time') {
  const whole = TASKS[id].buildPlan(3, 'daily');
  const plan = { ...whole, trials: whole.trials.filter((x) => !x.practice).slice(0, 3).map((x, index) => ({ ...x, index })) };
  const { result, unmount } = await renderHook(() =>
    useTaskRunner<never>(TASKS[id] as never, plan as never, { earlyResponse: id === 'reaction_time' ? 'false_start' : 'ignore' }));
  await act(async () => result.current.runner.startScored());
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 900 && result.current.runner.getSnapshot().stage !== 'stim'; i++) await step(5);
    await step(240);
    const touched = performance.now() - 40;
    await act(async () => result.current.respond('tap', touched));
  }
  return { records: result.current.runner.getRecords(), clock: result.current.timingReport().clock, unmount };
}

it('times the reaction test with the frame of the light and the time of the touch', async () => {
  const { records, clock } = await play();
  expect(records.map((r) => r.flags)).toEqual([[], [], []]);
  expect(mockProbe.drawnAfter).toHaveBeenCalledTimes(3);
  mockPresent = false;
  const before = await play();
  before.records.forEach((r, i) => expect(r.rtMs! - records[i]!.rtMs!).toBeCloseTo(40, 0));
  expect([clock, before.clock]).toEqual(['performance.now+FrameMetrics+MotionEvent', 'performance.now+requestAnimationFrame']);
});

it('listens once, from the first trial to the last', async () => {
  const { unmount } = await play();
  expect([mockProbe.start.mock.calls.length, mockProbe.stop.mock.calls.length]).toEqual([1, 1]);
  await unmount();
  expect(mockProbe.stop).toHaveBeenCalledTimes(1);
});

it.each([['is reported far from the noted onset', 90], ['is not reported', null]])('sets a trial aside when the frame %s', async (_, drawn) => {
  phone.drawn = drawn;
  mockLongFrame = false;
  expect((await play()).records.map((r) => r.flags)).toEqual([['timing_unstable'], ['timing_unstable'], ['timing_unstable']]);
});

it.each([
  ['its clocks differ from the app clock', () => { phone.gap = 5; }],
  ['this Android version reports no frames', () => { mockProbe.start.mockReturnValue(false); }],
  ['the module fails', () => { mockProbe.start.mockImplementationOnce(() => { throw new Error('no activity'); }); }],
])('times the run as before when %s', async (_, arrange) => {
  for (const long of [true, false]) {
    mockLongFrame = long;
    arrange();
    const { records, clock } = await play();
    expect(clock).toBe('performance.now+requestAnimationFrame');
    expect(records.map((r) => r.flags)).toEqual(Array(3).fill(long ? ['timing_unstable'] : []));
  }
  expect(mockProbe.drawnAfter).not.toHaveBeenCalled();
});

it('asks for a frame drawn after the commit, not after the request for the light', async () => {
  const clock = performance.now.bind(performance);
  let rendering = 0;
  const spy = jest.spyOn(performance, 'now').mockImplementation(() => clock() + rendering);
  const plan = TASKS.reaction_time.buildPlan(3, 'daily');
  let requested: number | null = null;
  const { result } = await renderHook(() => {
    const hook = useTaskRunner(TASKS.reaction_time as never, plan as never, { earlyResponse: 'false_start' });
    if (hook.snap.stage === 'stim' && !rendering) {
      requested = performance.now();
      rendering = 7; // React needs 7 ms to draw up the light
    }
    return hook;
  });
  await act(async () => result.current.runner.startScored());
  for (let i = 0; i < 900 && !rendering; i++) await step(5);
  await step(200);
  await act(async () => result.current.respond('tap', performance.now()));
  expect(mockProbe.drawnAfter).toHaveBeenCalledTimes(1);
  expect(mockProbe.drawnAfter.mock.calls[0]![0] - requested!).toBeGreaterThanOrEqual(7);
  spy.mockRestore();
});

it('leaves the other tasks as they are', async () => {
  const { clock } = await play('sustained_attention');
  expect(clock).toBe('performance.now+requestAnimationFrame');
  expect(mockProbe.clock).not.toHaveBeenCalled();
  expect(mockProbe.start).not.toHaveBeenCalled();
});
