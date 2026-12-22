import { BATTERY_ORDER, TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId, MetricValues } from '@/core/assessment-engine/types';
import type { Adherence, ExperimentRecord } from '@/core/experiments';
import { SCORING_VERSION, trialDesign } from '@/core/scoring-engine';
import { dPrime } from '@/core/statistics';
import { hashStringToSeed, mulberry32 } from '@/core/statistics/rng';
import type { StoredSession } from '@/services/database/repositories';
import { emptyLegacyRatings, type LifestyleLog } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

/**
 * SIMULATED demo dataset, for showing the interface only. Every record is flagged `isDemo`,
 * stored apart from real data, never used in a real baseline and never presented as evidence.
 *
 * Each simulated day follows the clock (D-044, D-045). The battery runs in the morning, so it can
 * depend only on what happened before it:
 *   1. night: sleep follows the previous evening's stress and short-form video;
 *   2. morning, before the battery: fatigue (from that sleep and yesterday's stress) and a shared
 *      latent state for all four tasks (sleep, yesterday's stress, morning fatigue, yesterday's
 *      short-form video); task results = start + saturating practice + loading × state + noise;
 *   3. the rest of the day: intervention adherence (actual behaviour, reported or not), work,
 *      today's stress, short-form video (cut by adherence), screen time (always ≥ short-form video);
 *   4. evening: subjective ratings about the day, each with its own noise;
 *   5. missingness for assessments, logs, single fields and adherence check-ins, each independent.
 * Today's behaviour therefore reaches the tasks only through tomorrow's sleep and state.
 * Nothing is changed after generation.
 *
 * Every coefficient below is an invented SIMULATION ASSUMPTION chosen to look like ordinary
 * day-to-day variation. None is a scientific estimate or evidence of any relationship.
 *
 * Separate random streams per component mean that, for example, a skipped assessment does not
 * shift the lifestyle values of later days. The seed is the one used since the first demo
 * (2026-12-14); it was not chosen for the findings it produces.
 */
export const DEMO_SEED = 20261214;
export const DEMO_DAYS = 60;
export const DEMO_EXPERIMENT_ID = 'demo-experiment-1';
/** Experiment layout relative to the last simulated day (today). */
export const DEMO_EXPERIMENT = Object.freeze({ durationDays: 14, endOffsetDays: 7, kind: 'less_short_video' });

export interface DemoOptions {
  seed?: number;
  /**
   * Current instant. Records stamped later than this are left out, so nothing is future-dated.
   * Defaults to the last millisecond of `today` in the given offset (the whole day is shown).
   */
  nowUtc?: string;
  /** Minutes east of UTC for every timestamp. Defaults to 0. */
  utcOffsetMin?: number;
  /**
   * Validation only: every experiment day uses this adherence instead of the simulated one. All
   * random draws stay the same, so comparing runs isolates the simulated effect of adherence.
   */
  forceAdherence?: Adherence;
}

interface DemoExperimentDay {
  date: string;
  adherence: Adherence;
  updatedAtUtc: string;
}

/** Hidden simulation state, for tests and validation only. Never stored, exported or shown. */
interface DemoSimulationDay {
  localDate: string;
  phase: 'before' | 'reference' | 'experiment' | 'after';
  /** What the simulated person actually did on an experiment day (null outside it). */
  actualAdherence: Adherence | null;
  /** Short-form video minutes the person would have watched without the experiment. */
  habitualShortVideoMin: number;
  shortVideoMin: number;
  screenTimeMin: number;
  sleepHours: number;
  /** Short-form video of the previous evening: the exposure before this morning's battery. */
  shortVideoBeforeAssessmentMin: number;
  /** Stress carried over from the previous day (what the morning battery can feel). */
  stressBeforeAssessment: number;
  /** Today's stress, after the battery (work and events of the day). */
  stressLatent: number;
  /** Morning fatigue, from last night's sleep and yesterday's stress. */
  fatigueLatent: number;
  /** Shared latent state of the four tasks at the morning battery (higher = better). */
  cognitiveState: number;
  /** Completed batteries before this day. */
  priorBatteries: number;
  assessed: boolean;
  logged: boolean;
  /** Practice component of each task on this day, in the task's own units (sign = better). */
  practice: Record<AssessmentId, number>;
}

export interface DemoDataset {
  sessions: (StoredSession & { trials: [] })[];
  logs: LifestyleLog[];
  experiment: ExperimentRecord | null;
  experimentDays: DemoExperimentDay[];
  simulation: DemoSimulationDay[];
}

type Rng = () => number;

interface TaskModel {
  /** Expected result on the first session, before any practice. */
  start: number;
  /** Total practice gain at saturation, in the better direction. */
  practiceGain: number;
  /** Practice time constant in completed batteries (≈95% of the gain after 3 × tau). */
  tau: number;
  /** Day-to-day spread of the task result. */
  sd: number;
  /** Loading on the shared daily state; the rest of the variance is task-specific noise. */
  loading: number;
  min: number;
  max: number;
  /** Typical wall-clock length of the daily run (instructions + practice + scored trials). */
  durationMs: number;
}

const TASK_MODEL: Record<AssessmentId, TaskModel> = {
  reaction_time: { start: 322, practiceGain: 20, tau: 3, sd: 16, loading: 0.55, min: 180, max: 700, durationMs: 72_000 },
  sustained_attention: { start: 2.4, practiceGain: 0.35, tau: 4, sd: 0.3, loading: 0.6, min: 0, max: 4, durationMs: 100_000 },
  working_memory_nback: { start: 1.8, practiceGain: 0.5, tau: 6, sd: 0.38, loading: 0.45, min: 0, max: 4, durationMs: 115_000 },
  symbol_match: { start: 34, practiceGain: 4.5, tau: 5, sd: 2.6, loading: 0.5, min: 5, max: 90, durationMs: 67_000 },
};

/** Practice component after `n` completed batteries: a saturating exponential, never linear. */
export function demoPracticeGain(id: AssessmentId, n: number): number {
  const m = TASK_MODEL[id];
  return m.practiceGain * (1 - Math.exp(-Math.max(0, n) / m.tau));
}

type CountMetrics = { dprime: number; metrics: MetricValues };

/**
 * Stored rates for a simulated go/no-go or two-back result. Mistakes are split evenly between
 * missed targets and needless taps, so fewer mistakes always mean a higher d′.
 */
function countLadder(id: AssessmentId): CountMetrics[] {
  const design = trialDesign(id, 'daily');
  if (!design) return [];
  const { targets, others } = design;
  return Array.from({ length: targets + 1 }, (_, mistakes) => {
    const missed = Math.floor(mistakes / 2);
    const tapped = mistakes - missed;
    const common = { scored_trial_count: targets + others };
    return {
      dprime: dPrime(targets - missed, missed, tapped, others - tapped)!,
      metrics: id === 'sustained_attention'
        ? { ...common, omission_rate: missed / targets, commission_rate: tapped / others }
        : { ...common, nback_hit_rate: (targets - missed) / targets, nback_false_alarm_rate: tapped / others },
    };
  });
}

const COUNT_LADDER = Object.fromEntries(BATTERY_ORDER.map((id) => [id, countLadder(id)])) as Record<AssessmentId, CountMetrics[]>;

/** The counts whose d′ lies closest to the simulated one; nothing for the other two tasks. */
function demoCounts(id: AssessmentId, dprime: number): MetricValues {
  let best: CountMetrics | undefined;
  for (const step of COUNT_LADDER[id]) {
    if (!best || Math.abs(step.dprime - dprime) < Math.abs(best.dprime - dprime)) best = step;
  }
  return best?.metrics ?? {};
}

/** First-day and day-to-day adherence probabilities (yes, partly, no). */
const ADHERENCE_START = [0.7, 0.22, 0.08] as const;
const ADHERENCE_NEXT: Record<Adherence, readonly [number, number, number]> = {
  yes: [0.72, 0.2, 0.08],
  partly: [0.45, 0.38, 0.17],
  no: [0.35, 0.35, 0.3],
};
/** Fraction of habitual short-form video still watched, by adherence (uniform range). */
const VIDEO_KEPT: Record<Adherence, readonly [number, number]> = {
  yes: [0.15, 0.4],
  partly: [0.45, 0.75],
  no: [0.85, 1.1],
};
/** After the experiment part of the habit change lasts (fraction of habitual video kept). */
const VIDEO_KEPT_AFTER: readonly [number, number] = [0.6, 1.0];
/** Share of short-form video time that moves to other screen use when it is cut. */
const SCREEN_SUBSTITUTION = 0.4;

/** Two-state missingness chains: P(missing | present yesterday), P(missing | missing yesterday). */
const MISS_ASSESSMENT = [0.12, 0.4] as const;
const MISS_LOG = [0.1, 0.45] as const;
/** Per-field omission on a logged day. */
const MISS_FIELD = { sleepHours: 0.03, rating: 0.05, screenTimeMin: 0.08, shortVideoMin: 0.06, workHours: 0.1 } as const;
/** Adherence check-in on an experiment day, with and without a daily log. */
const REPORT_ADHERENCE = { withLog: 0.92, withoutLog: 0.5 } as const;

function stream(seed: number, name: string): Rng {
  return mulberry32(hashStringToSeed(`${seed}:demo:${name}`));
}

function gauss(rng: Rng): number {
  const u = Math.max(rng(), 1e-9);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Maps a uniform draw u ∈ [0, 1) onto [lo, hi). */
function uniform(u: number, [lo, hi]: readonly [number, number]): number {
  return lo + (hi - lo) * u;
}

function pick(rng: Rng, probs: readonly [number, number, number]): Adherence {
  const u = rng();
  if (u < probs[0]) return 'yes';
  if (u < probs[0] + probs[1]) return 'partly';
  return 'no';
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const roundTo = (v: number, step: number) => Math.round(v / step) * step;
const rating = (v: number) => clamp(Math.round(v), 0, 10);

/** Local wall-clock time on `date` → ISO instant, for a fixed offset (minutes east of UTC). */
function localToUtc(date: string, minutesOfDay: number, offsetMin: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const ms = Date.UTC(y, m - 1, d, 0, 0, 0) + Math.round(minutesOfDay * 60_000) - offsetMin * 60_000;
  return new Date(ms).toISOString();
}

function endOfLocalDay(date: string, offsetMin: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + 1) - offsetMin * 60_000 - 1).toISOString();
}

const DEVICE = { platform: 'unknown', osVersion: null, model: 'Demo', deviceClass: 'phone', installId: 'demo' } as const;
const TIMING = { clock: 'demo', frameIntervalMedianMs: null, frameIntervalP95Ms: null, longFrameRatio: null, quality: 'good' } as const;

export function generateDemo(today: string, days: number = DEMO_DAYS, options: DemoOptions = {}): DemoDataset {
  const seed = options.seed ?? DEMO_SEED;
  // `+ 0` turns -0 (utcOffsetMinutes in UTC) into 0.
  const offset = (options.utcOffsetMin ?? 0) + 0;
  const now = Date.parse(options.nowUtc ?? endOfLocalDay(today, offset));
  const total = Math.max(0, Math.floor(days));

  const r = {
    adherence: stream(seed, 'adherence'),
    habits: stream(seed, 'habits'),
    cognition: stream(seed, 'cognition'),
    tasks: stream(seed, 'tasks'),
    ratings: stream(seed, 'ratings'),
    missing: stream(seed, 'missing'),
    timing: stream(seed, 'timing'),
  };

  // Experiment windows. A finished experiment whose reference period lies before its start,
  // as `planExperiment` chooses when enough earlier data exists (startsNow = true).
  const { durationDays, endOffsetDays, kind } = DEMO_EXPERIMENT;
  const hasExperiment = total >= endOffsetDays + 2 * durationDays + 1;
  const endDate = addDays(today, -endOffsetDays);
  const startDate = addDays(endDate, -(durationDays - 1));
  const referenceStart = addDays(startDate, -durationDays);

  const sessions: DemoDataset['sessions'] = [];
  const logs: LifestyleLog[] = [];
  const experimentDays: DemoExperimentDay[] = [];
  const simulation: DemoSimulationDay[] = [];

  let stress = 0;
  let prevVideoHours = 1.1;
  let prevAdherence: Adherence | null = null;
  let assessedYesterday = true;
  let loggedYesterday = true;
  let completed = 0;
  let createdAtUtc: string | null = null;
  const timeLimitMs = {} as Record<AssessmentId, number | null>;
  for (const id of BATTERY_ORDER) timeLimitMs[id] = TASKS[id].buildPlan(0, 'daily').timeLimitMs;

  for (let i = 0; i < total; i++) {
    const date = addDays(today, i - (total - 1));
    const phase: DemoSimulationDay['phase'] = !hasExperiment
      ? 'before'
      : date < referenceStart
        ? 'before'
        : date < startDate
          ? 'reference'
          : date <= endDate
            ? 'experiment'
            : 'after';

    // 1. Night: sleep follows the previous evening's stress and short-form video (assumption).
    const prevStress = stress;
    const videoBefore = prevVideoHours;
    const sleepRaw = 7.2 - 0.35 * prevStress - 0.25 * (videoBefore - 1.1) + 0.7 * gauss(r.habits);
    const sleep = clamp(roundTo(sleepRaw, 0.5), 4.5, 10);

    // 2. Morning, before the battery: only sleep, yesterday's stress and yesterday's video count.
    const fatigue = -0.55 * (sleepRaw - 7.2) + 0.35 * prevStress + 0.7 * gauss(r.habits);
    const state =
      0.3 * ((sleepRaw - 7.2) / 0.8) - 0.22 * prevStress - 0.15 * fatigue - 0.12 * (videoBefore - 1.1) +
      0.85 * gauss(r.cognition);

    // 3. The rest of the day. Adherence is drawn every day so the streams never depend on phase.
    const adherenceDraw = pick(r.adherence, prevAdherence ? ADHERENCE_NEXT[prevAdherence] : ADHERENCE_START);
    const keptDraw = r.adherence();
    const actualAdherence: Adherence | null =
      phase === 'experiment' ? (options.forceAdherence ?? adherenceDraw) : null;
    prevAdherence = actualAdherence;
    const work = clamp(roundTo(6.2 + gauss(r.habits) * 1.4, 0.5), 0, 12);
    stress = 0.5 * prevStress + 0.3 * ((work - 6.2) / 1.4) + 0.8 * gauss(r.habits);
    const habitual = Math.exp(Math.log(65) + 0.12 * stress + 0.4 * gauss(r.habits));
    const kept =
      actualAdherence !== null
        ? uniform(keptDraw, VIDEO_KEPT[actualAdherence])
        : phase === 'after'
          ? uniform(keptDraw, VIDEO_KEPT_AFTER)
          : 1;
    const shortVideo = clamp(roundTo(habitual * kept, 15), 0, 12 * 60);
    const otherScreen = Math.max(45, 200 + 55 * gauss(r.habits)) + SCREEN_SUBSTITUTION * Math.max(0, habitual - shortVideo);
    // Screen time contains short-form video: rounded up to the log's 30-minute step, never below it.
    const screen = Math.min(20 * 60, Math.ceil((shortVideo + otherScreen) / 30) * 30);
    prevVideoHours = shortVideo / 60;

    // Task noise and battery timing: drawn every day (no shifting when a day is skipped).
    const taskNoise = BATTERY_ORDER.map(() => gauss(r.tasks));
    const startMinute = clamp(8.75 * 60 + gauss(r.timing) * 55, 6.5 * 60, 12 * 60);
    const durations = BATTERY_ORDER.map((id) => TASK_MODEL[id].durationMs * (1 + 0.08 * gauss(r.timing)));
    const gaps = BATTERY_ORDER.map(() => 5_000 + 20_000 * r.timing());
    const logMinute = 20.5 * 60 + 135 * r.timing();
    const createdMinute = 6 * 60 + 20 * r.timing();

    // 4. Evening ratings about the day (sleep quality is about last night), each with its own noise.
    const ratingNoise = Array.from({ length: 6 }, () => gauss(r.ratings));
    const ratings = {
      sleepQuality: rating(5.6 + 1.1 * (sleepRaw - 7.2) - 0.5 * prevStress + 1.5 * ratingNoise[0]!),
      stress: rating(4.6 + 1.6 * stress + 1.3 * ratingNoise[1]!),
      fatigue: rating(4.8 + 1.4 * fatigue + 1.4 * ratingNoise[2]!),
      focus: rating(5.4 + 0.9 * state - 0.3 * stress + 1.5 * ratingNoise[3]!),
      energy: rating(5.5 - 0.9 * fatigue + 1.6 * ratingNoise[4]!),
      mood: rating(5.8 - 0.8 * stress + 0.3 * (sleepRaw - 7.2) + 1.6 * ratingNoise[5]!),
    };

    // 5. Missingness: independent chains for assessments and logs, then fields and check-ins.
    const assessedDraw: boolean = r.missing() >= MISS_ASSESSMENT[assessedYesterday ? 0 : 1];
    const loggedDraw: boolean = r.missing() >= MISS_LOG[loggedYesterday ? 0 : 1];
    const fieldDraws = Array.from({ length: 10 }, () => r.missing());
    const reportDraw = r.missing();
    // The first simulated day is the day the person started, so it always has a battery.
    const assessedPlanned: boolean = i === 0 || assessedDraw;
    assessedYesterday = assessedPlanned;
    loggedYesterday = loggedDraw;

    // Sessions: sequential tasks with real durations; nothing later than `now`.
    const practice = {} as Record<AssessmentId, number>;
    for (const id of BATTERY_ORDER) practice[id] = demoPracticeGain(id, completed);
    const battery: DemoDataset['sessions'] = [];
    const batteryStart = Date.parse(localToUtc(date, startMinute, offset));
    let cursor = batteryStart;
    BATTERY_ORDER.forEach((id, k) => {
      const m = TASK_MODEL[id];
      const sign = TASKS[id].higherIsBetter ? 1 : -1;
      const z = m.loading * state + Math.sqrt(1 - m.loading * m.loading) * taskNoise[k]!;
      const value = clamp(m.start + sign * (practice[id] + m.sd * z), m.min, m.max);
      const started = cursor;
      const ended = started + Math.round(durations[k]!);
      cursor = ended + Math.round(gaps[k]!);
      battery.push({
        id: `demo-${date}-${id}`,
        assessmentId: id,
        assessmentVersion: TASKS[id].version,
        variant: TASKS[id].variantFor('daily'),
        mode: 'daily',
        batteryId: `demo-${date}`,
        seed: 0,
        startedAtUtc: new Date(started).toISOString(),
        endedAtUtc: new Date(ended).toISOString(),
        localDate: date,
        utcOffsetMin: offset,
        localHour: Math.floor((startMinute + (started - batteryStart) / 60_000) / 60),
        device: { ...DEVICE },
        status: 'completed',
        invalidReasons: [],
        interruptionCount: 0,
        timing: { ...TIMING },
        trials: [],
        metrics: { [TASKS[id].primaryMetric]: Math.round(value * 100) / 100, ...demoCounts(id, value) } as MetricValues,
        quality: 'usable',
        scoringVersion: SCORING_VERSION,
        timeLimitMs: timeLimitMs[id],
        isDemo: true,
      });
    });
    // A battery counts only when it is complete and already in the past.
    const assessed = assessedPlanned && battery.every((s) => Date.parse(s.endedAtUtc!) <= now);
    if (assessed) {
      sessions.push(...battery);
      completed += 1;
    }

    const updatedAtUtc = localToUtc(date, logMinute, offset);
    const logged = loggedDraw && Date.parse(updatedAtUtc) <= now;
    if (logged) {
      const keep = (p: number, k: number) => fieldDraws[k]! >= p;
      logs.push({
        localDate: date,
        sleepHours: keep(MISS_FIELD.sleepHours, 0) ? sleep : null,
        sleepQuality: keep(MISS_FIELD.rating, 1) ? ratings.sleepQuality : null,
        stress: keep(MISS_FIELD.rating, 2) ? ratings.stress : null,
        shortVideoMin: keep(MISS_FIELD.shortVideoMin, 3) ? shortVideo : null,
        longVideoMin: null,
        screenTimeMin: keep(MISS_FIELD.screenTimeMin, 4) ? screen : null,
        workHours: keep(MISS_FIELD.workHours, 5) ? work : null,
        activityMin: null,
        caffeineCups: null,
        fatigue: keep(MISS_FIELD.rating, 6) ? ratings.fatigue : null,
        mood: keep(MISS_FIELD.rating, 7) ? ratings.mood : null,
        energy: keep(MISS_FIELD.rating, 8) ? ratings.energy : null,
        focus: keep(MISS_FIELD.rating, 9) ? ratings.focus : null,
        legacyRatings: emptyLegacyRatings(),
        updatedAtUtc,
        isDemo: true,
      });
    }

    if (actualAdherence !== null) {
      const reported = reportDraw < (logged ? REPORT_ADHERENCE.withLog : REPORT_ADHERENCE.withoutLog);
      const at = localToUtc(date, logMinute + 1, offset);
      if (reported && Date.parse(at) <= now) experimentDays.push({ date, adherence: actualAdherence, updatedAtUtc: at });
    }

    simulation.push({
      localDate: date,
      phase,
      actualAdherence,
      habitualShortVideoMin: habitual,
      shortVideoMin: shortVideo,
      shortVideoBeforeAssessmentMin: videoBefore * 60,
      stressBeforeAssessment: prevStress,
      screenTimeMin: screen,
      sleepHours: sleep,
      stressLatent: stress,
      fatigueLatent: fatigue,
      cognitiveState: state,
      priorBatteries: completed - (assessed ? 1 : 0),
      assessed,
      logged,
      practice,
    });

    if (date === startDate) createdAtUtc = localToUtc(date, createdMinute, offset);
  }

  const experiment: ExperimentRecord | null = hasExperiment
    ? {
        id: DEMO_EXPERIMENT_ID,
        kind,
        durationDays,
        referenceStart,
        startDate,
        endDate,
        status: 'completed',
        createdAtUtc: createdAtUtc ?? localToUtc(startDate, 6 * 60, offset),
        endedAtUtc: localToUtc(addDays(endDate, 1), 7.5 * 60, offset),
        ifThenPlan: null,
        setupDone: [],
        isDemo: true,
      }
    : null;

  return { sessions, logs, experiment, experimentDays, simulation };
}
