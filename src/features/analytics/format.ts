import { formatNumber, t } from '@/i18n';
import type { LifestyleVariable } from '@/types/lifestyle';

/** Historical ratings retain their original precision and explicit scale. */
export function formatLegacyRating(value: number): string {
  return t('rhythm.week.legacyRating', { n: String(value) });
}

/** Current ratings and their medians use the numeric 0–10 scale. */
export function formatLifestyle(variable: LifestyleVariable, v: number): string {
  switch (variable) {
    case 'sleepHours':
    case 'workHours':
      return `${formatNumber(v, 1)} ${t('lifestyle.hoursUnit')}`;
    case 'shortVideoMin':
    case 'longVideoMin':
    case 'screenTimeMin':
    case 'activityMin':
      return v >= 120 && variable === 'screenTimeMin'
        ? `${formatNumber(v / 60, 1)} ${t('lifestyle.hoursUnit')}`
        : `${formatNumber(v, 0)} ${t('lifestyle.minutesUnit')}`;
    case 'caffeineCups':
      return `${formatNumber(v, 1)} ${t('lifestyle.cupsUnit')}`;
    case 'sleepQuality':
    case 'stress':
    case 'fatigue':
    case 'mood':
    case 'energy':
    case 'focus':
      return t('rhythm.week.rating', { n: formatNumber(v, Number.isInteger(v) ? 0 : 1) });
  }
}

/** Includes retired labels for historical display. */
export const LIFESTYLE_LABEL = {
  sleepHours: 'lifestyle.sleepHours',
  sleepQuality: 'lifestyle.sleepQuality',
  stress: 'lifestyle.stress',
  shortVideoMin: 'lifestyle.shortVideo',
  longVideoMin: 'lifestyle.longVideo',
  screenTimeMin: 'lifestyle.screenTime',
  workHours: 'lifestyle.workHours',
  activityMin: 'lifestyle.activity',
  caffeineCups: 'lifestyle.caffeine',
  fatigue: 'lifestyle.fatigue',
  mood: 'lifestyle.mood',
  energy: 'lifestyle.energy',
  focus: 'lifestyle.focus',
} as const satisfies Record<LifestyleVariable, string>;
