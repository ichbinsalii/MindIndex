import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { buildReportHtml } from '@/features/report/buildReport';
import { formatDate } from '@/i18n';
import { localDateOf } from '@/utils/time';

/**
 * Around midnight the UTC date and the person's date differ. The instants are built from local
 * clock times, so these tests bite only away from UTC: CI runs all tests in Europe/Istanbul.
 */
const justAfterMidnight = new Date(2026, 5, 10, 1, 0).toISOString();
const justBeforeMidnight = new Date(2026, 5, 10, 23, 30).toISOString();

describe('dates shown for an instant', () => {
  it.each([justAfterMidnight, justBeforeMidnight])('use the local calendar day (%s)', (instant) => {
    expect(localDateOf(instant)).toBe('2026-06-10');
    const analytics = buildAnalytics([], '2026-06-10', [instant]);
    expect(analytics.recalibrationDates).toEqual(['2026-06-10']);
    const html = buildReportHtml({ analytics: buildAnalytics([], '2026-06-12'), sessions: [], logs: [], today: '2026-06-12', generatedAtUtc: instant });
    expect(html).toContain(formatDate('2026-06-10', { day: 'numeric', month: 'long', year: 'numeric' }));
  });

  it('an unreadable instant gives no date and no marker', () => {
    expect(localDateOf('unknown')).toBeNull();
    expect(buildAnalytics([], '2026-06-10', ['unknown']).recalibrationDates).toEqual([]);
  });
});
