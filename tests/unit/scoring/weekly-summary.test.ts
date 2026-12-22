import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { roundShown, shownValue } from '@/core/scoring-engine';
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
    expect(s.loggedDays).toBeLessThanOrEqual(7);
    expect(s.tasks.map((task) => task.id)).toEqual(BATTERY_ORDER);
    for (const { id, usable, limited, median, unscored, mixed } of s.tasks) {
      const own = sessions.filter((x) => x.assessmentId === id && x.localDate >= '2026-12-07' && x.localDate <= '2026-12-13');
      const values = own.filter((x) => x.status === 'completed' && x.quality === 'usable')
        .map((x) => roundShown(id, shownValue(x)!)).sort((x, y) => x - y);
      expect([usable, limited, unscored]).toEqual([
        values.length, own.filter((x) => x.quality === 'limited').length, own.filter((x) => x.quality === 'invalid').length,
      ]);
      const mid = values.length >> 1;
      expect(median).toBeCloseTo(values.length % 2 ? values[mid]! : (values[mid - 1]! + values[mid]!) / 2, 9);
      expect(mixed).toBe(false);
    }
  });

  it('returns empty values for a week without data', () => {
    const s = buildWeeklySummary(a, sessions, logs, '2025-01-06');
    expect(s).toMatchObject({ checkInDays: 0, unscoredRuns: 0, loggedDays: 0 });
    expect(s.tasks.every((task) => task.median === null && task.usable === 0 && !task.mixed)).toBe(true);
  });

  it('states no median across two phones or task versions, and still counts the days', () => {
    const moved = sessions.map((s) => (s.localDate >= '2026-12-10' ? { ...s, device: { ...s.device, installId: 'new-phone' } } : s));
    const s = buildWeeklySummary(buildAnalytics(moved, today, []), moved, logs, '2026-12-07');
    const same = buildWeeklySummary(a, sessions, logs, '2026-12-07');
    s.tasks.forEach((task, i) => expect(task).toEqual({ ...same.tasks[i], median: null, mixed: true }));
  });
});
