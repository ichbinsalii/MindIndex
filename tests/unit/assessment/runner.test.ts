import { TaskRunner, type RunnerOptions, type RunnerSnapshot, type Scheduler } from '@/core/assessment-engine/runner';
import { reactionTime } from '@/core/assessment-engine/tasks/reactionTime';
import { symbolMatch } from '@/core/assessment-engine/tasks/symbolMatch';
import { workingMemory } from '@/core/assessment-engine/tasks/workingMemory';
import { computeTimingReport, longFrameNear, onsetOffFrame } from '@/core/timing/frameStats';

/** Deterministic fake clock: timers fire in time order; frames fire 16 ms after request. */
class FakeScheduler implements Scheduler {
  t = 1000;
  private seq = 0;
  private q: { at: number; id: number; fn: () => void }[] = [];
  now = () => this.t;
  setTimeout = (fn: () => void, ms: number) => {
    const id = ++this.seq;
    this.q.push({ at: this.t + ms, id, fn });
    return id;
  };
  clearTimeout = (h: unknown) => {
    this.q = this.q.filter((e) => e.id !== h);
  };
  onNextFrame = (fn: () => void) => {
    this.setTimeout(fn, 16);
  };
  advance(ms: number) {
    const end = this.t + ms;
    for (;;) {
      this.q.sort((a, b) => a.at - b.at || a.id - b.id);
      const next = this.q[0];
      if (!next || next.at > end) break;
      this.q.shift();
      this.t = next.at;
      next.fn();
    }
    this.t = end;
  }
  /** Advance until the runner shows a stimulus with a recorded onset. */
  untilStimulus<T>(r: TaskRunner<T>, maxMs = 10_000) {
    for (let i = 0; i < maxMs; i++) {
      this.advance(1);
      if (r.getSnapshot().stage === 'stim') {
        this.advance(16);
        return;
      }
    }
    throw new Error('no stimulus');
  }
}

describe('TaskRunner — onset race', () => {
  it('a response before the onset frame is flagged timing_unstable, never a false start', () => {
    const s = new FakeScheduler();
    const plan = reactionTime.buildPlan(5, 'daily');
    const r = new TaskRunner(reactionTime, plan, s, { earlyResponse: 'false_start', feedbackMs: 0 });
    r.startScored();
    for (let i = 0; i < 10_000 && r.getSnapshot().stage !== 'stim'; i++) s.advance(1);
    expect(r.getSnapshot().stage).toBe('stim');
    s.advance(5); // frame callback (16 ms) has not fired yet
    r.respond('tap');
    const rec = r.getRecords()[0]!;
    expect(rec.outcome).toBe('hit');
    expect(rec.flags).toContain('timing_unstable');
    expect(rec.flags).not.toContain('anticipation');
    expect(rec.rtMs).toBeCloseTo(5, 0);
    r.dispose();
  });
});

describe('TaskRunner — late onset frame', () => {
  it('flags a late onset as timing_unstable once and never converts a fast RT into a false start', () => {
    const s = new FakeScheduler();
    // Frames stall: the onset callback arrives 200 ms after the stimulus was emitted.
    s.onNextFrame = (fn: () => void) => {
      s.setTimeout(fn, 200);
    };
    const plan = reactionTime.buildPlan(9, 'daily');
    const r = new TaskRunner(reactionTime, plan, s, {
      earlyResponse: 'false_start',
      feedbackMs: 0,
      isTimingUnstableAt: () => true,
    });
    r.startScored();
    for (let i = 0; i < 10_000 && r.getSnapshot().stage !== 'stim'; i++) s.advance(1);
    s.advance(240); // person responds 240 ms after the stimulus; onset stamped at +200
    r.respond('tap');
    const rec = r.getRecords()[0]!;
    expect(rec.outcome).toBe('hit');
    expect(rec.flags.filter((f) => f === 'timing_unstable')).toHaveLength(1);
    expect(rec.flags).not.toContain('anticipation');
    r.dispose();
  });

  it('a response during the foreperiod is still a false start', () => {
    const s = new FakeScheduler();
    const plan = reactionTime.buildPlan(9, 'daily');
    const r = new TaskRunner(reactionTime, plan, s, { earlyResponse: 'false_start', feedbackMs: 0 });
    r.startScored();
    s.advance(200);
    r.respond('tap');
    expect(r.getRecords()[0]!.outcome).toBe('false_start');
    r.dispose();
  });
});

describe('TaskRunner — reaction time', () => {
  it('records RT from frame-aligned onset and runs practice → scored → done', () => {
    const s = new FakeScheduler();
    const plan = reactionTime.buildPlan(11, 'daily');
    const r = new TaskRunner(reactionTime, plan, s, { earlyResponse: 'false_start', feedbackMs: 500 });
    r.startPractice();
    for (let i = 0; i < 3; i++) {
      s.untilStimulus(r);
      s.advance(250);
      r.respond('tap');
    }
    s.advance(600);
    expect(r.getSnapshot().phase).toBe('practice_done');
    r.startScored();
    for (let i = 0; i < 15; i++) {
      s.untilStimulus(r);
      s.advance(300);
      r.respond('tap');
    }
    expect(r.getSnapshot().phase).toBe('done');
    const recs = r.getRecords();
    expect(recs).toHaveLength(18);
    expect(recs.filter((x) => x.practice)).toHaveLength(3);
    for (const rec of recs) {
      expect(rec.outcome).toBe('hit');
      expect(rec.rtMs).toBe(rec.practice ? 250 : 300);
    }
  });

  it('a tap during the foreperiod is a false start and the run continues', () => {
    const s = new FakeScheduler();
    const r = new TaskRunner(reactionTime, reactionTime.buildPlan(2, 'daily'), s, {
      earlyResponse: 'false_start',
    });
    r.startScored();
    s.advance(200);
    r.respond('tap');
    const rec = r.getRecords()[0]!;
    expect(rec.outcome).toBe('false_start');
    expect(rec.rtMs!).toBeLessThan(0);
    expect(r.getSnapshot().feedback).toBe('too_early');
  });

  it('no response within the window is a miss', () => {
    const s = new FakeScheduler();
    const r = new TaskRunner(reactionTime, reactionTime.buildPlan(2, 'daily'), s, { earlyResponse: 'false_start' });
    r.startScored();
    s.untilStimulus(r);
    s.advance(1600);
    expect(r.getRecords()[0]!.outcome).toBe('miss');
  });

  it('interrupt stops the run and records nothing further', () => {
    const s = new FakeScheduler();
    const r = new TaskRunner(reactionTime, reactionTime.buildPlan(2, 'daily'), s, { earlyResponse: 'false_start' });
    r.startScored();
    s.untilStimulus(r);
    r.interrupt();
    s.advance(20_000);
    r.respond('tap');
    expect(r.getSnapshot().phase).toBe('interrupted');
    expect(r.getRecords()).toHaveLength(0);
  });
});

describe('TaskRunner — n-back', () => {
  it('hides the stimulus after visible time but still accepts responses', () => {
    const s = new FakeScheduler();
    const r = new TaskRunner(workingMemory, workingMemory.buildPlan(5, 'daily'), s, {
      earlyResponse: 'ignore',
      stimulusVisibleMs: 500,
    });
    r.startScored();
    s.untilStimulus(r);
    s.advance(600);
    expect(r.getSnapshot().stimulusVisible).toBe(false);
    expect(r.getSnapshot().stage).toBe('stim');
    r.respond('match');
    expect(r.getRecords()[0]!.response).toBe('match');
  });
});

describe('TaskRunner — time-limited symbol match', () => {
  it('ends the scored phase at the time limit and drops the in-progress trial', () => {
    const s = new FakeScheduler();
    const plan = symbolMatch.buildPlan(8, 'daily');
    const r = new TaskRunner(symbolMatch, plan, s, { earlyResponse: 'ignore' });
    r.startScored();
    let answered = 0;
    while (r.getSnapshot().phase === 'scored') {
      try {
        s.untilStimulus(r, 1000);
      } catch {
        break;
      }
      s.advance(900);
      if (r.getSnapshot().phase !== 'scored') break;
      const t = r.getSnapshot().trial!;
      r.respond(t.stimulus.isMatch ? 'match' : 'nomatch');
      answered++;
    }
    expect(r.getSnapshot().phase).toBe('done');
    const scored = r.getRecords().filter((x) => !x.practice);
    expect(scored.length).toBe(answered);
    expect(scored.every((x) => x.outcome === 'correct')).toBe(true);
    // ~1066 ms per trial (150 ITI + 16 frame + 900 RT) within 45 s
    expect(answered).toBeGreaterThan(40);
    expect(answered).toBeLessThan(44);
  });
});

/** A reaction run whose onset frame arrives `lag` ms after the stimulus was emitted. */
function reactionRun(lag: number, options: Partial<RunnerOptions> = {}) {
  const s = new FakeScheduler();
  s.onNextFrame = (fn: () => void) => {
    s.setTimeout(fn, lag);
  };
  const r = new TaskRunner(reactionTime, reactionTime.buildPlan(9, 'daily'), s, { earlyResponse: 'false_start', ...options });
  const toStimulus = () => {
    for (let i = 0; i < 10_000 && r.getSnapshot().stage !== 'stim'; i++) s.advance(1);
  };
  return { s, r, toStimulus };
}

describe('TaskRunner — each rule for an unreliable onset on its own', () => {
  it.each([
    [50, false],
    [51, true],
  ])('an onset frame %i ms late, no long frame reported: flagged %s', (lag, flagged) => {
    const { s, r, toStimulus } = reactionRun(lag);
    r.startScored();
    toStimulus();
    s.advance(lag + 250);
    r.respond('tap');
    expect(r.getRecords()[0]).toMatchObject({ outcome: 'hit', rtMs: 250, flags: flagged ? ['timing_unstable'] : [] });
  });

  it('a long frame at the onset, onset on time: flagged, and the onset is what is asked about', () => {
    const asked: number[] = [];
    const { s, r, toStimulus } = reactionRun(16, { isTimingUnstableAt: (at) => asked.push(at) > 0 });
    r.startScored();
    toStimulus();
    const shown = s.t;
    s.advance(16 + 250);
    r.respond('tap');
    expect(r.getRecords()[0]!.flags).toEqual(['timing_unstable']);
    expect(asked).toEqual([shown + 16]);
  });

  it('a late onset does not mark the next trial', () => {
    const { s, r, toStimulus } = reactionRun(200);
    r.startScored();
    toStimulus();
    s.advance(450);
    r.respond('tap');
    s.onNextFrame = (fn: () => void) => {
      s.setTimeout(fn, 16);
    };
    toStimulus();
    s.advance(16 + 250);
    r.respond('tap');
    expect(r.getRecords().map((x) => x.flags)).toEqual([['timing_unstable'], []]);
  });

  it('a very fast response is an anticipation when the onset is reliable, and a hit when it is not', () => {
    const run = (options: Partial<RunnerOptions>) => {
      const { s, r, toStimulus } = reactionRun(16, options);
      r.startScored();
      toStimulus();
      s.advance(16 + 60);
      r.respond('tap');
      return r.getRecords()[0]!;
    };
    expect(run({})).toMatchObject({ outcome: 'false_start', rtMs: 60, flags: ['anticipation'] });
    expect(run({ isTimingUnstableAt: () => true })).toMatchObject({ outcome: 'hit', rtMs: 60, flags: ['timing_unstable'] });
  });
});

describe('TaskRunner — anticipations in tasks without false starts', () => {
  it.each([
    [false, ['anticipation']],
    [true, ['timing_unstable']],
  ])('onset unreliable: %s', (unstable, flags) => {
    const s = new FakeScheduler();
    const r = new TaskRunner(workingMemory, workingMemory.buildPlan(5, 'daily'), s, {
      earlyResponse: 'ignore',
      isTimingUnstableAt: () => unstable,
    });
    r.startScored();
    s.untilStimulus(r);
    s.advance(60);
    r.respond('match');
    expect(r.getRecords()[0]!.flags).toEqual(flags);
  });
});

describe('TaskRunner — recorded times and responses', () => {
  it('stores onset, response and RT on the session clock', () => {
    const { s, r, toStimulus } = reactionRun(16);
    s.advance(5000); // the session clock starts when the runner is made, not with the phase
    r.startScored();
    const foreperiod = r.getSnapshot().trial!.foreperiodMs;
    toStimulus();
    s.advance(16 + 240);
    r.respond('tap');
    const onsetMs = 5000 + foreperiod + 16;
    expect(r.getRecords()[0]).toMatchObject({ onsetMs, responseMs: onsetMs + 240, rtMs: 240, response: 'tap' });
  });

  it('a response in the foreperiod is timed against the planned onset and never counts as positive', () => {
    const { s, r } = reactionRun(16);
    r.startScored();
    const foreperiod = r.getSnapshot().trial!.foreperiodMs;
    s.advance(200);
    r.respond('tap');
    expect(r.getRecords()[0]).toMatchObject({ outcome: 'false_start', rtMs: 200 - foreperiod, onsetMs: foreperiod, responseMs: 200 });
  });

  it('counts one response per trial and ignores one between trials', () => {
    const { s, r, toStimulus } = reactionRun(16, { earlyResponse: 'ignore' });
    r.startScored();
    r.respond('tap');
    expect(r.getRecords()).toHaveLength(0);
    toStimulus();
    s.advance(16 + 250);
    r.respond('tap');
    r.respond('tap');
    expect(r.getRecords()).toHaveLength(1);
    s.advance(500);
    expect(r.getRecords()).toHaveLength(1); // the window of the answered trial no longer runs
  });

  it('ignores responses before the start and after the end', () => {
    const { r } = reactionRun(16);
    r.respond('tap');
    expect(r.getRecords()).toHaveLength(0);
    r.interrupt();
    r.respond('tap');
    expect(r.getRecords()).toHaveLength(0);
  });
});

describe('TaskRunner — a touch dated by the system (D-080)', () => {
  const begin = () => {
    const s = new FakeScheduler();
    const r = new TaskRunner(reactionTime, reactionTime.buildPlan(5, 'daily'), s, { earlyResponse: 'false_start', feedbackMs: 0 });
    r.startScored();
    s.untilStimulus(r); // now: the onset has just been noted, 16 ms after the request
    return { s, r, onset: s.t };
  };

  it('is the response, however late it is handled', () => {
    const { s, r, onset } = begin();
    s.advance(300);
    r.respond('tap', onset + 254);
    expect(r.getRecords()[0]).toMatchObject({ outcome: 'hit', rtMs: 254, responseMs: onset + 254 - r.originMs, onsetMs: onset - r.originMs, flags: [] });
  });

  it('is a false start when it came before the request for the light, even if handled after it', () => {
    const { s, r, onset } = begin();
    s.advance(4);
    r.respond('tap', onset - 17);
    const [rec] = r.getRecords();
    expect(rec).toMatchObject({ outcome: 'false_start', responseMs: onset - 17 - r.originMs });
    expect(rec!.rtMs).toBeLessThan(0);
    expect(rec!.flags).toEqual(['anticipation']);
    // The run goes on with the next trial.
    s.untilStimulus(r);
    s.advance(250);
    r.respond('tap');
    expect(r.getRecords()[1]).toMatchObject({ outcome: 'hit', rtMs: 250 });
  });

  it('is set aside between the request and the noted onset, like a response before the callback', () => {
    for (const before of [16, 1]) {
      const { r, onset } = begin();
      r.respond('tap', onset - before);
      expect(r.getRecords()[0]).toMatchObject({ outcome: 'hit', rtMs: 16 - before, flags: ['timing_unstable'] });
    }
  });

  it('is never an answer to the next trial', () => {
    // At the end of the response window: the trial has become a miss before the touch is handled.
    const { s, r, onset } = begin();
    s.advance(1501);
    expect(r.getRecords()).toHaveLength(1);
    r.respond('tap', onset + 1499);
    // A second tap right after an answer, dated before the next wait began and handled during it.
    s.untilStimulus(r);
    s.advance(250);
    const answered = s.t;
    r.respond('tap', answered - 10);
    s.advance(3);
    r.respond('tap', answered - 1);
    s.untilStimulus(r);
    s.advance(260);
    r.respond('tap', s.t);
    expect(r.getRecords().map((x) => [x.outcome, x.rtMs])).toEqual([['miss', null], ['hit', 240], ['hit', 260]]);
    // One that is dated within the wait still counts as too early.
    s.advance(30);
    r.respond('tap', s.t - 20);
    expect(r.getRecords()[3]).toMatchObject({ outcome: 'false_start' });
  });

  it('belongs to the trial that began in the same millisecond', () => {
    const s = new FakeScheduler();
    s.t = 1000.4;
    const r = new TaskRunner(reactionTime, reactionTime.buildPlan(5, 'daily'), s, { earlyResponse: 'false_start', feedbackMs: 0 });
    r.startScored();
    s.advance(5);
    r.respond('tap', 999); // before the wait
    expect(r.getRecords()).toEqual([]);
    r.respond('tap', 1000); // at 1000.8, dated 1000 by Android
    expect(r.getRecords()).toMatchObject([{ outcome: 'false_start' }]);
  });

  it('never lies after the moment it is handled', () => {
    const { s, r, onset } = begin();
    s.advance(200);
    r.respond('tap', onset + 900);
    expect(r.getRecords()[0]!.rtMs).toBe(200);
  });

  it('during the wait is dated too', () => {
    const s = new FakeScheduler();
    const r = new TaskRunner(reactionTime, reactionTime.buildPlan(5, 'daily'), s, { earlyResponse: 'false_start', feedbackMs: 0 });
    r.startScored();
    s.advance(500);
    r.respond('tap', s.t - 30);
    expect(r.getRecords()[0]).toMatchObject({ outcome: 'false_start', responseMs: 470 });
  });
});

describe('onsetOffFrame', () => {
  it.each([[1000, false], [1020, false], [980, false], [1020.01, true], [979.99, true], [null, true], [NaN, true]])(
    'frame completed at %p, onset noted at 1000: %p', (drawn, off) => expect(onsetOffFrame(drawn, 1000)).toBe(off));
});

describe('TaskRunner — feedback and phases', () => {
  it('practice shows the result and the RT, scored trials show neither', () => {
    const { s, r, toStimulus } = reactionRun(16, { feedbackMs: 400 });
    expect(r.hasPractice()).toBe(true);
    r.startPractice();
    expect(r.getSnapshot().stimulusVisible).toBe(false);
    toStimulus();
    expect(r.getSnapshot().stimulusVisible).toBe(true);
    s.advance(16 + 250);
    r.respond('tap');
    expect(r.getSnapshot()).toMatchObject({ stage: 'feedback', feedback: 'correct', lastRtMs: 250, completedInPhase: 1, stimulusVisible: false });
    s.advance(399);
    expect(r.getSnapshot().stage).toBe('feedback');
    s.advance(1);
    expect(r.getSnapshot()).toMatchObject({ stage: 'fore', feedback: null });
    toStimulus();
    s.advance(16 + 1500);
    expect(r.getSnapshot().feedback).toBe('missed');
    r.startScored();
    expect(r.getSnapshot()).toMatchObject({ phase: 'scored', completedInPhase: 0, lastRtMs: null, timeLeftMs: null });
    toStimulus();
    s.advance(16 + 250);
    r.respond('tap');
    expect(r.getSnapshot()).toMatchObject({ stage: 'fore', feedback: null, lastRtMs: null, completedInPhase: 1 });
  });

  it('a wrong answer in practice reads as incorrect', () => {
    const s = new FakeScheduler();
    const r = new TaskRunner(symbolMatch, symbolMatch.buildPlan(8, 'daily'), s, { earlyResponse: 'ignore' });
    r.startPractice();
    s.untilStimulus(r);
    s.advance(500);
    r.respond(r.getSnapshot().trial!.stimulus.isMatch ? 'nomatch' : 'match');
    expect(r.getSnapshot().feedback).toBe('incorrect');
  });

  it('counts down in the timed phase only', () => {
    const s = new FakeScheduler();
    const plan = symbolMatch.buildPlan(8, 'daily');
    const r = new TaskRunner(symbolMatch, plan, s, { earlyResponse: 'ignore' });
    r.startPractice();
    expect(r.getSnapshot().timeLeftMs).toBeNull();
    s.advance(plan.timeLimitMs! + 1000);
    expect(r.getSnapshot().phase).not.toBe('done');
    r.startScored();
    const start = s.t;
    expect(r.getSnapshot().timeLeftMs).toBe(plan.timeLimitMs);
    s.untilStimulus(r);
    s.advance(700);
    r.respond('match');
    expect(r.getSnapshot().timeLeftMs).toBe(plan.timeLimitMs! - (s.t - start));
    s.advance(plan.timeLimitMs!);
    expect(r.getSnapshot()).toMatchObject({ phase: 'done', timeLeftMs: 0, trial: null, stage: null });
    r.interrupt();
    expect(r.getSnapshot().phase).toBe('done');
  });

  it('an interruption stops a timed phase for good', () => {
    const s = new FakeScheduler();
    const plan = symbolMatch.buildPlan(8, 'daily');
    const r = new TaskRunner(symbolMatch, plan, s, { earlyResponse: 'ignore' });
    r.startScored();
    s.untilStimulus(r);
    r.interrupt();
    expect(r.getSnapshot()).toMatchObject({ phase: 'interrupted', stage: null, stimulusVisible: false });
    s.advance(plan.timeLimitMs! * 2);
    expect(r.getSnapshot().phase).toBe('interrupted');
  });

  it('tells subscribers at once and at every change, until they leave or the runner is disposed', () => {
    const { s, r } = reactionRun(16);
    const seen: RunnerSnapshot<unknown>[] = [];
    const other: unknown[] = [];
    const leave = r.subscribe((x) => seen.push(x));
    r.subscribe((x) => other.push(x));
    expect(seen).toHaveLength(1);
    r.startScored();
    expect(seen.at(-1)).toBe(r.getSnapshot());
    leave();
    const n = seen.length;
    s.advance(4100);
    expect(seen).toHaveLength(n);
    expect(other.length).toBeGreaterThan(n);
    r.dispose();
    const m = other.length;
    s.advance(20_000);
    expect(other).toHaveLength(m);
    expect(r.getRecords()).toHaveLength(0);
  });
});

describe('longFrameNear', () => {
  const smooth = Array.from({ length: 20 }, (_, i): [number, number] => [1000 + i * 16, 16]);
  const at = 1160;
  it('finds a long frame next to the onset only', () => {
    expect(longFrameNear(smooth, at, 16)).toBe(false);
    const withLong = (ts: number, interval: number) =>
      longFrameNear([...smooth, [ts, interval] as [number, number]].sort((a, b) => a[0] - b[0]), at, 16);
    expect(withLong(at, 60)).toBe(true);
    expect(withLong(at + 70, 60)).toBe(true); // the stall that began just after the onset
    expect(withLong(at + 300, 60)).toBe(false);
    expect(withLong(at - 150, 60)).toBe(false);
    expect(withLong(at, 32)).toBe(false); // exactly twice the median is not long
    expect(withLong(at, 33)).toBe(true);
  });
  it('no frames, nothing to report', () => {
    expect(longFrameNear([], at, 16)).toBe(false);
  });
});

describe('computeTimingReport', () => {
  it('rates steady 60 Hz as good and heavy jank as poor', () => {
    expect(computeTimingReport(Array(120).fill(16.7), 'x').quality).toBe('good');
    const janky = [...Array(80).fill(16.7), ...Array(40).fill(60)];
    expect(computeTimingReport(janky, 'x').quality).toBe('poor');
    expect(computeTimingReport([16, 17], 'x').quality).toBe('fair');
  });

  it('reports median, 95th percentile and share of long frames, without impossible intervals', () => {
    // 100 usable intervals: 90 of 16 ms, 4 of 30 ms, 6 of 40 ms (more than twice the median).
    const xs = [...Array(90).fill(16), ...Array(4).fill(30), ...Array(6).fill(40), 0, -5, 5000, NaN, Infinity];
    expect(computeTimingReport(xs, 'performance.now')).toEqual({
      clock: 'performance.now', frameIntervalMedianMs: 16, frameIntervalP95Ms: 40, longFrameRatio: 0.06, quality: 'fair',
    });
  });

  it.each([
    [5, 'good'],
    [6, 'fair'],
    [15, 'fair'],
    [16, 'poor'],
  ])('%i long frames of 100 are %s', (long, quality) => {
    expect(computeTimingReport([...Array(100 - long).fill(16), ...Array(long).fill(40)], 'x').quality).toBe(quality);
  });

  it('judges nothing below 30 intervals', () => {
    expect(computeTimingReport(Array(29).fill(16), 'x')).toMatchObject({ frameIntervalMedianMs: null, quality: 'fair' });
    expect(computeTimingReport(Array(30).fill(16), 'x')).toMatchObject({ frameIntervalMedianMs: 16, quality: 'good' });
  });
});
