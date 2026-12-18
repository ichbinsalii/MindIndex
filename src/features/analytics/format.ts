import type { AssessmentId, DomainId } from '@/core/assessment-engine/types';
import { formatNumber, lower, t } from '@/i18n';
import type { ActiveLifestyleVariable, LifestyleVariable } from '@/types/lifestyle';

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

/**
 * i18n key of the per-locale fragment that opens a finding sentence. English holds a noun
 * ("On days with more {variable}, …"); Turkish holds a whole clause ("Daha uzun uyuduğun
 * günlerde"). The grammar differs by locale, so only the finding builders below may use it.
 */
const LIFESTYLE_NOUN = {
  sleepHours: 'insights.nouns.sleepHours',
  sleepQuality: 'insights.nouns.sleepQuality',
  stress: 'insights.nouns.stress',
  shortVideoMin: 'insights.nouns.shortVideoMin',

  screenTimeMin: 'insights.nouns.screenTimeMin',
  workHours: 'insights.nouns.workHours',

  fatigue: 'insights.nouns.fatigue',
  mood: 'insights.nouns.mood',
  energy: 'insights.nouns.energy',
  focus: 'insights.nouns.focus',
} as const satisfies Record<ActiveLifestyleVariable, string>;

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

type Direction = 'positive' | 'negative';

/** "On days with more {variable}, your {domain} scores tended to be …". Associations only. */
export function domainFindingSentence(variable: ActiveLifestyleVariable, domain: DomainId, direction: Direction): string {
  return t(`insights.pattern.${direction}`, {
    variable: t(LIFESTYLE_NOUN[variable]),
    domain: lower(t(`domains.${domain}`)),
  });
}

/** A finding between two daily-log fields. Sleep duration as the outcome has its own wording. */
export function loggedFindingSentence(
  variable: ActiveLifestyleVariable,
  outcome: ActiveLifestyleVariable,
  direction: Direction,
): string {
  const opening = t(LIFESTYLE_NOUN[variable]);
  return outcome === 'sleepHours'
    ? t(`insights.sleepPattern.${direction}`, { variable: opening })
    : t(`insights.loggedPattern.${direction}`, { variable: opening, outcome: lower(t(`lifestyle.short.${outcome}`)) });
}

/** q is shown with three decimals; a positive value that would round to zero reads "< 0.001". */
export function formatQValue(q: number): string {
  return q > 0 && q < 0.0005 ? `< ${formatNumber(0.001, 3)}` : formatNumber(q, 3);
}
