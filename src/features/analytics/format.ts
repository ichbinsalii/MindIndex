import type { AssessmentId } from '@/core/assessment-engine/types';
import { formatNumber, t } from '@/i18n';
import type { LifestyleVariable } from '@/types/lifestyle';

export function formatTaskValue(id: AssessmentId, v: number): string {
  switch (id) {
    case 'reaction_time':
      return t('common.ms', { n: formatNumber(v, 0) });
    case 'sustained_attention':
    case 'working_memory_nback':
      return `d′ ${formatNumber(v, 2)}`;
    case 'symbol_match':
      return t('common.perMin', { n: formatNumber(v, 1) });
  }
}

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

/** i18n key of the lower-case noun phrase used inside insight sentences ("On days with more {variable}…"). */
export const LIFESTYLE_NOUN = {
  sleepHours: 'insights.nouns.sleepHours',
  sleepQuality: 'insights.nouns.sleepQuality',
  stress: 'insights.nouns.stress',
  shortVideoMin: 'insights.nouns.shortVideoMin',
  longVideoMin: 'insights.nouns.longVideoMin',
  screenTimeMin: 'insights.nouns.screenTimeMin',
  workHours: 'insights.nouns.workHours',
  activityMin: 'insights.nouns.activityMin',
  caffeineCups: 'insights.nouns.caffeineCups',
  fatigue: 'insights.nouns.fatigue',
  mood: 'insights.nouns.mood',
  energy: 'insights.nouns.energy',
  focus: 'insights.nouns.focus',
} as const satisfies Record<LifestyleVariable, string>;

/** i18n key of each lifestyle variable's label. */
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
