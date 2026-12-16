import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import Today from '@/app/(tabs)/today';
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import { setLanguage, t } from '@/i18n';
import type { StoredSession } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

const today = '2026-12-16';
const sample = generateDemo(today);

let mockAnalytics = buildAnalytics([], today, []);
let mockSessions: StoredSession[] = [];
let mockLogs: LifestyleLog[] | undefined;
let mockLoading = false;
let mockError = false;
let mockDemo = false;
const mockRefetch = jest.fn();

jest.mock('react-native-gesture-handler');
jest.mock('react-native-reanimated', () => jest.requireActual('../helpers/scrubberReanimated'));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/data/hooks', () => ({
  useAnalytics: () => ({ data: mockAnalytics, refetch: jest.fn() }),
  useSessions: () => ({ data: mockSessions }),
  useLifestyleLogs: () => ({
    data: mockLogs,
    isLoading: mockLoading,
    isError: mockError,
    refetch: mockRefetch,
  }),
  useExperiments: () => ({ data: [] }),
  useExperimentDays: () => ({ data: [] }),
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) =>
    select({ demoMode: mockDemo }),
}));
jest.mock('@/features/rhythm/DailyCheckIn', () => ({
  DailyCheckIn: () => null,
}));

function log(date = today): LifestyleLog {
  return emptyLog(date, `${date}T08:00:00.000Z`);
}

function completedBattery(mode: 'daily' | 'full'): StoredSession[] {
  return BATTERY_ORDER.map((id, i) => {
    const template = sample.sessions.find((s) => s.assessmentId === id);
    if (!template) throw new Error(`Missing fixture for ${id}`);
    const start = Date.UTC(2026, 11, 16, 6, 35 + i * 2);
    return {
      ...template,
      id: `personal-${id}`,
      batteryId: 'personal-battery',
      mode,
      isDemo: false,
      localDate: today,
      startedAtUtc: new Date(start).toISOString(),
      endedAtUtc: new Date(start + 60000).toISOString(),
      utcOffsetMin: 180,
    };
  });
}

function expectCard() {
  expect(screen.getAllByText(t('today.lifestyleCta'))).toHaveLength(1);
  expect(screen.getByText(t('today.lifestyleSummary'))).toBeTruthy();
  expect(screen.getByRole('button', { name: t('today.openDailyLog') })).toBeTruthy();
  expect(screen.queryByText(t('today.editDailyLog'))).toBeNull();
}

function expectNoCard() {
  expect(screen.queryByText(t('today.lifestyleCta'))).toBeNull();
  expect(screen.queryByText(t('today.lifestyleSummary'))).toBeNull();
  expect(screen.queryByText(t('today.openDailyLog'))).toBeNull();
}

beforeEach(() => {
  jest.clearAllMocks();
  setLanguage('en');
  mockAnalytics = buildAnalytics([], today, []);
  mockSessions = [];
  mockLogs = [];
  mockLoading = false;
  mockError = false;
  mockDemo = false;
});

it('shows one missing-log card and opens the daily log', async () => {
  await render(<Today />);
  expectCard();
  await fireEvent.press(screen.getByRole('button', { name: t('today.openDailyLog') }));
  expect(router.push).toHaveBeenCalledWith('/lifestyle');
});

it('keeps the card when only energy and mood are recorded', async () => {
  mockLogs = [{ ...log(), energy: 0, mood: 8 }];
  await render(<Today />);
  expectCard();
});

it('does not use yesterday’s log to hide today’s card', async () => {
  mockLogs = [{ ...log('2026-12-15'), sleepHours: 8 }];
  await render(<Today />);
  expectCard();
});

it.each([0, 7])('replaces the card with one edit row for stress %i', async (stress) => {
  mockLogs = [{ ...log(), stress }];
  await render(<Today />);
  expectNoCard();
  const edit = screen.getByRole('button', { name: t('today.editDailyLog') });
  expect(screen.getAllByText(t('today.editDailyLog'))).toHaveLength(1);
  await fireEvent.press(edit);
  expect(router.push).toHaveBeenCalledWith('/lifestyle');
});

it('responds to refreshed logs, clearing the last field and local-date rollover', async () => {
  const page = await render(<Today />);
  expectCard();

  mockLogs = [{ ...log(), screenTimeMin: 0 }];
  await page.rerender(<Today />);
  expectNoCard();
  expect(screen.getByText(t('today.editDailyLog'))).toBeTruthy();

  mockLogs = [{ ...log(), mood: 4 }];
  await page.rerender(<Today />);
  expectCard();

  mockLogs = [{ ...log(), workHours: 3 }];
  await page.rerender(<Today />);
  expectNoCard();

  mockAnalytics = buildAnalytics([], '2026-12-17', []);
  await page.rerender(<Today />);
  expectCard();
});

it('shows neither personal logging action in demo mode', async () => {
  mockDemo = true;
  mockSessions = sample.sessions;
  mockAnalytics = buildAnalytics(mockSessions, today, []);
  mockLogs = sample.logs;
  const page = await render(<Today />);
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expectNoCard();
  expect(screen.queryByText(t('today.editDailyLog'))).toBeNull();

  mockLogs = [];
  await page.rerender(<Today />);
  expectNoCard();
  expect(screen.queryByText(t('today.editDailyLog'))).toBeNull();
});

it('waits for the logs query before deciding whether the log is missing', async () => {
  mockLoading = true;
  mockLogs = undefined;
  const page = await render(<Today />);
  expectNoCard();
  expect(screen.queryByText(t('today.editDailyLog'))).toBeNull();

  mockLogs = [];
  await page.rerender(<Today />);
  expectNoCard();

  mockLoading = false;
  await page.rerender(<Today />);
  expectCard();
});

it('keeps retry on a logs error and hides both actions even with cached data', async () => {
  mockError = true;
  mockLogs = [{ ...log(), stress: 3 }];
  await render(<Today />);
  expectNoCard();
  expect(screen.queryByText(t('today.editDailyLog'))).toBeNull();
  expect(screen.getByText(t('common.errorTitle'))).toBeTruthy();
  await fireEvent.press(screen.getByText(t('common.retry')));
  expect(mockRefetch).toHaveBeenCalledTimes(1);
});

it.each(['daily', 'full'] as const)('shows the local completion time for a %s battery', async (mode) => {
  const rows = completedBattery(mode);
  const last = rows.at(-1);
  if (!last) throw new Error('Missing final session');

  mockSessions = [
    ...rows,
    {
      ...last,
      id: 'later-practice',
      batteryId: null,
      mode: 'single',
      startedAtUtc: '2026-12-16T12:00:00.000Z',
      endedAtUtc: '2026-12-16T12:02:00.000Z',
    },
  ];
  mockAnalytics = buildAnalytics(mockSessions, today, []);
  await render(<Today />);
  expect(screen.getByText(t('today.doneToday'))).toBeTruthy();
  expect(screen.getByText('09:42')).toBeTruthy();
  expect(screen.queryByText('15:02')).toBeNull();
  expect(screen.getByText(t('today.latestResult'))).toBeTruthy();
});

it('does not show a completion time for a partial battery', async () => {
  mockSessions = completedBattery('daily').slice(0, 3);
  mockAnalytics = buildAnalytics(mockSessions, today, []);
  await render(<Today />);
  expect(screen.getByText(t('today.ctaDaily'))).toBeTruthy();
  expect(screen.queryByText(t('today.doneToday'))).toBeNull();
  expect(screen.queryByText(/^\d{2}:\d{2}$/)).toBeNull();
});

it('keeps calibration, the daily action and the domains disclosure before baseline', async () => {
  await render(<Today />);
  expect(screen.getByText(t('today.establishing'))).toBeTruthy();
  expect(screen.getByText(t('today.calibrationDays', {
    done: mockAnalytics.calibrationDone,
    total: mockAnalytics.calibrationRequired,
  }), { includeHiddenElements: true })).toBeTruthy();
  // The section label stays; no index figure may appear before the baseline exists.
  expect(screen.queryByText(/^\d{2,3}$/)).toBeNull();
  expect(screen.getByText(t('today.ctaDaily'))).toBeTruthy();
  expect(screen.getByText(t('today.domains'))).toBeTruthy();
  expectCard();
});

it('uses the Turkish card and edit labels', async () => {
  setLanguage('tr');
  const page = await render(<Today />);
  expect(screen.getByText('Gününü kaydet')).toBeTruthy();
  expect(screen.getByText('Uyku, stres, odaklanma ve gün içindeki süreler.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Günlüğü aç' })).toBeTruthy();

  mockLogs = [{ ...log(), focus: 0 }];
  await page.rerender(<Today />);
  expect(screen.getByRole('button', { name: 'Günlüğü düzenle' })).toBeTruthy();
  expectNoCard();
});
