import * as Notifications from 'expo-notifications';

import { t } from '@/i18n';

import {
  applyReminders,
  refreshWeeklyReminder,
  routeFromResponse,
  type AllReminders,
} from './reminders';
import type { ReviewActivity } from './weeklyReview';

jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: {
    DAILY: 'daily',
    DATE: 'date',
  },
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
}));

const response = (
  data: Record<string, unknown> | undefined,
  action = Notifications.DEFAULT_ACTION_IDENTIFIER,
) =>
  ({
    actionIdentifier: action,
    notification: { request: { content: { data } } },
  }) as unknown as Notifications.NotificationResponse;

const sunday = new Date(2026, 11, 13, 19);
const monday = '2026-12-14';

const allEnabled: AllReminders = {
  test: { enabled: true, time: '09:00' },
  evening: { enabled: true, time: '21:30' },
  weekly: true,
};

const allDisabled: AllReminders = {
  test: { enabled: false, time: '09:00' },
  evening: { enabled: false, time: '21:30' },
  weekly: false,
};

const weeklyOnly: AllReminders = {
  ...allDisabled,
  weekly: true,
};

const loadActivity = async (): Promise<ReviewActivity> => ({
  sessions: [
    {
      localDate: '2026-12-11',
      mode: 'daily',
      isDemo: false,
    },
  ],
  logs: [],
});

const loadEmpty = async (): Promise<ReviewActivity> => ({
  sessions: [],
  logs: [],
});

const scheduled = () =>
  jest.mocked(Notifications.scheduleNotificationAsync)
    .mock.calls.map(([req]) => req);

const cancelled = () =>
  jest.mocked(Notifications.cancelScheduledNotificationAsync)
    .mock.calls.map(([id]) => id);

describe('reminder taps', () => {
  it('opens known daily and evening routes', () => {
    expect(
      routeFromResponse(response({ route: '/lifestyle' }), monday),
    ).toBe('/lifestyle');

    expect(
      routeFromResponse(response({ route: '/(tabs)/today' }), monday),
    ).toBe('/(tabs)/today');
  });

  it('opens the exact completed week from the notification', () => {
    expect(
      routeFromResponse(
        response({ route: '/week', start: '2026-12-07' }),
        monday,
      ),
    ).toEqual({
      pathname: '/week',
      params: { start: '2026-12-07' },
    });
  });

  it('preserves the original week when a tap is delayed', () => {
    expect(
      routeFromResponse(
        response({ route: '/week', start: '2026-12-07' }),
        '2027-01-12',
      ),
    ).toEqual({
      pathname: '/week',
      params: { start: '2026-12-07' },
    });
  });

  it('resolves a legacy undated notification to the last completed week', () => {
    expect(
      routeFromResponse(response({ route: '/week' }), monday),
    ).toEqual({
      pathname: '/week',
      params: { start: '2026-12-07' },
    });
  });

  it('rejects invalid, non-Monday, current and future dates', () => {
    for (const start of [
      '2026-02-30',
      '2026-12-08',
      '2026-12-14',
      '2026-12-21',
      '2026-12-07?redirect=/profile',
      '2026-12-07/../../profile',
      '2026-1-5',
      '',
      null,
      42,
      ['2026-12-07'],
      { pathname: '/profile' },
    ]) {
      expect(
        routeFromResponse(response({ route: '/week', start }), monday),
      ).toBeNull();
    }
  });

  it('ignores unknown routes, missing data and other actions', () => {
    expect(
      routeFromResponse(response({ route: 'https://example.com' })),
    ).toBeNull();

    expect(
      routeFromResponse(response({ route: '/profile' })),
    ).toBeNull();

    expect(
      routeFromResponse(response({ route: '/week?start=2026-12-07' })),
    ).toBeNull();

    expect(routeFromResponse(response(undefined))).toBeNull();

    expect(
      routeFromResponse(
        response(
          { route: '/week', start: '2026-12-07' },
          'expo.modules.notifications.actions.DISMISS',
        ),
      ),
    ).toBeNull();

    expect(routeFromResponse(null)).toBeNull();
    expect(routeFromResponse(undefined)).toBeNull();
  });
});

describe('applyReminders', () => {
  beforeEach(() => jest.clearAllMocks());

  it('retains daily times and schedules a dated Monday review', async () => {
    await applyReminders(allEnabled, loadActivity, sunday);

    expect(
      scheduled().map((c) => [
        c.identifier,
        c.content.data,
        c.trigger,
      ]),
    ).toEqual([
      [
        'mindindex.daily-checkin',
        { route: '/(tabs)/today' },
        expect.objectContaining({
          type: 'daily',
          hour: 9,
          minute: 0,
        }),
      ],
      [
        'mindindex.evening-log',
        { route: '/lifestyle' },
        expect.objectContaining({
          type: 'daily',
          hour: 21,
          minute: 30,
        }),
      ],
      [
        'mindindex.weekly-summary',
        { route: '/week', start: '2026-12-07' },
        {
          type: 'date',
          date: new Date(2026, 11, 14, 9),
          channelId: 'reminders',
        },
      ],
    ]);

    expect(scheduled()[2]!.content).toEqual({
      title: t('reminders.title'),
      body: t('reminders.weeklyBody'),
      data: {
        route: '/week',
        start: '2026-12-07',
      },
    });
  });

  it('cancels the previous Sunday schedule and both date slots', async () => {
    await applyReminders(allDisabled, loadActivity, sunday);

    expect(cancelled()).toEqual([
      'mindindex.daily-checkin',
      'mindindex.evening-log',
      'mindindex.weekly-summary',
      'mindindex.weekly-summary.next',
    ]);

    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('does not read activity when the weekly setting is off', async () => {
    const load = jest.fn(loadActivity);

    await applyReminders(
      { ...allEnabled, weekly: false },
      load,
      sunday,
    );

    expect(load).not.toHaveBeenCalled();
    expect(scheduled()).toHaveLength(2);
  });

  it('schedules nothing without permission', async () => {
    jest.mocked(Notifications.getPermissionsAsync)
      .mockResolvedValueOnce({ granted: false } as never);

    const load = jest.fn(loadActivity);
    await applyReminders(allEnabled, load, sunday);

    expect(load).not.toHaveBeenCalled();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('skips an empty week while preserving both daily reminders', async () => {
    await applyReminders(allEnabled, loadEmpty, sunday);

    expect(scheduled().map((request) => request.identifier)).toEqual([
      'mindindex.daily-checkin',
      'mindindex.evening-log',
    ]);
  });

  it('accepts personal logs without a completed assessment', async () => {
    await applyReminders(
      weeklyOnly,
      async () => ({
        sessions: [],
        logs: [{ localDate: '2026-12-13', isDemo: false }],
      }),
      sunday,
    );

    expect(scheduled()).toHaveLength(1);
    expect(scheduled()[0]!.content.data).toEqual({
      route: '/week',
      start: '2026-12-07',
    });
  });

  it('never schedules from demo or practice-only activity', async () => {
    await applyReminders(
      weeklyOnly,
      async () => ({
        sessions: [
          {
            localDate: '2026-12-10',
            mode: 'single',
            isDemo: false,
          },
          {
            localDate: '2026-12-11',
            mode: 'daily',
            isDemo: true,
          },
        ],
        logs: [{ localDate: '2026-12-12', isDemo: true }],
      }),
      sunday,
    );

    expect(scheduled()).toEqual([]);
  });

  it('keeps both Monday morning dates when new activity is saved', async () => {
    await applyReminders(
      weeklyOnly,
      async () => ({
        sessions: [
          {
            localDate: '2026-12-13',
            mode: 'daily',
            isDemo: false,
          },
        ],
        logs: [{ localDate: '2026-12-14', isDemo: false }],
      }),
      new Date(2026, 11, 14, 8),
    );

    expect(
      scheduled().map((request) => [
        request.identifier,
        request.content.data,
        request.trigger,
      ]),
    ).toEqual([
      [
        'mindindex.weekly-summary',
        { route: '/week', start: '2026-12-07' },
        expect.objectContaining({
          type: 'date',
          date: new Date(2026, 11, 14, 9),
        }),
      ],
      [
        'mindindex.weekly-summary.next',
        { route: '/week', start: '2026-12-14' },
        expect.objectContaining({
          type: 'date',
          date: new Date(2026, 11, 21, 9),
        }),
      ],
    ]);
  });
});

describe('refreshWeeklyReminder', () => {
  beforeEach(() => jest.clearAllMocks());

  it('leaves the daily and evening schedules untouched', async () => {
    await refreshWeeklyReminder(true, loadActivity, sunday);

    expect(cancelled()).toEqual([
      'mindindex.weekly-summary',
      'mindindex.weekly-summary.next',
    ]);

    expect(scheduled()).toHaveLength(1);
    expect(scheduled()[0]!.identifier).toBe(
      'mindindex.weekly-summary',
    );
  });

  it('removes stale weekly notes when the week becomes empty', async () => {
    await refreshWeeklyReminder(true, loadEmpty, sunday);

    expect(cancelled()).toHaveLength(2);
    expect(scheduled()).toEqual([]);
  });

  it('cancels both slots without reading storage when disabled', async () => {
    const load = jest.fn(loadActivity);

    await refreshWeeklyReminder(false, load, sunday);

    expect(cancelled()).toHaveLength(2);
    expect(load).not.toHaveBeenCalled();
    expect(scheduled()).toEqual([]);
  });

  it('serializes a pending refresh before a later opt-out', async () => {
    const enabled = refreshWeeklyReminder(true, loadActivity, sunday);
    const disabled = refreshWeeklyReminder(false, loadEmpty, sunday);

    await Promise.all([enabled, disabled]);

    const scheduleCalls =
      jest.mocked(Notifications.scheduleNotificationAsync)
        .mock.invocationCallOrder;

    const cancelCalls =
      jest.mocked(Notifications.cancelScheduledNotificationAsync)
        .mock.invocationCallOrder;

    expect(scheduleCalls).toHaveLength(1);
    expect(cancelCalls).toHaveLength(4);
    expect(cancelCalls[2]!).toBeGreaterThan(scheduleCalls[0]!);
    expect(cancelCalls[3]!).toBeGreaterThan(scheduleCalls[0]!);
  });

  it('recovers after a failed activity read', async () => {
    await expect(
      refreshWeeklyReminder(
        true,
        async () => {
          throw new Error('storage unavailable');
        },
        sunday,
      ),
    ).rejects.toThrow('storage unavailable');

    await refreshWeeklyReminder(true, loadActivity, sunday);

    expect(scheduled()).toHaveLength(1);
  });
});
