/**
 * Personal baseline: a frozen reference built from the user's own early valid
 * sessions, plus a separate rolling window of recent performance.
 *
 * Every number in DEFAULT_BASELINE_CONFIG is an initial engineering assumption
 * (the directive asks for ~7–14 sessions), NOT a validated threshold.
 */
import { hashStringToSeed, median, scaledMad, theilSenSlope } from '@/core/statistics';
import { isValidLocalDate, parseUtc } from './dates';
import { SCORING_VERSION, type SessionQuality } from './task-scoring';

export interface BaselinePoint {
  sessionId: string;
  startedAtUtc: string;
  /** User-local calendar date (YYYY-MM-DD) at session start. */
  localDate: string;
  /** Primary metric value of the session. */
  value: number;
  installId: string;
  quality: SessionQuality;
}

export interface BaselineConfig {
  /** First N usable day-sessions excluded from the reference (familiarisation / early practice effect). */
  familiarizationSessions: number;
  /**
   * Upper bound for familiarisation after learning-trend extension (§6.1 of SCORING_SPEC).
   * Equal to `familiarizationSessions` disables the extension.
   */
  maxFamiliarizationSessions: number;
  /**
   * Improvement across a full reference, in reference-scale units, at which the
   * learning curve counts as not yet flat (the reference then slides forward by one).
   */
  practiceTrendThreshold: number;
  /** Minimum reference sessions before any baseline (and therefore any score) is shown. */
  minSessions: number;
  /** Reference size at which the baseline is frozen ('established'). */
  referenceSessions: number;
  /** Number of most recent day-sessions in the rolling window. */
  rollingWindow: number;
  /** ISO instant of an explicit recalibration; only sessions strictly after it are used. */
  recalibratedAfterUtc?: string;
}

export const DEFAULT_BASELINE_CONFIG: Readonly<BaselineConfig> = Object.freeze({
  familiarizationSessions: 1,
  maxFamiliarizationSessions: 6,
  practiceTrendThreshold: 1,
  minSessions: 7,
  referenceSessions: 14,
  rollingWindow: 7,
});

export type MinScaleFn = (median: number) => number;

/**
 * Generic fallback floor used only when a caller does not pass a task-specific
 * one (prefer `computeTaskBaseline`). Guarantees scale > 0 so z is finite.
 */
const FALLBACK_MIN_SCALE: MinScaleFn = (m) => Math.max(1e-6, 0.01 * Math.abs(m));

export interface BaselineReference {
  median: number;
  /** max(scaled MAD, task minScale(median)); always > 0. */
  scale: number;
  n: number;
  sessionIds: string[];
  firstUtc: string;
  lastUtc: string;
}

interface CalibratingBaseline {
  status: 'calibrating';
  /** Usable first-of-day sessions so far (familiarisation sessions included). */
  validSessions: number;
  /** familiarizationSessions + minSessions. */
  required: number;
  remaining: number;
  config: BaselineConfig;
}

/**
 * - `none`: no improving trend across the reference (or not checked yet: reference not full).
 * - `settling`: results were still improving with practice; the reference moved forward and is
 *   provisional until a full reference without that trend exists.
 * - `persisting`: the familiarisation cap was reached while the trend was still present; the
 *   reference was frozen anyway and later scores may partly reflect continued practice.
 */
type LearningTrend = 'none' | 'settling' | 'persisting';

export interface ActiveBaseline {
  status: 'provisional' | 'established';
  reference: BaselineReference;
  /** Familiarisation sessions actually excluded (≥ config.familiarizationSessions). */
  familiarizationUsed: number;
  learningTrend: LearningTrend;
  rolling: { median: number; n: number } | null;
  /** Theil–Sen slope of the reference values per session; null if reference n < 5. */
  practiceSlopePerSession: number | null;
  /** Latest session's installId is not (one of) the most frequent installId(s) in the reference. */
  deviceChanged: boolean;
  config: BaselineConfig;
}

export type BaselineResult = CalibratingBaseline | ActiveBaseline;

interface ParsedPoint extends BaselinePoint {
  t: number;
}

function sanitizeConfig(cfg: BaselineConfig): BaselineConfig {
  const nonNegInt = (v: number, d: number) => (Number.isInteger(v) && v >= 0 ? v : d);
  const posInt = (v: number, d: number) => (Number.isInteger(v) && v >= 1 ? v : d);
  const minSessions = posInt(cfg.minSessions, DEFAULT_BASELINE_CONFIG.minSessions);
  const fam = nonNegInt(cfg.familiarizationSessions, DEFAULT_BASELINE_CONFIG.familiarizationSessions);
  const out: BaselineConfig = {
    familiarizationSessions: fam,
    maxFamiliarizationSessions: Math.max(
      fam,
      nonNegInt(cfg.maxFamiliarizationSessions, DEFAULT_BASELINE_CONFIG.maxFamiliarizationSessions),
    ),
    practiceTrendThreshold:
      Number.isFinite(cfg.practiceTrendThreshold) && cfg.practiceTrendThreshold > 0
        ? cfg.practiceTrendThreshold
        : DEFAULT_BASELINE_CONFIG.practiceTrendThreshold,
    minSessions,
    // A reference smaller than the minimum would never be shown; keep them consistent.
    referenceSessions: Math.max(
      minSessions,
      posInt(cfg.referenceSessions, DEFAULT_BASELINE_CONFIG.referenceSessions),
    ),
    rollingWindow: posInt(cfg.rollingWindow, DEFAULT_BASELINE_CONFIG.rollingWindow),
  };
  if (cfg.recalibratedAfterUtc !== undefined) out.recalibratedAfterUtc = cfg.recalibratedAfterUtc;
  return out;
}

/**
 * Keeps, for each localDate, only the chronologically first session that is
 * not invalid and has a finite value. Re-testing later the same day can
 * therefore never replace a weaker result — this removes the incentive to
 * repeat tests until a "good" number appears (anti-cherry-picking and
 * anti-compulsive). Output is sorted by start time (ties: sessionId).
 */
export function firstSessionPerDay<T extends Omit<BaselinePoint, 'installId'>>(
  points: readonly T[],
): (T & { t: number })[] {
  const parsed: (T & { t: number })[] = [];
  for (const p of points) {
    if (p.quality === 'invalid' || !Number.isFinite(p.value)) continue;
    if (!isValidLocalDate(p.localDate)) continue;
    const t = parseUtc(p.startedAtUtc);
    if (t === null) continue;
    parsed.push({ ...p, t });
  }
  parsed.sort((a, b) => a.t - b.t || (a.sessionId < b.sessionId ? -1 : a.sessionId > b.sessionId ? 1 : 0));
  const seen = new Set<string>();
  const out: (T & { t: number })[] = [];
  for (const p of parsed) {
    if (seen.has(p.localDate)) continue;
    seen.add(p.localDate);
    out.push(p);
  }
  return out;
}

/**
 * Builds the baseline from points of ONE assessmentId + variant + run length. Callers must
 * exclude demo data and invalid sessions; 'limited' points may be passed —
 * they are excluded from the reference but included in the rolling window.
 */
function referenceScale(values: readonly number[], minScale: MinScaleFn): { med: number; scale: number } {
  const med = median(values) as number;
  const smad = scaledMad(values) ?? 0;
  const floor = minScale(med);
  return { med, scale: Math.max(smad, Number.isFinite(floor) && floor > 0 ? floor : FALLBACK_MIN_SCALE(med)) };
}

/**
 * Improvement across the reference in reference-scale units: Theil–Sen slope per session,
 * signed so that positive = getting better, times the number of steps (n − 1).
 */
export function practiceDrift(values: readonly number[], scale: number, higherIsBetter: boolean): number | null {
  if (values.length < 2 || !(scale > 0)) return null;
  const slope = theilSenSlope(values);
  if (slope === null) return null;
  return ((higherIsBetter ? slope : -slope) * (values.length - 1)) / scale;
}

/** A full reference is frozen; a smaller one still changes with every new session. */
export function isEstablishedReference(
  reference: Pick<BaselineReference, 'n'>,
  cfg: BaselineConfig = DEFAULT_BASELINE_CONFIG,
): boolean {
  return reference.n >= sanitizeConfig(cfg).referenceSessions;
}

/** Only sessions strictly after this instant count. */
function recalibrationCut(config: BaselineConfig): number {
  if (config.recalibratedAfterUtc === undefined) return -Infinity;
  // An unparseable recalibration instant must not silently fall back to the
  // old history; treat it as "recalibrated at the end of time" (nothing yet).
  return parseUtc(config.recalibratedAfterUtc) ?? Infinity;
}

/**
 * The reference is the FIRST `referenceSessions` usable sessions after
 * familiarisation. Later sessions never enter it, so long-term change stays
 * visible instead of being absorbed by a drifting baseline.
 *
 * Learning-trend extension: once a candidate reference is full, an improving
 * trend across it of ≥ practiceTrendThreshold scale units means the learning
 * curve has not flattened yet; its earliest session becomes familiarisation and
 * the window moves forward by one. No value is ever adjusted (no "practice
 * correction"); only which sessions form the reference changes. Each decision
 * depends only on a full, fixed window, so a frozen reference never changes later.
 */
function referenceWindow(
  usable: readonly ParsedPoint[],
  config: BaselineConfig,
  minScale: MinScaleFn,
  higherIsBetter: boolean | undefined,
): { fam: number; learningTrend: LearningTrend; refPoints: ParsedPoint[] } {
  let fam = config.familiarizationSessions;
  let learningTrend: LearningTrend = 'none';
  let refPoints = usable.slice(fam, fam + config.referenceSessions);
  if (higherIsBetter !== undefined) {
    while (refPoints.length === config.referenceSessions) {
      const values = refPoints.map((p) => p.value);
      const drift = practiceDrift(values, referenceScale(values, minScale).scale, higherIsBetter);
      if (drift === null || drift < config.practiceTrendThreshold) {
        learningTrend = 'none';
        break;
      }
      if (fam >= config.maxFamiliarizationSessions) {
        learningTrend = 'persisting';
        break;
      }
      fam += 1;
      learningTrend = 'settling';
      refPoints = usable.slice(fam, fam + config.referenceSessions);
    }
  }
  return { fam, learningTrend, refPoints };
}

function toReference(refPoints: readonly ParsedPoint[], minScale: MinScaleFn): BaselineReference {
  const { med, scale } = referenceScale(refPoints.map((p) => p.value), minScale);
  const first = refPoints[0] as ParsedPoint;
  const last = refPoints[refPoints.length - 1] as ParsedPoint;
  return {
    median: med,
    scale,
    n: refPoints.length,
    sessionIds: refPoints.map((p) => p.sessionId),
    firstUtc: first.startedAtUtc,
    lastUtc: last.startedAtUtc,
  };
}

/**
 * For each day (first session per day, in time order): the reference built only from earlier
 * local days, or null while calibrating. Same result as `computeBaseline` on those earlier days,
 * in one pass: an established reference is reused, because later days cannot change it.
 */
export function referencesBeforeEachDay(
  points: readonly BaselinePoint[],
  cfg: BaselineConfig = DEFAULT_BASELINE_CONFIG,
  minScale: MinScaleFn = FALLBACK_MIN_SCALE,
  higherIsBetter?: boolean,
): (BaselineReference | null)[] {
  const daily: ParsedPoint[] = firstSessionPerDay(points);
  // Travel across the date line can give a later session an earlier local date. The earlier days
  // are then not simply the ones before it in the list, so each day is worked out on its own.
  if (daily.some((p, i) => i > 0 && p.localDate < (daily[i - 1] as ParsedPoint).localDate)) {
    return daily.map((p) => {
      const b = computeBaseline(daily.filter((q) => q.localDate < p.localDate), cfg, minScale, higherIsBetter);
      return b.status === 'calibrating' ? null : b.reference;
    });
  }
  const config = sanitizeConfig(cfg);
  const cut = recalibrationCut(config);
  const usable: ParsedPoint[] = [];
  let reference: BaselineReference | null = null;
  let established = false;
  return daily.map((p) => {
    const before = reference;
    if (!established && p.quality === 'usable' && p.t > cut) {
      usable.push(p);
      const { refPoints } = referenceWindow(usable, config, minScale, higherIsBetter);
      reference = refPoints.length < config.minSessions ? null : toReference(refPoints, minScale);
      established = refPoints.length === config.referenceSessions;
    }
    return before;
  });
}

/**
 * `higherIsBetter` enables the learning-trend extension (SCORING_SPEC §6.1); without it the
 * familiarisation length is fixed at `familiarizationSessions`.
 */
export function computeBaseline(
  points: readonly BaselinePoint[],
  cfg: BaselineConfig = DEFAULT_BASELINE_CONFIG,
  minScale: MinScaleFn = FALLBACK_MIN_SCALE,
  higherIsBetter?: boolean,
): BaselineResult {
  const config = sanitizeConfig(cfg);
  let daily: ParsedPoint[] = firstSessionPerDay(points);

  const cut = recalibrationCut(config);
  daily = daily.filter((p) => p.t > cut);

  const usable = daily.filter((p) => p.quality === 'usable');
  const required = config.familiarizationSessions + config.minSessions;
  const { fam, learningTrend, refPoints } = referenceWindow(usable, config, minScale, higherIsBetter);

  if (refPoints.length < config.minSessions) {
    return {
      status: 'calibrating',
      validSessions: usable.length,
      required,
      remaining: Math.max(0, required - usable.length),
      config,
    };
  }

  const recent = daily.slice(-config.rollingWindow);
  const rollingMedian = median(recent.map((p) => p.value));
  const rolling = rollingMedian === null ? null : { median: rollingMedian, n: recent.length };

  const installCounts = new Map<string, number>();
  for (const p of refPoints) installCounts.set(p.installId, (installCounts.get(p.installId) ?? 0) + 1);
  const maxCount = Math.max(...installCounts.values());
  const latest = daily[daily.length - 1];
  const deviceChanged = latest !== undefined && (installCounts.get(latest.installId) ?? 0) < maxCount;

  return {
    status: isEstablishedReference({ n: refPoints.length }, config) ? 'established' : 'provisional',
    familiarizationUsed: fam,
    learningTrend,
    reference: toReference(refPoints, minScale),
    rolling,
    practiceSlopePerSession: refPoints.length >= 5 ? theilSenSlope(refPoints.map((p) => p.value)) : null,
    deviceChanged,
    config,
  };
}

/**
 * Stable identifier of a baseline's inputs: reference session ids + config +
 * SCORING_VERSION. Store it with each score so a displayed score can always be
 * traced to the exact baseline it was computed against.
 */
export function baselineFingerprint(result: BaselineResult): string {
  const c = result.config;
  const parts = [
    SCORING_VERSION,
    result.status,
    `fam=${c.familiarizationSessions}`,
    `famMax=${c.maxFamiliarizationSessions}`,
    `trend=${c.practiceTrendThreshold}`,
    result.status === 'calibrating' ? '' : `famUsed=${result.familiarizationUsed}`,
    `min=${c.minSessions}`,
    `ref=${c.referenceSessions}`,
    `roll=${c.rollingWindow}`,
    `recal=${c.recalibratedAfterUtc ?? ''}`,
    result.status === 'calibrating' ? `valid=${result.validSessions}` : result.reference.sessionIds.join(','),
  ];
  const canonical = parts.join('|');
  // Two independent 32-bit FNV-1a passes (forward and reversed) → 64 bits,
  // enough to make accidental collisions within one user's history negligible.
  const h1 = hashStringToSeed(canonical).toString(16).padStart(8, '0');
  const h2 = hashStringToSeed(canonical.split('').reverse().join('')).toString(16).padStart(8, '0');
  return `${SCORING_VERSION}:${h1}${h2}`;
}
