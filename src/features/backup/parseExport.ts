import type { AssessmentId, DeviceInfo, TimingReport, TrialFlag, TrialOutcome, TrialRecord } from '@/core/assessment-engine/types';
import type { Adherence, ExperimentRecord } from '@/core/experiments';
import { isValidLocalDate, parseUtc } from '@/core/scoring-engine';
import type { BaselineEvent, RunCheck, StoredSession } from '@/services/database/repositories';
import {
  RATING_KEYS,
  RATING_SCALES,
  emptyLegacyRatings,
  type LifestyleLog,
  type RatingKey,
  type UserProfile,
} from '@/types/lifestyle';

/**
 * Validates a MindIndex export file before anything is written (restore is replace-all and runs
 * in one transaction, so a file is either fully accepted here or rejected). Pure: no I/O.
 *
 * Rules (agreed with Codex, docs/SYNC_DESIGN.md):
 * - v1 top-level ratings are historical 1–5 values. Older files can lack schemaVersion
 *   and individual ratings. v2 requires explicit scales and both sets of rating fields.
 * - The backup format determines interpretation, never the rating's numeric value.
 * - Demo records are rejected: an export never contains them, so their presence means the file
 *   was edited or is not ours.
 * - Consent records are never restored: consent is a decision on this device, not data.
 * - Dates must exist in the calendar and timestamps must be readable: screens calculate with both.
 * - Ids must be unique and experiment days must belong to an experiment in the file.
 */
export const MAX_IMPORT_BYTES = 25 * 1024 * 1024;
/** Longest if–then plan accepted from a file; the editor allows less. */
const MAX_PLAN_CHARS = 500;
const MAX_RECORDS = 50_000;

type ImportSession = StoredSession & { trials: TrialRecord[] };
interface ImportExperimentDay {
  experimentId: string;
  date: string;
  adherence: Adherence;
  updatedAtUtc: string;
}

export interface RestoreData {
  exportedAtUtc: string | null;
  profile: UserProfile | null;
  researchQuestion: string | null;
  sessions: ImportSession[];
  lifestyleLogs: LifestyleLog[];
  baselineEvents: BaselineEvent[];
  experiments: ExperimentRecord[];
  experimentDays: ImportExperimentDay[];
  runChecks: RunCheck[];
}

export interface RestoreSummary {
  exportedAtUtc: string | null;
  sessions: number;
  testDays: number;
  logDays: number;
  experiments: number;
  firstDate: string | null;
  lastDate: string | null;
  /** Consent records in the file that will not be restored. */
  consentSkipped: number;
}

export type ParseError =
  | 'too_large'
  | 'not_json'
  | 'wrong_format'
  | 'newer_version'
  | 'demo_records'
  | 'invalid_records'
  | 'empty';

export type ParseResult =
  | { ok: true; data: RestoreData; summary: RestoreSummary }
  | { ok: false; error: ParseError; detail?: string };

class Invalid extends Error {
  constructor(
    readonly code: ParseError,
    readonly detail: string,
  ) {
    super(detail);
  }
}

const TASKS: readonly AssessmentId[] = ['reaction_time', 'sustained_attention', 'working_memory_nback', 'symbol_match'];
const OUTCOMES: readonly TrialOutcome[] = ['hit', 'miss', 'correct_rejection', 'false_alarm', 'false_start', 'correct', 'incorrect'];
const QUESTION_ID = /^[a-z][a-zA-Z0-9_-]{0,39}$/;
const FLAGS: readonly TrialFlag[] = ['interrupted', 'timing_unstable', 'anticipation'];
type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
function obj(v: unknown, at: string): Obj {
  if (!isObj(v)) throw new Invalid('invalid_records', at);
  return v;
}
function str(o: Obj, k: string, at: string): string {
  const v = o[k];
  if (typeof v !== 'string' || v.length === 0 || v.length > 10_000) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
function strOrNull(o: Obj, k: string, at: string): string | null {
  return o[k] === null || o[k] === undefined ? null : str(o, k, at);
}
function date(o: Obj, k: string, at: string): string {
  const v = str(o, k, at);
  if (!isValidLocalDate(v)) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
function instant(o: Obj, k: string, at: string): string {
  const v = str(o, k, at);
  if (parseUtc(v) === null) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
function instantOrNull(o: Obj, k: string, at: string): string | null {
  return o[k] === null || o[k] === undefined ? null : instant(o, k, at);
}
function num(o: Obj, k: string, at: string): number {
  const v = o[k];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
function within(o: Obj, k: string, at: string, min: number, max: number): number {
  const v = num(o, k, at);
  if (!Number.isInteger(v) || v < min || v > max) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
function numOrNull(o: Obj, k: string, at: string, min = -Infinity, max = Infinity): number | null {
  if (o[k] === null || o[k] === undefined) return null;
  const v = num(o, k, at);
  if (v < min || v > max) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
function oneOf<T extends string>(o: Obj, k: string, allowed: readonly T[], at: string): T {
  const v = o[k];
  if (typeof v !== 'string' || !(allowed as readonly string[]).includes(v)) throw new Invalid('invalid_records', `${at}.${k}`);
  return v as T;
}
function list(v: unknown, at: string): unknown[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > MAX_RECORDS) throw new Invalid('invalid_records', at);
  return v;
}
function personal(o: Obj, at: string) {
  if (o.isDemo === true || o.is_demo === 1) throw new Invalid('demo_records', at);
}
function unique(ids: string[], at: string) {
  if (new Set(ids).size !== ids.length) throw new Invalid('invalid_records', `${at}: duplicate id`);
}

function trial(v: unknown, at: string): TrialRecord {
  const o = obj(v, at);
  if (typeof o.practice !== 'boolean') throw new Invalid('invalid_records', `${at}.practice`);
  const expects = o.expectsResponse;
  if (expects !== null && typeof expects !== 'boolean') throw new Invalid('invalid_records', `${at}.expectsResponse`);
  if (!Array.isArray(o.flags) || !o.flags.every((f): f is TrialFlag => FLAGS.includes(f as TrialFlag))) {
    throw new Invalid('invalid_records', `${at}.flags`);
  }
  const index = num(o, 'index', at);
  if (!Number.isInteger(index) || index < 0) throw new Invalid('invalid_records', `${at}.index`);
  return {
    index,
    practice: o.practice,
    stimulus: str(o, 'stimulus', at),
    expectsResponse: expects,
    response: strOrNull(o, 'response', at),
    onsetMs: num(o, 'onsetMs', at),
    responseMs: numOrNull(o, 'responseMs', at),
    rtMs: numOrNull(o, 'rtMs', at),
    outcome: oneOf(o, 'outcome', OUTCOMES, at),
    flags: o.flags,
  };
}

function device(v: unknown, at: string): DeviceInfo {
  const o = obj(v, at);
  // The platform names these, and an empty name must not cost anyone their backup.
  const label = (k: string) => (o[k] === '' ? '' : strOrNull(o, k, at));
  return {
    platform: oneOf(o, 'platform', ['ios', 'android', 'web', 'unknown'] as const, at),
    osVersion: label('osVersion'),
    model: label('model'),
    deviceClass: oneOf(o, 'deviceClass', ['phone', 'tablet', 'desktop', 'unknown'] as const, at),
    installId: str(o, 'installId', at),
  };
}

function timing(v: unknown, at: string): TimingReport {
  const o = obj(v, at);
  return {
    clock: str(o, 'clock', at),
    frameIntervalMedianMs: numOrNull(o, 'frameIntervalMedianMs', at, 0),
    frameIntervalP95Ms: numOrNull(o, 'frameIntervalP95Ms', at, 0),
    longFrameRatio: numOrNull(o, 'longFrameRatio', at, 0, 1),
    quality: oneOf(o, 'quality', ['good', 'fair', 'poor'] as const, at),
  };
}

function session(v: unknown, at: string): ImportSession {
  const o = obj(v, at);
  personal(o, at);
  const trials = list(o.trials, `${at}.trials`).map((x, i) => trial(x, `${at}.trials[${i}]`));
  if (new Set(trials.map((x) => x.index)).size !== trials.length) throw new Invalid('invalid_records', `${at}.trials: duplicate index`);
  if (!Array.isArray(o.invalidReasons) || !o.invalidReasons.every((r): r is string => typeof r === 'string')) throw new Invalid('invalid_records', `${at}.invalidReasons`);
  const metrics = obj(o.metrics, `${at}.metrics`);
  for (const [k, m] of Object.entries(metrics)) {
    if (typeof m !== 'number' || !Number.isFinite(m)) throw new Invalid('invalid_records', `${at}.metrics.${k}`);
  }
  const timeLimit = numOrNull(o, 'timeLimitMs', at, 0);
  return {
    id: str(o, 'id', at),
    assessmentId: oneOf(o, 'assessmentId', TASKS, at),
    assessmentVersion: str(o, 'assessmentVersion', at),
    variant: str(o, 'variant', at),
    mode: oneOf(o, 'mode', ['daily', 'full', 'single'] as const, at),
    batteryId: strOrNull(o, 'batteryId', at),
    seed: num(o, 'seed', at),
    startedAtUtc: instant(o, 'startedAtUtc', at),
    endedAtUtc: instantOrNull(o, 'endedAtUtc', at),
    localDate: date(o, 'localDate', at),
    utcOffsetMin: within(o, 'utcOffsetMin', at, -840, 840),
    localHour: within(o, 'localHour', at, 0, 23),
    device: device(o.device, `${at}.device`),
    status: oneOf(o, 'status', ['completed', 'interrupted', 'invalid', 'abandoned'] as const, at),
    invalidReasons: o.invalidReasons,
    interruptionCount: num(o, 'interruptionCount', at),
    timing: timing(o.timing, `${at}.timing`),
    metrics: metrics as ImportSession['metrics'],
    quality: oneOf(o, 'quality', ['usable', 'limited', 'invalid'] as const, at),
    // Historical scoring versions are kept as they were; results are recomputed on read.
    scoringVersion: str(o, 'scoringVersion', at),
    timeLimitMs: timeLimit,
    isDemo: false,
    trials,
  };
}

function lifestyle(v: unknown, at: string, version: 1 | 2): LifestyleLog {
  const o = obj(v, at);
  personal(o, at);
  if (version === 1 && 'legacyRatings' in o) {
    throw new Invalid('invalid_records', `${at}.legacyRatings`);
  }
  const legacyAt = version === 1 ? at : `${at}.legacyRatings`;
  const historical = version === 1 ? o : obj(o.legacyRatings, legacyAt);
  const legacyRatings = emptyLegacyRatings();
  for (const key of RATING_KEYS) {
    if (version === 2 && (!(key in o) || !(key in historical))) {
      throw new Invalid('invalid_records', `${at}.${key}`);
    }
    // Historical validation intentionally permits the fractions accepted by v1.
    legacyRatings[key] = numOrNull(historical, key, legacyAt, 1, 5);
  }
  const rating = (key: RatingKey): number | null => {
    if (version === 1) return null;
    const value = numOrNull(o, key, at, 0, 10);
    if (value !== null && !Number.isInteger(value)) {
      throw new Invalid('invalid_records', `${at}.${key}`);
    }
    return value;
  };
  return {
    localDate: date(o, 'localDate', at),
    sleepHours: numOrNull(o, 'sleepHours', at, 0, 24),
    sleepQuality: rating('sleepQuality'),
    stress: rating('stress'),
    shortVideoMin: numOrNull(o, 'shortVideoMin', at, 0, 1440),
    longVideoMin: numOrNull(o, 'longVideoMin', at, 0, 1440),
    screenTimeMin: numOrNull(o, 'screenTimeMin', at, 0, 1440),
    workHours: numOrNull(o, 'workHours', at, 0, 24),
    activityMin: numOrNull(o, 'activityMin', at, 0, 1440),
    caffeineCups: numOrNull(o, 'caffeineCups', at, 0, 20),
    fatigue: rating('fatigue'),
    legacyRatings,
    mood: rating('mood'),
    energy: rating('energy'),
    focus: rating('focus'),
    updatedAtUtc: instant(o, 'updatedAtUtc', at),
    isDemo: false,
  };
}

function experiment(v: unknown, at: string): ExperimentRecord {
  const o = obj(v, at);
  personal(o, at);
  const e = {
    id: str(o, 'id', at),
    kind: str(o, 'kind', at),
    durationDays: num(o, 'durationDays', at),
    referenceStart: date(o, 'referenceStart', at),
    startDate: date(o, 'startDate', at),
    endDate: date(o, 'endDate', at),
    status: oneOf(o, 'status', ['active', 'completed', 'cancelled'] as const, at),
    createdAtUtc: instant(o, 'createdAtUtc', at),
    endedAtUtc: instantOrNull(o, 'endedAtUtc', at),
    // Added in schema v6; older files have neither.
    ifThenPlan: o.ifThenPlan === undefined ? null : strOrNull(o, 'ifThenPlan', at),
    setupDone: setupSteps(o.setupDone, at),
    isDemo: false,
  };
  if (e.ifThenPlan !== null && e.ifThenPlan.length > MAX_PLAN_CHARS) throw new Invalid('invalid_records', `${at}.ifThenPlan: too long`);
  if (!(e.referenceStart <= e.startDate && e.startDate <= e.endDate)) throw new Invalid('invalid_records', `${at}: dates out of order`);
  return e;
}

function setupSteps(v: unknown, at: string): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 20 || !v.every((x): x is string => typeof x === 'string' && x.length <= 40)) {
    throw new Invalid('invalid_records', `${at}.setupDone`);
  }
  return [...new Set(v)];
}

/** Older exports write raw rows (experiment_id, local_date); accept camelCase too. */
function experimentDay(v: unknown, at: string): ImportExperimentDay {
  const o = obj(v, at);
  const experimentId = typeof o.experiment_id === 'string' ? str(o, 'experiment_id', at) : str(o, 'experimentId', at);
  const day = typeof o.local_date === 'string' ? date(o, 'local_date', at) : date(o, 'date', at);
  const updated = typeof o.updated_at_utc === 'string' ? instant(o, 'updated_at_utc', at) : instant(o, 'updatedAtUtc', at);
  return { experimentId, date: day, adherence: oneOf(o, 'adherence', ['yes', 'partly', 'no'] as const, at), updatedAtUtc: updated };
}

function runCheck(v: unknown, at: string): RunCheck {
  const o = obj(v, at);
  personal(o, at);
  const opt = <T extends string>(k: string, allowed: readonly T[]): T | null =>
    o[k] === null || o[k] === undefined ? null : oneOf(o, k, allowed, at);
  return {
    batteryId: str(o, 'batteryId', at),
    localDate: date(o, 'localDate', at),
    focus: opt('focus', ['focused', 'some', 'distracted'] as const),
    setting: opt('setting', ['quiet', 'some', 'noisy'] as const),
    createdAtUtc: instant(o, 'createdAtUtc', at),
    isDemo: false,
  };
}

function profile(v: unknown): UserProfile | null {
  if (v === null || v === undefined) return null;
  const o = obj(v, 'profile');
  const goals = list(o.goals, 'profile.goals');
  if (!goals.every((g) => typeof g === 'string')) throw new Invalid('invalid_records', 'profile.goals');
  return {
    goals: goals as string[],
    habits: obj(o.habits ?? {}, 'profile.habits') as UserProfile['habits'],
    createdAtUtc: instant(o, 'createdAtUtc', 'profile'),
  };
}

export function parseExport(text: string): ParseResult {
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, error: 'too_large' };
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not_json' };
  }
  if (!isObj(root) || root.format !== 'mindindex-export') return { ok: false, error: 'wrong_format' };
  const version = root.formatVersion;
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) {
    return { ok: false, error: 'wrong_format' };
  }
  if (version > 2) return { ok: false, error: 'newer_version' };
  if (version !== 1 && version !== 2) return { ok: false, error: 'wrong_format' };
  try {
    if (version === 2) {
      const scales = obj(root.ratingScales, 'ratingScales');
      if (
        scales.current !== RATING_SCALES.current ||
        scales.legacy !== RATING_SCALES.legacy ||
        Object.keys(scales).length !== 2
      ) {
        throw new Invalid('invalid_records', 'ratingScales');
      }
      if (!Array.isArray(root.lifestyleLogs)) {
        throw new Invalid('invalid_records', 'lifestyleLogs');
      }
    } else if ('ratingScales' in root) {
      throw new Invalid('invalid_records', 'ratingScales');
    }
    const sessions = list(root.sessions, 'sessions').map((x, i) => session(x, `sessions[${i}]`));
    const lifestyleLogs = list(root.lifestyleLogs, 'lifestyleLogs').map((x, i) => lifestyle(x, `lifestyleLogs[${i}]`, version));
    const baselineEvents = list(root.baselineEvents, 'baselineEvents').map((x, i) => {
      const at = `baselineEvents[${i}]`;
      const o = obj(x, at);
      return { id: str(o, 'id', at), kind: oneOf(o, 'kind', ['recalibration'] as const, at), atUtc: instant(o, 'atUtc', at), note: strOrNull(o, 'note', at) };
    });
    const experiments = list(root.experiments, 'experiments').map((x, i) => experiment(x, `experiments[${i}]`));
    const experimentDays = list(root.experimentDays, 'experimentDays').map((x, i) => experimentDay(x, `experimentDays[${i}]`));
    const runChecks = list(root.runChecks, 'runChecks').map((x, i) => runCheck(x, `runChecks[${i}]`));
    // A preset id, never free text (PRIVACY.md). Retired ids stay valid, so the id is not looked up.
    const researchQuestion = strOrNull(root, 'researchQuestion', 'export');
    if (researchQuestion !== null && !QUESTION_ID.test(researchQuestion)) {
      throw new Invalid('invalid_records', 'researchQuestion');
    }

    unique(sessions.map((s) => s.id), 'sessions');
    unique(lifestyleLogs.map((l) => l.localDate), 'lifestyleLogs');
    unique(baselineEvents.map((e) => e.id), 'baselineEvents');
    unique(experiments.map((e) => e.id), 'experiments');
    unique(experimentDays.map((d) => `${d.experimentId}|${d.date}`), 'experimentDays');
    unique(runChecks.map((c) => c.batteryId), 'runChecks');
    const experimentIds = new Set(experiments.map((e) => e.id));
    experimentDays.forEach((d, i) => {
      if (!experimentIds.has(d.experimentId)) throw new Invalid('invalid_records', `experimentDays[${i}]: unknown experiment`);
    });

    const data: RestoreData = {
      exportedAtUtc: typeof root.exportedAtUtc === 'string' ? root.exportedAtUtc : null,
      profile: profile(root.profile),
      researchQuestion,
      sessions,
      lifestyleLogs,
      baselineEvents,
      experiments,
      experimentDays,
      runChecks,
    };
    if (sessions.length === 0 && lifestyleLogs.length === 0 && experiments.length === 0 && !data.profile) {
      return { ok: false, error: 'empty' };
    }
    const dates = [...sessions.map((s) => s.localDate), ...lifestyleLogs.map((l) => l.localDate)].sort();
    return {
      ok: true,
      data,
      summary: {
        exportedAtUtc: data.exportedAtUtc,
        sessions: sessions.length,
        testDays: new Set(sessions.map((s) => s.localDate)).size,
        logDays: lifestyleLogs.length,
        experiments: experiments.length,
        firstDate: dates[0] ?? null,
        lastDate: dates[dates.length - 1] ?? null,
        consentSkipped: Array.isArray(root.consentRecords) ? root.consentRecords.length : 0,
      },
    };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.code, detail: e.detail };
    throw e;
  }
}
