import { formatNumber, t, type TKey } from '@/i18n';

type RatingKey = 'sleepQuality' | 'stress' | 'fatigue' | 'focus' | 'energy' | 'mood';

const ENDPOINTS = {
  sleepQuality: ['lifestyle.endpoints.veryPoor', 'lifestyle.endpoints.excellent'],
  stress: ['lifestyle.endpoints.none', 'lifestyle.endpoints.veryHigh'],
  fatigue: ['lifestyle.endpoints.none', 'lifestyle.endpoints.veryHigh'],
  focus: ['lifestyle.endpoints.notAtAll', 'lifestyle.endpoints.veryWell'],
  energy: ['lifestyle.endpoints.none', 'lifestyle.endpoints.veryHigh'],
  mood: ['lifestyle.endpoints.veryLow', 'lifestyle.endpoints.veryGood'],
} as const satisfies Record<RatingKey, readonly [TKey, TKey]>;

export function ratingControl(key: RatingKey) {
  const [start, end] = ENDPOINTS[key];
  return {
    min: 0,
    max: 10,
    step: 1,
    startLabel: t(start),
    endLabel: t(end),
    format: (value: number) => t('rhythm.week.rating', { n: formatNumber(value, 2) }),
  };
}

/** Preserve the displayed precision of restored values that fall between current steps. */
function formatLogDuration(minutes: number, zeroInMinutes = false) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes - hours * 60;
  const h = t('lifestyle.hoursUnit');
  const m = t('lifestyle.minutesUnit');
  if (minutes === 0) return `${formatNumber(0)} ${zeroInMinutes ? m : h}`;
  if (hours === 0) return `${formatNumber(remainder, 4)} ${m}`;
  if (remainder < 0.000001) return `${formatNumber(hours)} ${h}`;
  return `${formatNumber(hours)} ${h} ${formatNumber(remainder, 4)} ${m}`;
}

export function durationControl(maxHours: number, step: number, zeroInMinutes = false) {
  const format = (minutes: number) => formatLogDuration(minutes, zeroInMinutes);
  return {
    min: 0,
    max: maxHours * 60,
    step,
    startLabel: format(0),
    endLabel: format(maxHours * 60),
    format,
  };
}
