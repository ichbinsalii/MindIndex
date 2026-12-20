/**
 * Assessment engine — shared data contract.
 *
 * This file is the single source of truth for the shape of raw assessment data.
 * It is imported by task modules, the scoring engine, persistence and UI.
 * It must stay free of React, React Native and any I/O so it can run in Jest
 * and (later) in Supabase Edge Functions unchanged.
 *
 * Changing any persisted shape here requires a database migration and an
 * entry in docs/DECISIONS.md.
 */

/** Cognitive domains reported to the user. */
export type DomainId = 'reaction' | 'attention' | 'working_memory' | 'processing_speed';

export const DOMAIN_IDS: readonly DomainId[] = [
  'reaction',
  'attention',
  'working_memory',
  'processing_speed',
] as const;

/** Stable identifiers of task modules. Never rename: they are persisted. */
export type AssessmentId =
  | 'reaction_time'
  | 'sustained_attention'
  | 'working_memory_nback'
  | 'symbol_match';

export const ASSESSMENT_DOMAIN: Record<AssessmentId, DomainId> = {
  reaction_time: 'reaction',
  sustained_attention: 'attention',
  working_memory_nback: 'working_memory',
  symbol_match: 'processing_speed',
};

/** daily = short check-in battery, full = longer battery, single = one task chosen from Assess. */
export type AssessmentMode = 'daily' | 'full' | 'single';

/** Outcome of a single trial, classified deterministically by the task module. */
export type TrialOutcome =
  /** Responded to a target / go stimulus (reaction, go/no-go, n-back match). */
  | 'hit'
  /** Did not respond to a target / go stimulus within the response window. */
  | 'miss'
  /** Correctly withheld a response to a non-target / no-go stimulus. */
  | 'correct_rejection'
  /** Responded to a non-target / no-go stimulus (commission error). */
  | 'false_alarm'
  /** Responded before stimulus onset or faster than the anticipation threshold. */
  | 'false_start'
  /** Choice task: correct choice. */
  | 'correct'
  /** Choice task: wrong choice. */
  | 'incorrect';

export type TrialFlag =
  /** Trial was in progress when the app lost focus. Always excluded. */
  | 'interrupted'
  /** A long frame (> timing budget) occurred around stimulus onset. Excluded from RT stats. */
  | 'timing_unstable'
  /** RT below the anticipation threshold (physiologically implausible as a stimulus-driven response). */
  | 'anticipation';

export interface TrialRecord {
  /** 0-based index within the session, practice trials included. */
  index: number;
  /** Practice trials are stored but never scored. */
  practice: boolean;
  /** Task-specific stimulus descriptor, e.g. "go", "nogo", "K", "sym:3|digit:5". */
  stimulus: string;
  /** Whether a response was expected (go/target) for go/no-go style trials; null for choice tasks. */
  expectsResponse: boolean | null;
  /** Task-specific response descriptor (e.g. "tap", "match", "3"), null when no response. */
  response: string | null;
  /** Monotonic ms (relative to session clock origin) when the stimulus became visible. */
  onsetMs: number;
  /** Monotonic ms of the response event, null when no response. */
  responseMs: number | null;
  /** responseMs - onsetMs, null when no response. May be negative for false starts. */
  rtMs: number | null;
  outcome: TrialOutcome;
  flags: TrialFlag[];
}

export type SessionStatus =
  /** Ran to completion with acceptable quality. */
  | 'completed'
  /** App was backgrounded / focus lost. Not scored, never penalised. */
  | 'interrupted'
  /** Ran to completion but failed validity criteria (too few valid trials, timing). Not scored. */
  | 'invalid'
  /** User quit. Not scored. */
  | 'abandoned';

type TimingQuality = 'good' | 'fair' | 'poor';

export interface TimingReport {
  /** Name of the clock used, e.g. "performance.now". */
  clock: string;
  /** Median frame interval observed during the session (ms). */
  frameIntervalMedianMs: number | null;
  /** 95th percentile frame interval (ms). */
  frameIntervalP95Ms: number | null;
  /** Share of frames longer than 2x the median interval. */
  longFrameRatio: number | null;
  quality: TimingQuality;
}

export interface DeviceInfo {
  platform: 'ios' | 'android' | 'web' | 'unknown';
  osVersion: string | null;
  /** Model name when the platform exposes it; never a hardware identifier. */
  model: string | null;
  /** Coarse class used for baseline segmentation. */
  deviceClass: 'phone' | 'tablet' | 'desktop' | 'unknown';
  /**
   * Random per-install id (not a hardware id). Used only to detect device changes
   * in the user's own history.
   */
  installId: string;
}

/** Deterministic, task-specific summary metrics computed from trials. */
export type MetricKey =
  // reaction
  | 'rt_median_ms'
  | 'rt_mad_ms'
  | 'false_start_count'
  | 'lapse_count'
  // attention (go/no-go)
  | 'go_rt_median_ms'
  | 'go_rt_cv'
  | 'omission_rate'
  | 'commission_rate'
  | 'dprime'
  // working memory (n-back)
  | 'nback_hit_rate'
  | 'nback_false_alarm_rate'
  | 'nback_accuracy'
  | 'nback_dprime'
  | 'nback_rt_median_ms'
  // processing speed
  | 'correct_per_min'
  | 'error_rate'
  | 'choice_rt_median_ms'
  // common
  /** RT-clean scored trials (no timing/anticipation flag, no false start, plausible RT). Not the
   *  number of trials in accuracy metrics; decides no validity rule (SCORING_SPEC §2 item 5). */
  | 'valid_trial_count'
  | 'scored_trial_count';

export type MetricValues = Partial<Record<MetricKey, number>>;

export interface SessionRecord {
  id: string;
  assessmentId: AssessmentId;
  /** Semver of the task module (stimulus/timing rules). */
  assessmentVersion: string;
  /**
   * Variant key that changes difficulty and therefore comparability, e.g. "n2" for 2-back.
   * Baselines are never shared across variants.
   */
  variant: string;
  mode: AssessmentMode;
  /** Battery run id when part of a daily/full battery, else null. */
  batteryId: string | null;
  seed: number;
  startedAtUtc: string;
  endedAtUtc: string | null;
  /** User-local calendar date (YYYY-MM-DD) at session start. */
  localDate: string;
  /** Minutes east of UTC at session start (e.g. +180 for Istanbul). */
  utcOffsetMin: number;
  /** Local hour 0–23 at session start; used for time-of-day analysis. */
  localHour: number;
  device: DeviceInfo;
  status: SessionStatus;
  invalidReasons: string[];
  interruptionCount: number;
  timing: TimingReport;
  trials: TrialRecord[];
  /** Filled by the scoring engine; empty for non-completed sessions. */
  metrics: MetricValues;
  scoringVersion: string;
  /** true for clearly labelled demo data. Demo data is never mixed into real baselines. */
  isDemo: boolean;
}

/** Deterministic pseudo-random generator signature. */
export type Rng = () => number;

/**
 * A task module definition. Pure: no React, no timers. The UI runner drives it.
 */
export interface TaskDefinition<TStim = unknown> {
  id: AssessmentId;
  version: string;
  domain: DomainId;
  /** Primary metric shown to users and used for baselines. */
  primaryMetric: MetricKey;
  /** Whether larger primary metric values mean better task performance. */
  higherIsBetter: boolean;
  /** Variant key for a given mode (difficulty). */
  variantFor(mode: AssessmentMode): string;
  /** Build the full ordered trial plan (practice first) from a seed. */
  buildPlan(seed: number, mode: AssessmentMode): TrialPlan<TStim>;
  /** Stable string form of a stimulus for storage. */
  serializeStimulus(stimulus: TStim): string;
  /**
   * Deterministically classify a trial from the response (null = none within the window)
   * and RT (ms from onset; negative = before onset).
   */
  classify(
    trial: PlannedTrial<TStim>,
    response: string | null,
    rtMs: number | null,
  ): { outcome: TrialOutcome; flags: TrialFlag[] };
}

/** RT below this is treated as anticipation, not a stimulus-driven response (engineering assumption). */
export const ANTICIPATION_THRESHOLD_MS = 100;

export interface PlannedTrial<TStim> {
  index: number;
  practice: boolean;
  stimulus: TStim;
  /** Delay between previous trial end and this stimulus onset (ms). */
  foreperiodMs: number;
  /** Maximum time the stimulus waits for a response (ms). */
  responseWindowMs: number;
  expectsResponse: boolean | null;
}

export interface TrialPlan<TStim> {
  assessmentId: AssessmentId;
  version: string;
  variant: string;
  seed: number;
  trials: PlannedTrial<TStim>[];
  /** For time-limited tasks (symbol match) the scored phase duration; else null. */
  timeLimitMs: number | null;
}
