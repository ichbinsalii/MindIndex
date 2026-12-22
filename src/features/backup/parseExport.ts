import type { AssessmentId, DeviceInfo, TrialFlag, TrialOutcome, TrialRecord } from '@/core/assessment-engine/types';
import type { Adherence, ExperimentRecord } from '@/core/experiments';
import { checkConsistency } from '@/core/scoring-engine';
import { isValidLocalDate, parseUtc } from '@/core/scoring-engine/dates';
import { STORED_QUESTION_IDS } from '@/features/research/questions';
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
 * - Ids must be unique and experiment days must belong to an experiment in the file.
 * - Every session is consistency-checked here, before anything is replaced (P0-4,
 *   docs/PHASE5_P0-4_PROVENANCE.md §1, §4). A structurally invalid session rejects the file
 *   (`invalid_records`), and a value outside a closed set this version knows (task, mode, status,
 *   quality, trial outcome, flag, timing quality, …) rejects it as `unsupported_records` (D-060
 *   R1.5); a session whose stored outcome does not follow from its trials rejects it
 *   (`inconsistent_records`). A structurally valid session of a version without a matching scorer
 *   is accepted and labelled `not_verifiable`. Labels in the file are never read: provenance is
 *   `restored` and consistency is computed on this device.
 * - Fields consistency does not cover are checked too (F-05, F-06; SEC-1): the personal question
 *   must be an id the app has stored; session start/end and recalibration instants must be
 *   ISO-8601 with an explicit zone (what `parseUtc` reads); local dates must exist on the
 *   calendar; `localHour` is an integer 0–23, `utcOffsetMin` an integer −840…840; the device
 *   object has the `DeviceInfo` shape. Every app version wrote these forms, so valid historical
 *   backups are unaffected. `restoreDataProblem` repeats these checks for direct restore calls.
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
  /** Sessions kept but not consistency-checked (no matching scorer); excluded from the baseline. */
  notVerifiable: number;
}

export type ParseError =
  | 'too_large'
  | 'not_json'
  | 'wrong_format'
  | 'newer_version'
  | 'demo_records'
  | 'invalid_records'
  | 'unsupported_records'
  | 'inconsistent_records'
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

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TASKS: readonly AssessmentId[] = ['reaction_time', 'sustained_attention', 'working_memory_nback', 'symbol_match'];
// Records keyed by the union types, so adding a member to a type without listing it here fails to compile.
const OUTCOMES = Object.keys({
  hit: 1, miss: 1, correct_rejection: 1, false_alarm: 1, false_start: 1, correct: 1, incorrect: 1,
} satisfies Record<TrialOutcome, 1>) as TrialOutcome[];
const FLAGS = Object.keys({ interrupted: 1, timing_unstable: 1, anticipation: 1 } satisfies Record<TrialFlag, 1>) as TrialFlag[];
const TIMING_QUALITIES = ['good', 'fair', 'poor'] as const;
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
  if (!DATE.test(v) || !isValidLocalDate(v)) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
/**
 * An instant scoring can read (`parseUtc`), in UTC with `Z`, the only form any build has written
 * (`toISOString()`). An offset form would parse, but same-day ordering compares these strings as
 * text (`buildAnalytics`, SQL `ORDER BY`), so it could pick the wrong first session of a day.
 */
function instant(o: Obj, k: string, at: string): string {
  const v = str(o, k, at);
  if (!v.endsWith('Z') || parseUtc(v) === null) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
function instantOrNull(o: Obj, k: string, at: string): string | null {
  return o[k] === null || o[k] === undefined ? null : instant(o, k, at);
}
function int(o: Obj, k: string, at: string, min: number, max: number): number {
  const v = num(o, k, at);
  if (!Number.isInteger(v) || v < min || v > max) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
/** Optional free-form device string (OS version, model): null or at most 200 characters. */
function label(o: Obj, k: string, at: string): string | null {
  const v = o[k];
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string' || v.length > 200) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
function device(v: unknown, at: string): DeviceInfo {
  const o = obj(v, at);
  // Only the known fields are kept: device metadata is context, never a measurement.
  return {
    platform: oneOf(o, 'platform', ['ios', 'android', 'web', 'unknown'] as const, at),
    osVersion: label(o, 'osVersion', at),
    model: label(o, 'model', at),
    deviceClass: oneOf(o, 'deviceClass', ['phone', 'tablet', 'desktop', 'unknown'] as const, at),
    installId: str(o, 'installId', at),
  };
}
function questionId(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  return closed(v, STORED_QUESTION_IDS, 'researchQuestion');
}
function num(o: Obj, k: string, at: string): number {
  const v = o[k];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
function numOrNull(o: Obj, k: string, at: string, min = -Infinity, max = Infinity): number | null {
  if (o[k] === null || o[k] === undefined) return null;
  const v = num(o, k, at);
  if (v < min || v > max) throw new Invalid('invalid_records', `${at}.${k}`);
  return v;
}
/**
 * A value from a closed set (D-060 R1.5). A non-empty string outside the set is of the expected
 * type but not one this version can read (`unsupported_records`). That is not evidence the file
 * came from a newer MindIndex version: it may equally have been edited or made elsewhere. Any
 * other type is `invalid_records`. Either way the whole file is rejected before anything changes.
 */
function closed<T extends string>(v: unknown, allowed: readonly T[], at: string): T {
  if (typeof v !== 'string' || v.length === 0 || v.length > 10_000) throw new Invalid('invalid_records', at);
  if (!(allowed as readonly string[]).includes(v)) throw new Invalid('unsupported_records', at);
  return v as T;
}
function oneOf<T extends string>(o: Obj, k: string, allowed: readonly T[], at: string): T {
  return closed(o[k], allowed, `${at}.${k}`);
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
  if (!Array.isArray(o.flags)) throw new Invalid('invalid_records', `${at}.flags`);
  const flags = o.flags.map((f, i) => closed(f, FLAGS, `${at}.flags[${i}]`));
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
    flags,
  };
}

function session(v: unknown, at: string): ImportSession {
  const o = obj(v, at);
  personal(o, at);
  const trials = list(o.trials, `${at}.trials`).map((x, i) => trial(x, `${at}.trials[${i}]`));
  if (new Set(trials.map((x) => x.index)).size !== trials.length) throw new Invalid('invalid_records', `${at}.trials: duplicate index`);
  if (!Array.isArray(o.invalidReasons)) throw new Invalid('invalid_records', `${at}.invalidReasons`);
  const metrics = obj(o.metrics, `${at}.metrics`);
  for (const [k, m] of Object.entries(metrics)) {
    if (typeof m !== 'number' || !Number.isFinite(m)) throw new Invalid('invalid_records', `${at}.metrics.${k}`);
  }
  const timeLimit = numOrNull(o, 'timeLimitMs', at, 0);
  const timing = obj(o.timing, `${at}.timing`);
  oneOf(timing, 'quality', TIMING_QUALITIES, `${at}.timing`);
  const s: ImportSession = {
    id: str(o, 'id', at),
    assessmentId: oneOf(o, 'assessmentId', TASKS, at),
    assessmentVersion: str(o, 'assessmentVersion', at),
    variant: str(o, 'variant', at),
    mode: oneOf(o, 'mode', ['daily', 'full', 'single'] as const, at),
    batteryId: strOrNull(o, 'batteryId', at),
    seed: num(o, 'seed', at),
    ...sessionContext(o, at),
    status: oneOf(o, 'status', ['completed', 'interrupted', 'invalid', 'abandoned'] as const, at),
    invalidReasons: o.invalidReasons as string[],
    interruptionCount: num(o, 'interruptionCount', at),
    timing: timing as unknown as ImportSession['timing'],
    metrics: metrics as ImportSession['metrics'],
    quality: oneOf(o, 'quality', ['usable', 'limited', 'invalid'] as const, at),
    // Historical scoring versions are kept as they were; results are recomputed on read.
    scoringVersion: str(o, 'scoringVersion', at),
    timeLimitMs: timeLimit,
    isDemo: false,
    trials,
  };
  const check = checkConsistency(s);
  if (check.reason === 'malformed') throw new Invalid('invalid_records', `${at}: ${check.detail}`);
  if (check.state === 'inconsistent') throw new Invalid('inconsistent_records', `${at}: ${check.detail}`);
  return { ...s, provenance: 'restored', consistency: check.state, consistencyReason: check.reason };
}

/** Session fields the consistency check does not cover (F-06). */
function sessionContext(o: Obj, at: string) {
  return {
    startedAtUtc: instant(o, 'startedAtUtc', at),
    endedAtUtc: instantOrNull(o, 'endedAtUtc', at),
    localDate: date(o, 'localDate', at),
    utcOffsetMin: int(o, 'utcOffsetMin', at, -840, 840),
    localHour: int(o, 'localHour', at, 0, 23),
    device: device(o.device, `${at}.device`),
  };
}

function baselineEvent(v: unknown, at: string): BaselineEvent {
  const o = obj(v, at);
  return { id: str(o, 'id', at), kind: oneOf(o, 'kind', ['recalibration'] as const, at), atUtc: instant(o, 'atUtc', at), note: strOrNull(o, 'note', at) };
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
    updatedAtUtc: str(o, 'updatedAtUtc', at),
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
    createdAtUtc: str(o, 'createdAtUtc', at),
    endedAtUtc: strOrNull(o, 'endedAtUtc', at),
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
  const updated = typeof o.updated_at_utc === 'string' ? str(o, 'updated_at_utc', at) : str(o, 'updatedAtUtc', at);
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
    createdAtUtc: str(o, 'createdAtUtc', at),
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
    createdAtUtc: str(o, 'createdAtUtc', 'profile'),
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
    const baselineEvents = list(root.baselineEvents, 'baselineEvents').map((x, i) => baselineEvent(x, `baselineEvents[${i}]`));
    const experiments = list(root.experiments, 'experiments').map((x, i) => experiment(x, `experiments[${i}]`));
    const experimentDays = list(root.experimentDays, 'experimentDays').map((x, i) => experimentDay(x, `experimentDays[${i}]`));
    const runChecks = list(root.runChecks, 'runChecks').map((x, i) => runCheck(x, `runChecks[${i}]`));
    const researchQuestion = questionId(root.researchQuestion);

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
        notVerifiable: sessions.filter((x) => x.consistency === 'not_verifiable').length,
      },
    };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.code, detail: e.detail };
    throw e;
  }
}

/**
 * For callers that build `RestoreData` without `parseExport` (restore re-checks whatever produced
 * the data): the first field that `parseExport` would reject among those consistency does not
 * cover (question id, session context, recalibration instants), or null when all pass.
 */
export function restoreDataProblem(data: RestoreData): string | null {
  try {
    questionId(data.researchQuestion);
    data.sessions.forEach((s, i) => sessionContext(s as unknown as Obj, `sessions[${i}]`));
    data.baselineEvents.forEach((e, i) => baselineEvent(e, `baselineEvents[${i}]`));
    return null;
  } catch (e) {
    if (e instanceof Invalid) return e.detail;
    throw e;
  }
}
