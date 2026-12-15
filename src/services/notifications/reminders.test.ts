import * as Notifications from 'expo-notifications';

import { applyReminders, routeFromResponse } from './reminders';

jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly' },
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
}));

const response = (data: Record<string, unknown> | undefined, action = Notifications.DEFAULT_ACTION_IDENTIFIER) =>
  ({ actionIdentifier: action, notification: { request: { content: { data } } } }) as unknown as Notifications.NotificationResponse;

describe('reminder taps', () => {
  it('opens only the three known screens', () => {
    expect(routeFromResponse(response({ route: '/week' }))).toBe('/week');
    expect(routeFromResponse(response({ route: '/lifestyle' }))).toBe('/lifestyle');
    expect(routeFromResponse(response({ route: '/(tabs)/today' }))).toBe('/(tabs)/today');
  });

  it('ignores unknown routes, missing data, other actions and no response', () => {
    expect(routeFromResponse(response({ route: 'https://example.com' }))).toBeNull();
    expect(routeFromResponse(response({ route: '/profile' }))).toBeNull();
    expect(routeFromResponse(response(undefined))).toBeNull();
    expect(routeFromResponse(response({ route: '/week' }, 'expo.modules.notifications.actions.DISMISS'))).toBeNull();
    expect(routeFromResponse(null)).toBeNull();
    expect(routeFromResponse(undefined)).toBeNull();
  });
});

describe('applyReminders', () => {
  beforeEach(() => jest.clearAllMocks());

  it('schedules each enabled reminder at its time with its route', async () => {
    await applyReminders({
      test: { enabled: true, time: '09:00' },
      evening: { enabled: true, time: '21:30' },
      weekly: true,
    });
    const calls = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.map(([req]) => req);
    expect(calls.map((c) => [c.identifier, c.content.data, c.trigger])).toEqual([
      ['mindindex.daily-checkin', { route: '/(tabs)/today' }, expect.objectContaining({ type: 'daily', hour: 9, minute: 0 })],
      ['mindindex.evening-log', { route: '/lifestyle' }, expect.objectContaining({ type: 'daily', hour: 21, minute: 30 })],
      ['mindindex.weekly-summary', { route: '/week' }, expect.objectContaining({ type: 'weekly', weekday: 1, hour: 19, minute: 0 })],
    ]);
  });

  it('cancels all three and schedules nothing when everything is off', async () => {
    await applyReminders({ test: { enabled: false, time: '09:00' }, evening: { enabled: false, time: '21:30' }, weekly: false });
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(3);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('schedules nothing without permission', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
    await applyReminders({ test: { enabled: true, time: '09:00' }, evening: { enabled: false, time: '21:30' }, weekly: false });
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
