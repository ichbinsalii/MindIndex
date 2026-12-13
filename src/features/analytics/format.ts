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
      return `${formatNumber(v, 1)}/min`;
  }
}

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
      return t(`lifestyle.sleepScale.v${Math.round(v) as 1 | 2 | 3 | 4 | 5}`);
    case 'stress':
    case 'fatigue':
      return t(`lifestyle.scale.v${Math.round(v) as 1 | 2 | 3 | 4 | 5}`);
  }
}

/** Lower-case noun phrase used inside insight sentences ("On days with more {variable}…"). */
export const LIFESTYLE_NOUN: Record<LifestyleVariable, string> = {
  sleepHours: 'sleep',
  sleepQuality: 'reported sleep quality',
  stress: 'reported stress',
  shortVideoMin: 'short-form video',
  longVideoMin: 'long-form video',
  screenTimeMin: 'screen time',
  workHours: 'study or work time',
  activityMin: 'physical activity',
  caffeineCups: 'caffeine',
  fatigue: 'reported mental fatigue',
};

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
} as const satisfies Record<LifestyleVariable, string>;
