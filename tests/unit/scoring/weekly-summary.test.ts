import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { buildWeeklySummary, weekStartOf } from '@/features/analytics/weeklySummary';
import { generateDemo } from '@/features/demo/generateDemo';

describe('weekStartOf', () => {
  it('returns the Monday of the ISO week', () => {
    expect(weekStartOf('2026-12-14')).toBe('2026-12-14'); // Monday
    expect(weekStartOf('2026-12-20')).toBe('2026-12-14'); // Sunday
    expect(weekStartOf('2026-12-13')).toBe('2026-12-07');
    expect(weekStartOf('2027-01-01')).toBe('2026-12-28');
  });
});

describe('buildWeeklySummary', () => {
  const today = '2026-12-14';
  const { sessions, logs } = generateDemo(today);
  const a = buildAnalytics(sessions, today, []);

  it('counts only the requested week and is consistent', () => {
    const s = buildWeeklySummary(a, sessions, logs, '2026-12-07');
    expect(s.weekEnd).toBe('2026-12-13');
    expect(s.checkInDays).toBeLessThanOrEqual(7);
    const bands = s.bandDays.above_usual + s.bandDays.within_usual + s.bandDays.below_usual;
    expect(bands).toBe(s.compositeDays);
    expect(s.loggedDays).toBeLessThanOrEqual(7);
    for (const d of s.domains) expect(d.days).toBeLessThanOrEqual(7);
  });

  it('returns empty values for a week without data', () => {
    const s = buildWeeklySummary(a, sessions, logs, '2025-01-06');
    expect(s).toMatchObject({ checkInDays: 0, compositeDays: 0, compositeMedian: null, loggedDays: 0 });
    expect(s.domains.every((d) => d.medianZ === null && d.band === null)).toBe(true);
  });
});
