import { TaskRunner, type Scheduler } from '@/core/assessment-engine/runner';
import { reactionTime } from '@/core/assessment-engine/tasks/reactionTime';
import { symbolMatch } from '@/core/assessment-engine/tasks/symbolMatch';
import { workingMemory } from '@/core/assessment-engine/tasks/workingMemory';
import { computeTimingReport } from '@/core/timing/frameStats';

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

describe('computeTimingReport', () => {
  it('rates steady 60 Hz as good and heavy jank as poor', () => {
    expect(computeTimingReport(Array(120).fill(16.7), 'x').quality).toBe('good');
    const janky = [...Array(80).fill(16.7), ...Array(40).fill(60)];
    expect(computeTimingReport(janky, 'x').quality).toBe('poor');
    expect(computeTimingReport([16, 17], 'x').quality).toBe('fair');
  });
});
