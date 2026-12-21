/**
 * D1 for finding F-S4A-1 (docs/release/S4A_FINDING_RT_TIMING.md).
 *
 * The synthetic tests run the real TaskRunner with known, injected delays and check what the
 * reconstruction can and cannot recover. The owner-data report runs only on request:
 *
 *   D1_EXPORT=/path/to/export.json [D1_OUT=/path/report.txt] npx jest tests/release/d1-onset-reconstruction.test.ts
 *
 * Never commit an export or a report made from personal data.
 */
import fs from 'node:fs';

import { TaskRunner, type Scheduler } from '@/core/assessment-engine/runner';
import { TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId, AssessmentMode, TrialRecord } from '@/core/assessment-engine/types';

import { reconstructSession, summarize, type D1Session } from './d1/reconstructOnsets';

interface Delays {
  /** Lateness of the foreperiod timer for scored trial k (d1). */
  fore: (k: number) => number;
  /** Onset callback delay after emission for scored trial k (d2). */
  onset: (k: number) => number;
  /** Lateness of the response-window timer (no-response trials). */
  windowLate: (k: number) => number;
  /** Participant: RT after the onset callback, or null for no response. */
  rt: (k: number, expectsResponse: boolean) => number | null;
  /** Criterion (a) result for scored trial k (stands in for the frame monitor). */
  longFrame: (k: number) => boolean;
}

/** Event-queue scheduler that knows which runner timer it is creating (by runner stage). */
class DelayScheduler implements Scheduler {
  t = 5000;
  private seq = 0;
  private q: { at: number; id: number; fn: () => void }[] = [];
  stage: () => string | null = () => null;
  k = -1;
  constructor(private readonly d: Delays) {}
  now = () => this.t;
  private push(fn: () => void, at: number) {
    const id = ++this.seq;
    this.q.push({ at, id, fn });
    return id;
  }
  setTimeout = (fn: () => void, ms: number) => {
    const stage = this.stage();
    if (stage === 'fore') {
      const k = ++this.k;
      return this.push(fn, this.t + ms + this.d.fore(k));
    }
    if (stage === 'stim') return this.push(fn, this.t + ms + this.d.windowLate(this.k));
    return this.push(fn, this.t + ms);
  };
  clearTimeout = (h: unknown) => {
    this.q = this.q.filter((e) => e.id !== h);
  };
  onNextFrame = (fn: () => void) => {
    this.push(fn, this.t + this.d.onset(this.k));
  };
  /** Participant input, never delayed. */
  input(fn: () => void, at: number) {
    this.push(fn, at);
  }
  run(maxEvents = 100_000) {
    for (let i = 0; i < maxEvents; i++) {
      this.q.sort((a, b) => a.at - b.at || a.id - b.id);
      const next = this.q.shift();
      if (!next) return;
      this.t = next.at;
      next.fn();
    }
    throw new Error('runaway');
  }
}

function simulate(id: AssessmentId, seed: number, mode: AssessmentMode, d: Delays): D1Session {
  const task = TASKS[id];
  const plan = task.buildPlan(seed, mode);
  const s = new DelayScheduler(d);
  let runner: TaskRunner<unknown> | null = null;
  const options = {
    earlyResponse: id === 'reaction_time' ? ('false_start' as const) : ('ignore' as const),
    feedbackMs: 700,
    isTimingUnstableAt: () => d.longFrame(s.k),
  };
  // Onset callback wrapper: schedule the participant's response relative to the onset.
  const baseFrame = s.onNextFrame;
  s.onNextFrame = (fn) =>
    baseFrame(() => {
      fn();
      const snap = runner!.getSnapshot();
      const rt = snap.trial ? d.rt(s.k, snap.trial.expectsResponse !== false) : null;
      if (rt !== null) s.input(() => runner!.respond('tap'), s.t + rt);
    });
  runner = new TaskRunner(task, plan, s, options);
  s.stage = () => runner!.getSnapshot().stage;
  runner.startScored();
  s.run();
  const trials = runner.getRecords() as TrialRecord[];
  runner.dispose();
  return { id: `${id}-${seed}`, assessmentId: id, assessmentVersion: task.version, mode, seed, trials };
}

const zero = () => 0;
const base: Delays = { fore: zero, onset: () => 8, windowLate: zero, rt: () => 300, longFrame: () => false };

describe('D1 reconstruction: what it recovers (synthetic, known delays)', () => {
  it('recovers d1 + d2 exactly after a responded trial', () => {
    const d: Delays = { ...base, fore: (k) => (k % 3) * 7, onset: (k) => 5 + (k % 4) * 9 };
    const r = reconstructSession(simulate('reaction_time', 11, 'daily', d));
    expect(r.ok).toBe(true);
    expect(r.negativeEstimates).toBe(0);
    r.trials.forEach((t, k) => {
      if (k === 0) return expect(t.estUpperMs).toBeNull();
      expect(t.anchor).toBe('response');
      expect(t.estUpperMs).toBeCloseTo(d.fore(k) + d.onset(k), 1);
    });
  });

  it('after a no-response trial the estimate also contains the window-timer lateness', () => {
    const d: Delays = {
      ...base,
      windowLate: () => 6,
      rt: (_k, expects) => (expects ? 350 : null),
      onset: () => 10,
    };
    const r = reconstructSession(simulate('sustained_attention', 3, 'daily', d));
    expect(r.ok).toBe(true);
    const afterNoResponse = r.trials.filter((t) => t.anchor === 'window_end');
    expect(afterNoResponse.length).toBeGreaterThan(0);
    for (const t of afterNoResponse) expect(t.estUpperMs).toBeCloseTo(10 + 6, 1);
  });

  it('the estimate never falls below the true onset lag d2 (upper-bound property)', () => {
    const d: Delays = {
      ...base,
      fore: (k) => (k * 13) % 40,
      onset: (k) => (k * 29) % 90,
      windowLate: (k) => (k * 5) % 12,
      rt: (k, expects) => (expects && k % 5 !== 0 ? 280 + (k % 7) * 20 : null),
    };
    for (const id of ['reaction_time', 'sustained_attention', 'working_memory_nback'] as const) {
      const r = reconstructSession(simulate(id, 21, 'daily', d));
      expect(r.ok).toBe(true);
      r.trials.forEach((t, k) => {
        if (t.estUpperMs !== null) expect(t.estUpperMs).toBeGreaterThanOrEqual(d.onset(k) - 0.02);
      });
    }
  });

  it('a trial whose true onset lag exceeds 50 ms is never labelled "(b) excluded"', () => {
    const d: Delays = { ...base, onset: (k) => (k % 2 ? 70 : 12) };
    const r = reconstructSession(simulate('reaction_time', 4, 'daily', d));
    r.trials.forEach((t, k) => {
      if (d.onset(k) > 50) {
        expect(t.flagged).toBe(true); // the runner flags it through (b)
        expect(t.bExcluded).toBe(false);
        expect(t.candidates).toContain('b');
      }
    });
  });

  it('identifies (a) as the only remaining criterion on flagged no-response trials with a small lag', () => {
    const d: Delays = { ...base, rt: (_k, expects) => (expects ? 320 : null), longFrame: () => true };
    const r = reconstructSession(simulate('sustained_attention', 8, 'daily', d));
    const noResponse = r.trials.filter((t) => t.flagged && !t.responded && t.estUpperMs !== null);
    expect(noResponse.length).toBeGreaterThan(0);
    for (const t of noResponse) {
      expect(t.aProven).toBe(true);
      expect(t.candidates).toEqual(['a']);
    }
  });

  it('gives no estimate for a false start, whose stored onset is only the scheduled time', () => {
    const session = simulate('reaction_time', 7, 'daily', base);
    const trials = session.trials.map((t, k) =>
      k === 4 ? { ...t, outcome: 'false_start' as const, rtMs: -500, responseMs: t.onsetMs - 500 } : t,
    );
    const r = reconstructSession({ ...session, trials });
    expect(r.trials[4]!.estUpperMs).toBeNull();
    expect(r.trials[5]!.anchor).toBe('feedback_end');
  });

  it('rejects a session whose plan cannot be rebuilt (wrong version or seed)', () => {
    const session = simulate('sustained_attention', 5, 'daily', base);
    expect(reconstructSession({ ...session, assessmentVersion: '0.9.0' }).problem).toBe('version_mismatch');
    expect(reconstructSession({ ...session, seed: 6 }).problem).toBe('plan_mismatch');
  });
});

describe('D1 reconstruction: what it cannot recover (identifiability limits)', () => {
  it('cannot tell a late foreperiod timer (d1) from a late onset (d2): same data, different truth', () => {
    const lateTimer = simulate('reaction_time', 13, 'daily', { ...base, fore: () => 60, onset: () => 0 });
    const lateOnset = simulate('reaction_time', 13, 'daily', { ...base, fore: () => 0, onset: () => 60 });
    // Only the late onset trips criterion (b) in the runner …
    expect(lateTimer.trials.filter((t) => t.flags.includes('timing_unstable'))).toHaveLength(0);
    expect(lateOnset.trials.filter((t) => t.flags.includes('timing_unstable')).length).toBe(lateOnset.trials.length);
    // … but the stored onsets, and so the estimates, are identical.
    const a = reconstructSession(lateTimer).trials.map((t) => t.estUpperMs);
    const b = reconstructSession(lateOnset).trials.map((t) => t.estUpperMs);
    expect(a).toEqual(b);
    expect(reconstructSession(lateTimer).trials.slice(1).every((t) => !t.bExcluded)).toBe(true);
  });

  it('cannot exclude (a) or (c) on a flagged responded trial', () => {
    const r = reconstructSession(simulate('reaction_time', 2, 'daily', { ...base, longFrame: () => true }));
    for (const t of r.trials.slice(1)) expect(t.candidates).toEqual(['a', 'c']);
  });

  it('a wrong plan for reaction time is visible only through impossible (negative) estimates', () => {
    // Reaction-time stimuli are all identical, so the stimulus check cannot catch a wrong seed.
    const session = simulate('reaction_time', 17, 'daily', base);
    const wrong = reconstructSession({ ...session, seed: 18 });
    expect(wrong.ok).toBe(true);
    expect(wrong.negativeEstimates).toBeGreaterThan(0);
  });
});

const exportPath = process.env.D1_EXPORT;
(exportPath ? it : it.skip)('D1 report for an owner export (local only)', () => {
  const data = JSON.parse(fs.readFileSync(exportPath!, 'utf8')) as { sessions: (D1Session & { status?: string })[] };
  const wanted = (process.env.D1_SESSIONS ?? '').split(',').filter(Boolean);
  const sessions = data.sessions.filter((s) => wanted.length === 0 || wanted.includes(s.id));
  const results = sessions.map((s) => ({ s, r: reconstructSession(s) }));
  const report = results
    .map(({ s, r }) => {
      const window = TASKS[s.assessmentId].buildPlan(s.seed, s.mode).trials[0]?.responseWindowMs;
      return summarize(r, s.assessmentId === 'reaction_time' || s.assessmentId === 'symbol_match' ? undefined : window);
    })
    .join('\n\n');
  if (process.env.D1_OUT) fs.writeFileSync(process.env.D1_OUT, report);
  // Optional per-trial table (personal data: write outside the repository only).
  if (process.env.D1_TRIALS_OUT) {
    const rows = ['session,assessment,index,flagged,responded,outcome,rtMs,anchor,anchorExact,estUpperMs,bExcluded,aProven'];
    for (const { r } of results) {
      for (const t of r.trials) {
        rows.push([r.sessionId, r.assessmentId, t.index, t.flagged, t.responded, t.outcome, t.rtMs ?? '', t.anchor, t.anchorExact, t.estUpperMs ?? '', t.bExcluded, t.aProven].join(','));
      }
    }
    fs.writeFileSync(process.env.D1_TRIALS_OUT, rows.join('\n'));
  }
  console.log(report);
});
