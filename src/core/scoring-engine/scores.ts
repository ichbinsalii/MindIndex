/**
 * Baseline-relative scores, the experimental composite index and the
 * data-sufficiency state shown to the user.
 */
import type { AssessmentId, DomainId, SessionStatus } from '@/core/assessment-engine/types';
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { clamp, isFiniteNumber, mean, roundTo } from '@/core/statistics';
import {
  computeBaseline,
  referencesBeforeEachDay,
  DEFAULT_BASELINE_CONFIG,
  type BaselineConfig,
  type BaselinePoint,
  type BaselineReference,
  type BaselineResult,
} from './baseline';
import { TASK_SCORING, type SessionQuality } from './task-scoring';

/** Baseline using the task's own primary-metric scale floor. */
export function computeTaskBaseline(
  assessmentId: AssessmentId,
  points: readonly BaselinePoint[],
  cfg: BaselineConfig = DEFAULT_BASELINE_CONFIG,
): BaselineResult {
  const task = TASK_SCORING[assessmentId];
  return computeBaseline(points, cfg, task.minScale, task.higherIsBetter);
}

/** The task's reference before each day (`referencesBeforeEachDay`), with the task's own floor. */
export function taskReferencesBeforeEachDay(
  assessmentId: AssessmentId,
  points: readonly BaselinePoint[],
  cfg: BaselineConfig = DEFAULT_BASELINE_CONFIG,
): (BaselineReference | null)[] {
  const task = TASK_SCORING[assessmentId];
  return referencesBeforeEachDay(points, cfg, task.minScale, task.higherIsBetter);
}

export const Z_CLAMP = 4;
export const BAND_THRESHOLD = 1;

export type RelativeBand = 'above_usual' | 'within_usual' | 'below_usual';

export interface RelativeScore {
  /** Positive = better than own reference baseline, in reference-scale units. Clamped to ±4, 2 dp. */
  z: number;
  band: RelativeBand;
}

/**
 * z = (value − reference median) / reference scale, sign-flipped for
 * lower-is-better metrics so that positive always means "better than usual for
 * you". Clamped to ±4 because beyond that the robust scale is no longer a
 * meaningful ruler and a single extreme session should not dominate a composite.
 * Null for non-finite input or a non-positive scale.
 */
export function relativeScore(
  value: number,
  reference: { median: number; scale: number },
  higherIsBetter: boolean,
): RelativeScore | null {
  if (!isFiniteNumber(value) || !isFiniteNumber(reference.median) || !isFiniteNumber(reference.scale)) {
    return null;
  }
  if (reference.scale <= 0) return null;
  const raw = (value - reference.median) / reference.scale;
  const z = roundTo(clamp(higherIsBetter ? raw : -raw, -Z_CLAMP, Z_CLAMP), 2);
  const band: RelativeBand =
    z >= BAND_THRESHOLD ? 'above_usual' : z <= -BAND_THRESHOLD ? 'below_usual' : 'within_usual';
  return { z, band };
}

export interface CompositeConfig {
  minDomains: number;
}

const DEFAULT_COMPOSITE_CONFIG: Readonly<CompositeConfig> = Object.freeze({ minDomains: 3 });

export const COMPOSITE_MIN = 60;
export const COMPOSITE_MAX = 140;

export type CompositeResult =
  | {
      status: 'insufficient';
      reason: 'too_few_usable_domains';
      domainsUsed: DomainId[];
      required: number;
    }
  | {
      status: 'ok';
      /** Mean of the domain z values (2 dp). */
      zMean: number;
      /**
       * EXPERIMENTAL product-scale index: 100 = your own reference baseline,
       * 10 points ≈ one typical session-to-session variation. It is NOT a
       * percentage, percentile, IQ, or a measure of brain health, and it is
       * never compared with other people.
       */
      index: number;
      domainsUsed: DomainId[];
    };

/**
 * Experimental composite = 100 + 10 · mean(domain z), rounded, clamped to
 * [60, 140]. Only domains with quality 'usable' count ('limited' does not), and
 * no composite is produced with fewer than `minDomains`, so it is never forced
 * from inadequate data. Domain results must remain visible on their own.
 */
export function computeComposite(
  domains: Partial<Record<DomainId, { z: number; quality: SessionQuality }>>,
  cfg: CompositeConfig = DEFAULT_COMPOSITE_CONFIG,
): CompositeResult {
  const required = Number.isInteger(cfg.minDomains) && cfg.minDomains >= 1 ? cfg.minDomains : 3;
  const used: DomainId[] = [];
  const zs: number[] = [];
  for (const d of DOMAIN_IDS) {
    const e = domains[d];
    if (e && e.quality === 'usable' && isFiniteNumber(e.z)) {
      used.push(d);
      // Inputs should already be clamped; clamp again so a caller cannot
      // inflate the composite with an unclamped z.
      zs.push(clamp(e.z, -Z_CLAMP, Z_CLAMP));
    }
  }
  if (used.length < required) {
    return { status: 'insufficient', reason: 'too_few_usable_domains', domainsUsed: used, required };
  }
  const zMean = mean(zs) as number;
  const index = clamp(Math.round(100 + 10 * zMean), COMPOSITE_MIN, COMPOSITE_MAX);
  return { status: 'ok', zMean: roundTo(zMean, 2), index, domainsUsed: used };
}

export type DataState = 'calibrating' | 'insufficient_data' | 'limited' | 'usable' | 'interrupted';

export interface DataStateInput {
  /** Status of the session being displayed; null when there is no session. */
  sessionStatus: SessionStatus | null;
  /** Quality from computeSessionMetrics; null when there is no session. */
  quality: SessionQuality | null;
  /** Baseline status for the task/variant; null when no baseline was computed. */
  baselineStatus: BaselineResult['status'] | null;
}

/**
 * Data-sufficiency state, evaluated in this order (first match wins):
 * 1. session interrupted            → 'interrupted' (never penalised, just not scored)
 * 2. baseline missing / calibrating → 'calibrating' ("Establishing your baseline")
 * 3. no session, non-completed, or quality 'invalid' → 'insufficient_data'
 * 4. quality 'limited' or baseline 'provisional'     → 'limited'
 * 5. otherwise                                        → 'usable'
 */
export function dataState(input: DataStateInput): DataState {
  if (input.sessionStatus === 'interrupted') return 'interrupted';
  if (input.baselineStatus === null || input.baselineStatus === 'calibrating') return 'calibrating';
  if (input.sessionStatus !== 'completed' || input.quality === null || input.quality === 'invalid') {
    return 'insufficient_data';
  }
  if (input.quality === 'limited' || input.baselineStatus === 'provisional') return 'limited';
  return 'usable';
}
