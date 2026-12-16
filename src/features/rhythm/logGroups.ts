import { durationRange, type DurationField, type DurationRange } from '@/core/lifestyle/durationLimits';
import { formatNumber, t } from '@/i18n';
import type { ActiveLifestyleVariable, LifestyleLog } from '@/types/lifestyle';

import { durationControl, ratingControl } from './logControls';

/** The daily log, in the order and groups it is asked (design direction A, D-040). */
export const LOG_GROUPS = [
  { id: 'sleep', keys: ['sleepHours', 'sleepQuality'] },
  { id: 'feel', keys: ['energy', 'mood', 'stress', 'fatigue', 'focus'] },
  { id: 'day', keys: ['screenTimeMin', 'shortVideoMin', 'workHours'] },
] as const satisfies readonly { id: string; keys: readonly ActiveLifestyleVariable[] }[];

export type LogKey = (typeof LOG_GROUPS)[number]['keys'][number];
export const LOG_KEYS: readonly LogKey[] = LOG_GROUPS.flatMap((g) => g.keys);

export type DurationKey = 'sleepHours' | 'screenTimeMin' | 'shortVideoMin' | 'workHours';

export function isDuration(key: LogKey): key is DurationKey {
  return key === 'sleepHours' || key === 'screenTimeMin' || key === 'shortVideoMin' || key === 'workHours';
}

/** Sleep and work are stored in hours; every control works in minutes. */
export function storedInHours(key: LogKey) {
  return key === 'sleepHours' || key === 'workHours';
}

/** Range, step and the resting position shown while the field is empty (rest records nothing). */
export function durationFor(key: DurationKey) {
  switch (key) {
    case 'sleepHours':
      return { ...durationControl(14, 30), rest: 7 * 60 };
    case 'screenTimeMin':
      return { ...durationControl(20, 30), rest: 3 * 60 };
    case 'shortVideoMin':
      return { ...durationControl(12, 15, true), rest: 30 };
    case 'workHours':
      return { ...durationControl(16, 30), rest: 4 * 60 };
  }
}

export function ratingFor(key: Exclude<LogKey, DurationKey>) {
  return ratingControl(key);
}

/** A recorded value in control units (minutes for durations), or null. */
export function controlValue(key: LogKey, log: Pick<LifestyleLog, LogKey>): number | null {
  const raw = log[key];
  if (raw === null) return null;
  return storedInHours(key) ? raw * 60 : raw;
}

export function formatLogValue(key: LogKey, value: number) {
  return isDuration(key) ? durationFor(key).format(value) : ratingFor(key).format(value);
}

const SUMMARY_LIMIT = 3;

/** Up to three recorded values for the Today row, e.g. "Sleep 7 h 30 min · Stress 4 · Energy 7". */
export function logSummary(log: Pick<LifestyleLog, LogKey> | null): string | null {
  if (!log) return null;
  const parts: string[] = [];
  for (const key of LOG_KEYS) {
    const value = controlValue(key, log);
    if (value === null) continue;
    const shown = isDuration(key) ? durationFor(key).format(value) : formatNumber(value, 2);
    parts.push(`${t(`lifestyle.short.${key}`)} ${shown}`);
    if (parts.length === SUMMARY_LIMIT) break;
  }
  return parts.length ? parts.join(' · ') : null;
}

const FIELD: Record<DurationKey, DurationField> = {
  sleepHours: 'sleep',
  screenTimeMin: 'screen',
  shortVideoMin: 'shortVideo',
  workHours: 'work',
};

/** The range a duration may take now, given the other durations in the log (D-041). */
export function durationLimitFor(key: DurationKey, log: Pick<LifestyleLog, LogKey>): DurationRange {
  return durationRange(
    FIELD[key],
    {
      sleep: controlValue('sleepHours', log),
      screen: controlValue('screenTimeMin', log),
      shortVideo: controlValue('shortVideoMin', log),
      work: controlValue('workHours', log),
    },
    durationFor(key).step,
  );
}

/** Why the strip stops early, or null when only the fixed ceiling applies. */
export function durationLimitNote(key: DurationKey, range: DurationRange): string | null {
  const format = durationFor(key).format;
  if (range.minBy === 'shortVideo') return t('lifestyle.limits.screenMin', { value: format(range.min) });
  if (range.maxBy === 'screen') return t('lifestyle.limits.videoMax', { value: format(range.max) });
  if (range.maxBy === 'day') {
    return key === 'sleepHours'
      ? t('lifestyle.limits.sleepMax', { value: format(range.max) })
      : t('lifestyle.limits.awakeMax', { value: format(range.max) });
  }
  return null;
}
