/**
 * Time-of-day context (descriptive only — never changes a score).
 *
 * Performance on speeded tasks varies across the day, so a session taken far from the user's usual
 * testing hour is less comparable with their baseline. This module flags such sessions so the UI
 * can say so; it does not adjust values. See SCORING_SPEC §8.1.
 */

export interface TimeOfDayConfig {
  /** Earlier sessions needed before "usual time" is meaningful. */
  minHistory: number;
  /** Circular distance (hours) from the usual hour at which a session is called unusual. */
  shiftHours: number;
}

export const DEFAULT_TIME_OF_DAY_CONFIG: Readonly<TimeOfDayConfig> = Object.freeze({ minHistory: 5, shiftHours: 4 });

export type TimeOfDayContext =
  | { status: 'insufficient'; n: number; required: number }
  | { status: 'ok'; typicalHour: number; hour: number; distanceHours: number; unusual: boolean; n: number };

/** Circular distance between two clock hours (0–12). */
export function hourDistance(a: number, b: number): number {
  const d = Math.abs((((a - b) % 24) + 24) % 24);
  return Math.min(d, 24 - d);
}

/**
 * Typical hour = the observed hour minimising the summed circular distance to all others
 * (a circular medoid), so 23:00 and 01:00 average to midnight, not noon. Ties → earliest hour.
 */
export function typicalHour(hours: readonly number[]): number | null {
  const hs = hours.filter((h) => Number.isInteger(h) && h >= 0 && h < 24);
  if (hs.length === 0) return null;
  let best = hs[0]!;
  let bestCost = Infinity;
  for (const c of [...new Set(hs)].sort((a, b) => a - b)) {
    const cost = hs.reduce((s, h) => s + hourDistance(h, c), 0);
    if (cost < bestCost) {
      best = c;
      bestCost = cost;
    }
  }
  return best;
}

export function timeOfDayContext(
  historyHours: readonly number[],
  hour: number,
  cfg: TimeOfDayConfig = DEFAULT_TIME_OF_DAY_CONFIG,
): TimeOfDayContext {
  const valid = historyHours.filter((h) => Number.isInteger(h) && h >= 0 && h < 24);
  if (valid.length < cfg.minHistory) return { status: 'insufficient', n: valid.length, required: cfg.minHistory };
  const typical = typicalHour(valid)!;
  const distance = hourDistance(hour, typical);
  return { status: 'ok', typicalHour: typical, hour, distanceHours: distance, unusual: distance >= cfg.shiftHours, n: valid.length };
}
