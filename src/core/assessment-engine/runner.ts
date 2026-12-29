import { ANTICIPATION_THRESHOLD_MS, type PlannedTrial, type TaskDefinition, type TrialFlag, type TrialPlan, type TrialRecord } from './types';

/**
 * Trial runner — a framework-free state machine that drives one task.
 *
 * Time and scheduling are injected (`Scheduler`), so the exact same logic runs in the app
 * (performance.now + requestAnimationFrame) and in Jest with a fake clock.
 *
 * Timing model (documented in docs/SCIENCE.md and KNOWN_ISSUES.md):
 *  - Stimulus onset = timestamp of the first animation-frame callback after the stimulus
 *    state is committed. The pixel change appears on that frame or the next, so onset carries
 *    up to ~1 frame (8–17 ms) of uncertainty plus display latency.
 *  - Response = monotonic timestamp at the touch-down handler (onPressIn), which includes
 *    touchscreen + OS event latency. The reaction test on Android passes the time that Android gave
 *    the touch instead (D-080). The remaining latency is not removed; within-person comparison on the
 *    same device keeps the bias roughly constant, which is why device changes are tracked.
 */
export interface Scheduler {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  onNextFrame(fn: () => void): void;
}

type RunnerPhase = 'idle' | 'practice' | 'practice_done' | 'scored' | 'done' | 'interrupted';
type TrialStage = 'fore' | 'stim' | 'feedback' | null;
type Feedback = 'correct' | 'incorrect' | 'missed' | 'too_early' | null;

export interface RunnerSnapshot<T> {
  phase: RunnerPhase;
  stage: TrialStage;
  trial: PlannedTrial<T> | null;
  stimulusVisible: boolean;
  feedback: Feedback;
  /** RT of the last response, shown as practice feedback only. */
  lastRtMs: number | null;
  completedInPhase: number;
  totalInPhase: number;
  /** For time-limited phases, ms remaining at the last emit; else null. */
  timeLeftMs: number | null;
}

export interface RunnerOptions {
  /** What a response during the foreperiod means. Reaction: false start. Others: ignored. */
  earlyResponse: 'false_start' | 'ignore';
  /** If set, the stimulus is hidden after this many ms while responses are still accepted (n-back). */
  stimulusVisibleMs?: number;
  /** Feedback duration after practice trials (and after false starts). */
  feedbackMs?: number;
  /** Returns true when the onset noted at `onsetMs` cannot be relied on. */
  isTimingUnstableAt?: (onsetMs: number) => boolean;
}

/** Commit + first frame normally take 1–2 frames; beyond this the onset timestamp is suspect. */
const ONSET_LAG_LIMIT_MS = 50;

export class TaskRunner<T> {
  private snapshot: RunnerSnapshot<T>;
  private readonly records: TrialRecord[] = [];
  private order: number[] = [];
  private pos = 0;
  private onsetMs: number | null = null;
  private scheduledOnsetMs: number | null = null;
  /** When the wait of the current trial began. */
  private trialStartMs = 0;
  /** When the stimulus state was emitted (before the onset frame is confirmed). */
  private stimShownMs: number | null = null;
  /** The onset frame arrived well after the stimulus was emitted (render stall). */
  private onsetLate = false;
  private responded = false;
  private timers = new Set<unknown>();
  private phaseTimer: unknown = null;
  private phaseStartMs = 0;
  private listeners = new Set<(s: RunnerSnapshot<T>) => void>();
  /** Origin of the monotonic session clock; trial times are stored relative to it. */
  readonly originMs: number;

  constructor(
    private readonly task: TaskDefinition<T>,
    readonly plan: TrialPlan<T>,
    private readonly scheduler: Scheduler,
    private readonly options: RunnerOptions,
  ) {
    this.originMs = scheduler.now();
    this.snapshot = {
      phase: 'idle',
      stage: null,
      trial: null,
      stimulusVisible: false,
      feedback: null,
      lastRtMs: null,
      completedInPhase: 0,
      totalInPhase: 0,
      timeLeftMs: null,
    };
  }

  subscribe(fn: (s: RunnerSnapshot<T>) => void): () => void {
    this.listeners.add(fn);
    fn(this.snapshot);
    return () => this.listeners.delete(fn);
  }

  getSnapshot(): RunnerSnapshot<T> {
    return this.snapshot;
  }

  /** All recorded trials (practice and scored), in order. */
  getRecords(): TrialRecord[] {
    return [...this.records];
  }

  hasPractice(): boolean {
    return this.plan.trials.some((t) => t.practice);
  }

  startPractice(): void {
    this.beginPhase('practice');
  }

  startScored(): void {
    this.beginPhase('scored');
  }

  /**
   * User response. `response` is a task-specific token, e.g. "tap", "match", "nomatch".
   * `touchedMs` is the system's own time of the touch on the scheduler's clock, if it is known: the
   * touch may be handled much later, even after the stimulus has appeared.
   */
  respond(response: string, touchedMs?: number): void {
    const s = this.snapshot;
    if (s.phase !== 'practice' && s.phase !== 'scored') return;
    const now = this.scheduler.now();
    const at = touchedMs === undefined ? now : Math.min(touchedMs, now);
    // A touch of the trial before, handled only now. That trial is recorded; this one is not answered yet.
    // Android dates a touch in whole milliseconds, rounded down.
    if (at < Math.floor(this.trialStartMs)) return;
    const beforeStimulus = s.stage === 'fore' || (s.stage === 'stim' && this.stimShownMs !== null && at < this.stimShownMs);
    if (beforeStimulus && this.options.earlyResponse === 'false_start' && s.trial) {
      const rt = this.scheduledOnsetMs !== null ? at - this.scheduledOnsetMs : -1;
      this.onsetLate = false;
      this.clearTrialTimers();
      this.record(s.trial, response, at, Math.min(rt, -1), null);
      return;
    }
    if (s.stage !== 'stim' || this.responded || !s.trial) return;
    this.responded = true;
    // The response beat the onset-frame callback (frame stall, throttled rendering). Fall back to
    // the moment the stimulus was emitted and mark the trial: its RT must not enter statistics,
    // and it must never be scored as an anticipation because of our own timing failure.
    const onset = this.onsetMs !== null && at >= this.onsetMs ? this.onsetMs : null;
    const from = onset ?? this.stimShownMs ?? at;
    this.clearTrialTimers();
    this.record(s.trial, response, at, at - from, from, onset === null ? ['timing_unstable'] : []);
  }

  /** App backgrounded / focus lost. Stops everything; the session must not be scored. */
  interrupt(): void {
    if (this.snapshot.phase === 'done' || this.snapshot.phase === 'interrupted') return;
    this.clearAll();
    this.emit({ phase: 'interrupted', stage: null, stimulusVisible: false, feedback: null });
  }

  dispose(): void {
    this.clearAll();
    this.listeners.clear();
  }

  // ---------------------------------------------------------------- internals

  private beginPhase(phase: 'practice' | 'scored') {
    this.clearAll();
    this.order = this.plan.trials.filter((t) => t.practice === (phase === 'practice')).map((t) => t.index);
    this.pos = 0;
    const timed = phase === 'scored' && this.plan.timeLimitMs !== null;
    this.phaseStartMs = this.scheduler.now();
    if (timed) {
      this.phaseTimer = this.scheduler.setTimeout(() => this.endPhase(), this.plan.timeLimitMs!);
    }
    this.emit({
      phase,
      completedInPhase: 0,
      totalInPhase: this.order.length,
      timeLeftMs: timed ? this.plan.timeLimitMs : null,
      feedback: null,
      lastRtMs: null,
    });
    this.startTrial();
  }

  private startTrial() {
    const index = this.order[this.pos];
    if (index === undefined) return this.endPhase();
    const trial = this.plan.trials[index]!;
    this.onsetMs = null;
    this.stimShownMs = null;
    this.onsetLate = false;
    this.responded = false;
    this.trialStartMs = this.scheduler.now();
    this.scheduledOnsetMs = this.trialStartMs + trial.foreperiodMs;
    this.emit({ stage: 'fore', trial, stimulusVisible: false, feedback: null, timeLeftMs: this.timeLeft() });
    this.after(trial.foreperiodMs, () => this.showStimulus(trial));
  }

  private showStimulus(trial: PlannedTrial<T>) {
    this.stimShownMs = this.scheduler.now();
    this.emit({ stage: 'stim', stimulusVisible: true });
    this.scheduler.onNextFrame(() => {
      if (this.snapshot.trial !== trial || this.snapshot.stage !== 'stim' || this.responded) return;
      this.onsetMs = this.scheduler.now();
      if (this.stimShownMs !== null && this.onsetMs - this.stimShownMs > ONSET_LAG_LIMIT_MS) this.onsetLate = true;
      this.after(trial.responseWindowMs, () => {
        if (this.responded) return;
        this.responded = true;
        this.record(trial, null, null, null, this.onsetMs);
      });
      if (this.options.stimulusVisibleMs !== undefined) {
        this.after(this.options.stimulusVisibleMs, () => {
          if (this.snapshot.trial === trial && this.snapshot.stage === 'stim') this.emit({ stimulusVisible: false });
        });
      }
    });
  }

  private record(
    trial: PlannedTrial<T>,
    response: string | null,
    responseAbsMs: number | null,
    rtMs: number | null,
    onsetAbsMs: number | null,
    extraFlags: TrialFlag[] = [],
  ) {
    const flagSet = new Set<TrialFlag>(extraFlags);
    if (onsetAbsMs !== null && this.options.isTimingUnstableAt?.(onsetAbsMs)) flagSet.add('timing_unstable');
    if (this.onsetLate) flagSet.add('timing_unstable');
    const unstable = flagSet.has('timing_unstable');
    let { outcome, flags } = this.task.classify(trial, response, rtMs);
    // With an unreliable onset, "too fast" says nothing about the person: never turn it into a
    // false start (responses before the stimulus was scheduled keep rt < 0 and stay false starts).
    if (unstable && outcome === 'false_start' && rtMs !== null && rtMs >= 0) {
      ({ outcome, flags } = this.task.classify(trial, response, ANTICIPATION_THRESHOLD_MS));
    }
    for (const f of flags) if (!(unstable && f === 'anticipation')) flagSet.add(f);
    const allFlags: TrialFlag[] = [...flagSet];
    const onsetRel = (onsetAbsMs ?? this.scheduledOnsetMs ?? this.scheduler.now()) - this.originMs;
    this.records.push({
      index: trial.index,
      practice: trial.practice,
      stimulus: this.task.serializeStimulus(trial.stimulus),
      expectsResponse: trial.expectsResponse,
      response,
      onsetMs: round2(onsetRel),
      responseMs: responseAbsMs === null ? null : round2(responseAbsMs - this.originMs),
      rtMs: rtMs === null ? null : round2(rtMs),
      outcome,
      flags: allFlags,
    });

    const feedback: Feedback =
      outcome === 'false_start'
        ? 'too_early'
        : trial.practice
          ? outcome === 'hit' || outcome === 'correct' || outcome === 'correct_rejection'
            ? 'correct'
            : outcome === 'miss'
              ? 'missed'
              : 'incorrect'
          : null;

    this.pos += 1;
    this.emit({
      stage: feedback ? 'feedback' : null,
      stimulusVisible: false,
      feedback,
      lastRtMs: trial.practice && rtMs !== null && rtMs > 0 ? Math.round(rtMs) : this.snapshot.lastRtMs,
      completedInPhase: this.snapshot.completedInPhase + 1,
      timeLeftMs: this.timeLeft(),
    });
    if (feedback) this.after(this.options.feedbackMs ?? 600, () => this.startTrial());
    else this.startTrial();
  }

  private endPhase() {
    const phase = this.snapshot.phase;
    if (phase !== 'practice' && phase !== 'scored') return;
    this.clearAll();
    // A trial still in progress when a time limit expires is dropped, not counted as a miss.
    this.emit({
      phase: phase === 'practice' ? 'practice_done' : 'done',
      stage: null,
      trial: null,
      stimulusVisible: false,
      feedback: null,
      timeLeftMs: phase === 'scored' && this.plan.timeLimitMs !== null ? 0 : null,
    });
  }

  private timeLeft(): number | null {
    if (this.snapshot.phase !== 'scored' || this.plan.timeLimitMs === null) return null;
    return Math.max(0, this.plan.timeLimitMs - (this.scheduler.now() - this.phaseStartMs));
  }

  private after(ms: number, fn: () => void) {
    const h = this.scheduler.setTimeout(() => {
      this.timers.delete(h);
      fn();
    }, ms);
    this.timers.add(h);
  }

  private clearTrialTimers() {
    for (const h of this.timers) this.scheduler.clearTimeout(h);
    this.timers.clear();
  }

  private clearAll() {
    this.clearTrialTimers();
    if (this.phaseTimer !== null) this.scheduler.clearTimeout(this.phaseTimer);
    this.phaseTimer = null;
  }

  private emit(patch: Partial<RunnerSnapshot<T>>) {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const l of this.listeners) l(this.snapshot);
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
