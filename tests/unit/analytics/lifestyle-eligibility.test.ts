import {
  eligibleValue,
  hasAnalysisValue,
  hasRecordedValue,
  isActiveVariable,
  isCurrentRating,
} from '@/core/lifestyle/eligibility';
import { formatLegacyRating, formatLifestyle } from '@/features/analytics/format';
import { formatNumber, setLanguage, t } from '@/i18n';
import { ACTIVE_ANALYSIS_KEYS, emptyLog, RATING_KEYS } from '@/types/lifestyle';

describe('lifestyle eligibility', () => {
  it('accepts every current integer rating, including both endpoints', () => {
    for (const key of RATING_KEYS) {
      for (let value = 0; value <= 10; value++) {
        expect(isCurrentRating(value)).toBe(true);
        expect(eligibleValue(key, value)).toBe(value);
      }
      for (const value of [null, undefined, -1, 11, 4.5, NaN, Infinity]) {
        expect(isCurrentRating(value)).toBe(false);
        expect(eligibleValue(key, value)).toBeNull();
      }
    }
    expect(isCurrentRating('5')).toBe(false);
  });

  it('accepts fractional durations independently of the rating scale', () => {
    expect(eligibleValue('sleepHours', 7.5)).toBe(7.5);
    expect(eligibleValue('workHours', 0)).toBe(0);
    expect(eligibleValue('screenTimeMin', 0)).toBe(0);
    expect(eligibleValue('shortVideoMin', Infinity)).toBeNull();
    for (const key of ACTIVE_ANALYSIS_KEYS) expect(isActiveVariable(key)).toBe(true);
    for (const key of ['activityMin', 'caffeineCups', 'longVideoMin', 'legacyRatings', 'other']) {
      expect(isActiveVariable(key)).toBe(false);
    }
  });

  it('distinguishes archive-only activity, current zero and an empty row', () => {
    const row = emptyLog('2026-12-10', '');
    expect(hasRecordedValue(row)).toBe(false);
    expect(hasAnalysisValue(row)).toBe(false);
    row.legacyRatings.focus = 2.75;
    expect(hasRecordedValue(row)).toBe(true);
    expect(hasAnalysisValue(row)).toBe(false);
    row.longVideoMin = 0;
    expect(hasAnalysisValue(row)).toBe(false);
    row.focus = 0;
    expect(hasAnalysisValue(row)).toBe(true);
    expect(row.legacyRatings.focus).toBe(2.75);
  });
});

describe.each(['en', 'tr'] as const)('rating presentation in %s', (language) => {
  it('shows current zero, endpoints and fractional medians numerically', () => {
    setLanguage(language);
    for (const key of RATING_KEYS) {
      expect(formatLifestyle(key, 0)).toBe('0/10');
      expect(formatLifestyle(key, 10)).toBe('10/10');
      expect(formatLifestyle(key, 7.5)).toBe(`${formatNumber(7.5, 1)}/10`);
    }
    expect(formatLegacyRating(2.75)).toBe(t('rhythm.week.legacyRating', { n: '2.75' }));
    expect(formatLegacyRating(4)).toContain('4/5');
  });
});
