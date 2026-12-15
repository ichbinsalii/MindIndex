import {
  hasPersonalWeekActivity,
  hasWeekActivity,
  isWeekStart,
  lastCompletedWeekStart,
  weekStartOf,
  type ReviewLog,
  type ReviewSession,
} from '@/features/analytics/weeklySummary';
import { toLocalDate } from '@/utils/time';

import {
  weeklyReviewReminders,
  type ReviewActivity,
} from './weeklyReview';

const session = (
  localDate: string,
  mode: ReviewSession['mode'] = 'daily',
  isDemo = false,
): ReviewSession => ({ localDate, mode, isDemo });

const log = (
  localDate: string,
  isDemo = false,
): ReviewLog => ({ localDate, isDemo });

const activity = (
  sessions: ReviewSession[] = [],
  logs: ReviewLog[] = [],
): ReviewActivity => ({ sessions, logs });

describe('completed local calendar weeks', () => {
  it('selects the previous Monday on Monday itself', () => {
    expect(lastCompletedWeekStart('2026-12-14')).toBe('2026-12-07');
  });

  it('keeps the completed week stable through Sunday', () => {
    expect(lastCompletedWeekStart('2026-12-15')).toBe('2026-12-07');
    expect(lastCompletedWeekStart('2026-12-20')).toBe('2026-12-07');
    expect(lastCompletedWeekStart('2026-12-21')).toBe('2026-12-14');
  });

  it('crosses the year boundary using calendar dates', () => {
    expect(lastCompletedWeekStart('2026-01-01')).toBe('2025-12-22');
    expect(lastCompletedWeekStart('2026-01-05')).toBe('2025-12-29');
    expect(weekStartOf('2026-01-04')).toBe('2025-12-29');
  });

  it('handles spring and autumn DST transition weeks', () => {
    // European DST transitions in 2026.
    expect(lastCompletedWeekStart('2026-03-30')).toBe('2026-03-23');
    expect(lastCompletedWeekStart('2026-10-26')).toBe('2026-10-19');

    // North American DST transitions in 2026.
    expect(lastCompletedWeekStart('2026-03-09')).toBe('2026-03-02');
    expect(lastCompletedWeekStart('2026-11-02')).toBe('2026-10-26');
  });

  it('validates real, canonical Monday dates', () => {
    expect(isWeekStart('2026-12-14')).toBe(true);
    expect(isWeekStart('2026-12-15')).toBe(false);
    expect(isWeekStart('2026-02-30')).toBe(false);
    expect(isWeekStart('2026-13-01')).toBe(false);
    expect(isWeekStart('2026-2-2')).toBe(false);
    expect(isWeekStart('2026-12-14?redirect=/profile')).toBe(false);
    expect(isWeekStart(['2026-12-14'])).toBe(false);
    expect(isWeekStart(null)).toBe(false);
  });

  it('includes both Monday and Sunday and excludes adjacent weeks', () => {
    const start = '2026-12-07';

    expect(hasPersonalWeekActivity(start, [session(start)], [])).toBe(true);
    expect(
      hasPersonalWeekActivity(start, [], [log('2026-12-13')]),
    ).toBe(true);

    expect(
      hasPersonalWeekActivity(
        start,
        [session('2026-12-06')],
        [log('2026-12-14')],
      ),
    ).toBe(false);
  });

  it('excludes demo data and practice sessions', () => {
    expect(
      hasPersonalWeekActivity(
        '2026-12-07',
        [
          session('2026-12-09', 'single'),
          session('2026-12-10', 'daily', true),
        ],
        [log('2026-12-11', true)],
      ),
    ).toBe(false);
  });

  it('distinguishes an empty week from logs-only or unscored activity', () => {
    expect(
      hasWeekActivity({
        checkInDays: 0,
        loggedDays: 0,
        unscoredRuns: 0,
      }),
    ).toBe(false);

    expect(
      hasWeekActivity({
        checkInDays: 0,
        loggedDays: 1,
        unscoredRuns: 0,
      }),
    ).toBe(true);

    expect(
      hasWeekActivity({
        checkInDays: 0,
        loggedDays: 0,
        unscoredRuns: 1,
      }),
    ).toBe(true);
  });
});

describe('weeklyReviewReminders', () => {
  it('schedules nothing for an empty week', () => {
    expect(
      weeklyReviewReminders(
        new Date(2026, 11, 13, 19),
        activity(),
      ),
    ).toEqual([]);
  });

  it('schedules Monday morning for a Sunday session', () => {
    const reviews = weeklyReviewReminders(
      new Date(2026, 11, 13, 19),
      activity([session('2026-12-13')]),
    );

    expect(reviews).toEqual([
      {
        start: '2026-12-07',
        date: new Date(2026, 11, 14, 9, 0, 0, 0),
      },
    ]);
  });

  it('schedules a logs-only week', () => {
    expect(
      weeklyReviewReminders(
        new Date(2026, 11, 10, 12),
        activity([], [log('2026-12-09')]),
      ),
    ).toEqual([
      {
        start: '2026-12-07',
        date: new Date(2026, 11, 14, 9),
      },
    ]);
  });

  it('does not schedule demo or practice-only weeks', () => {
    expect(
      weeklyReviewReminders(
        new Date(2026, 11, 13, 19),
        activity(
          [
            session('2026-12-10', 'single'),
            session('2026-12-11', 'full', true),
          ],
          [log('2026-12-12', true)],
        ),
      ),
    ).toEqual([]);
  });

  it('keeps both eligible reviews on Monday before delivery', () => {
    const reviews = weeklyReviewReminders(
      new Date(2026, 11, 14, 8, 30),
      activity(
        [session('2026-12-13')],
        [log('2026-12-14')],
      ),
    );

    expect(reviews).toEqual([
      {
        start: '2026-12-07',
        date: new Date(2026, 11, 14, 9),
      },
      {
        start: '2026-12-14',
        date: new Date(2026, 11, 21, 9),
      },
    ]);
  });

  it('does not recreate a delivered Monday notification', () => {
    const data = activity([
      session('2026-12-13'),
      session('2026-12-14'),
    ]);

    for (const now of [
      new Date(2026, 11, 14, 9),
      new Date(2026, 11, 14, 12),
    ]) {
      expect(weeklyReviewReminders(now, data)).toEqual([
        {
          start: '2026-12-14',
          date: new Date(2026, 11, 21, 9),
        },
      ]);
    }
  });

  it('does not send a late catch-up for an earlier week', () => {
    expect(
      weeklyReviewReminders(
        new Date(2026, 11, 15, 10),
        activity([session('2026-12-13')]),
      ),
    ).toEqual([]);
  });

  it('keeps the delivery hour local across DST changes', () => {
    const cases = [
      {
        now: new Date(2026, 2, 27, 18),
        saved: '2026-03-27',
        monday: '2026-03-30',
      },
      {
        now: new Date(2026, 9, 23, 18),
        saved: '2026-10-23',
        monday: '2026-10-26',
      },
      {
        now: new Date(2026, 2, 6, 18),
        saved: '2026-03-06',
        monday: '2026-03-09',
      },
    ];

    for (const item of cases) {
      const reviews = weeklyReviewReminders(
        item.now,
        activity([session(item.saved)]),
      );

      expect(reviews).toHaveLength(1);

      const review = reviews[0]!;
      expect(toLocalDate(review.date)).toBe(item.monday);
      expect(review.date.getHours()).toBe(9);
      expect(review.date.getMinutes()).toBe(0);
      expect(review.start).toBe(lastCompletedWeekStart(item.monday));
    }
  });

  it('schedules across New Year with the correct review date', () => {
    expect(
      weeklyReviewReminders(
        new Date(2025, 11, 31, 12),
        activity([session('2025-12-31', 'full')]),
      ),
    ).toEqual([
      {
        start: '2025-12-29',
        date: new Date(2026, 0, 5, 9),
      },
    ]);
  });
});
