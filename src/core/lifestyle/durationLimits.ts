/**
 * Plausibility limits for the daily log durations (D-041).
 * One day has 24 hours: time awake is 24 h minus last night's sleep. Screen time and study/work
 * may overlap (studying on a laptop counts in both), so their sum is not capped. Short-form video
 * is part of total screen time. All values are minutes; null means not recorded.
 * Limits apply to new input only; stored values outside them are never rewritten.
 */
export const DAY_MINUTES = 24 * 60;

export type DurationField = 'sleep' | 'screen' | 'shortVideo' | 'work';

export type DurationValues = Record<DurationField, number | null>;
/** What sets each end: the fixed ceiling, the 24-hour day, or screen time containing short video. */
export type DurationRange = { min: number; max: number; maxBy: 'ceiling' | 'day' | 'screen'; minBy: 'none' | 'shortVideo' };

/** Fixed per-field ceilings of the log controls. */
export const DURATION_CEILING: Record<DurationField, number> = {
  sleep: 14 * 60,
  screen: 20 * 60,
  shortVideo: 12 * 60,
  work: 16 * 60,
};

const floorTo = (value: number, step: number) => Math.floor(value / step + 1e-9) * step;
const ceilTo = (value: number, step: number) => Math.ceil(value / step - 1e-9) * step;

/**
 * The range a field may take given the other recorded fields, rounded inwards to `step`.
 * `min` never exceeds `max`, even for inconsistent stored data.
 */
export function durationRange(field: DurationField, values: DurationValues, step: number): DurationRange {
  const sleep = values.sleep ?? 0;
  const awake = Math.max(0, DAY_MINUTES - sleep);
  const ceiling = DURATION_CEILING[field];
  let day = Infinity;
  let screen = Infinity;
  let min = 0;
  switch (field) {
    case 'sleep':
      day = DAY_MINUTES - Math.max(values.screen ?? 0, values.work ?? 0, values.shortVideo ?? 0);
      break;
    case 'screen':
      day = awake;
      min = values.shortVideo ?? 0;
      break;
    case 'work':
      day = awake;
      break;
    case 'shortVideo':
      day = awake;
      screen = values.screen ?? Infinity;
      break;
  }
  const max = Math.min(ceiling, day, screen);
  const maxBy = max === ceiling ? 'ceiling' : max === screen ? 'screen' : 'day';
  const upper = Math.max(0, floorTo(max, step));
  const lower = Math.min(upper, Math.max(0, ceilTo(min, step)));
  return { min: lower, max: upper, maxBy, minBy: lower > 0 ? 'shortVideo' : 'none' };
}
