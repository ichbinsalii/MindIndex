import { formatNumber, t } from '@/i18n';
import type { ActiveLifestyleVariable } from '@/types/lifestyle';

import { zToPoints } from './dayComparisons';
import { formatLifestyle } from './format';

/** Text formatting for the descriptive day comparisons (SCORING_SPEC §9.10). Pure: no React. */

const MINUS = '\u2212';

/** Points relative to the person's own baseline, with an explicit sign. */
export function formatPoints(z: number, unit = false): string {
  const points = zToPoints(z);
  const sign = points > 0 ? '+' : points < 0 ? MINUS : '';
  return t(unit ? 'compare.pointsUnit' : 'compare.points', { sign, n: formatNumber(Math.abs(points), 0) });
}

const RATINGS: readonly ActiveLifestyleVariable[] = ['sleepQuality', 'stress', 'fatigue', 'focus', 'energy', 'mood'];

/** A difference of medians in the outcome's own unit, signed. Ratings read "on the 0–10 scale". */
export function formatDifference(outcome: ComparisonOutcome, value: number): string {
  if (outcome.kind === 'task') return formatPoints(value, true);
  const sign = value > 0 ? '+' : value < 0 ? MINUS : '';
  if (RATINGS.includes(outcome.variable)) {
    return t('compare.ratingDifference', { sign, n: formatNumber(Math.abs(value), Number.isInteger(value) ? 0 : 1) });
  }
  return `${sign}${formatLifestyle(outcome.variable, Math.abs(value))}`;
}

export type ComparisonOutcome =
  | { kind: 'task'; label: string }
  | { kind: 'log'; label: string; variable: ActiveLifestyleVariable };

export function bandLabels(variable: ActiveLifestyleVariable): { low: string; high: string } {
  switch (variable) {
    case 'sleepHours':
    case 'screenTimeMin':
    case 'shortVideoMin':
    case 'workHours':
      return { low: t(`compare.band.${variable}.low`), high: t(`compare.band.${variable}.high`) };
    default:
      return { low: t('compare.band.rating.low'), high: t('compare.band.rating.high') };
  }
}

export function valueFormatter(outcome: ComparisonOutcome): (v: number) => string {
  return outcome.kind === 'task' ? (z) => formatPoints(z) : (v) => formatLifestyle(outcome.variable, v);
}

