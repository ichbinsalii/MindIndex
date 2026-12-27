import type { TimingReport } from '../assessment-engine/types';

/**
 * Summarise animation-frame intervals collected during a task into a timing-quality report.
 * Thresholds are engineering assumptions (see docs/SCORING_SPEC.md), not validated limits.
 */
const FRAME_THRESHOLDS = {
  /** A frame is "long" when it exceeds this multiple of the median interval. */
  longFrameMultiple: 2,
  goodMaxLongRatio: 0.05,
  fairMaxLongRatio: 0.15,
  /** Need at least this many intervals to judge; otherwise quality is 'fair' (unknown). */
  minIntervals: 30,
};

function quantile(sorted: number[], p: number): number {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (idx - lo);
}

export function computeTimingReport(intervalsMs: readonly number[], clock: string): TimingReport {
  const xs = intervalsMs.filter((x) => Number.isFinite(x) && x > 0 && x < 5000).sort((a, b) => a - b);
  if (xs.length < FRAME_THRESHOLDS.minIntervals) {
    return { clock, frameIntervalMedianMs: null, frameIntervalP95Ms: null, longFrameRatio: null, quality: 'fair' };
  }
  const median = quantile(xs, 0.5);
  const p95 = quantile(xs, 0.95);
  const long = xs.filter((x) => x > median * FRAME_THRESHOLDS.longFrameMultiple).length / xs.length;
  const quality =
    long <= FRAME_THRESHOLDS.goodMaxLongRatio ? 'good' : long <= FRAME_THRESHOLDS.fairMaxLongRatio ? 'fair' : 'poor';
  return {
    clock,
    frameIntervalMedianMs: Math.round(median * 100) / 100,
    frameIntervalP95Ms: Math.round(p95 * 100) / 100,
    longFrameRatio: Math.round(long * 1000) / 1000,
    quality,
  };
}

/**
 * Largest distance between the noted onset and the frame that holds the stimulus (D-080). The limit is
 * the one the timing diagnosis had fixed before its data (docs/release/RT_TIMING_DIAGNOSIS.md §3).
 */
const ONSET_FRAME_LIMIT_MS = 20;

/** Is the noted onset unusable, judged by the frame that Android reports? No report counts as unusable. */
export function onsetOffFrame(drawnMs: number | null, onsetMs: number): boolean {
  return drawnMs === null || !(Math.abs(drawnMs - onsetMs) <= ONSET_FRAME_LIMIT_MS);
}

/**
 * Was there a long frame within one frame of `atMs`?  `frames` are [timestamp, interval] pairs.
 * Used to flag individual trials whose onset may have been delayed by jank.
 */
export function longFrameNear(
  frames: readonly (readonly [number, number])[],
  atMs: number,
  medianMs: number,
): boolean {
  const window = Math.max(medianMs, 8) * 1.5;
  for (let i = frames.length - 1; i >= 0; i--) {
    const [ts, interval] = frames[i]!;
    if (ts < atMs - window - interval) break;
    if (Math.abs(ts - atMs) <= window + interval && interval > medianMs * FRAME_THRESHOLDS.longFrameMultiple) return true;
  }
  return false;
}
