import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import WeekScreen from '@/app/week';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { buildWeeklySummary } from '@/features/analytics/weeklySummary';
import { generateDemo } from '@/features/demo/generateDemo';
import { formatDate, formatNumber, setLanguage, t } from '@/i18n';
import type { StoredSession } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

const mockToday = '2026-12-16';
const demo = generateDemo(mockToday);
let mockParams: { start?: string };
let mockIsDemo: boolean;
let mockSessions: StoredSession[];
let mockLogs: LifestyleLog[];
let mockAnalytics: ReturnType<typeof buildAnalytics>;

const mockWeekCalibration = jest.fn((end: string) => {
  const snapshot = buildAnalytics(
    mockSessions.filter((s) => s.localDate <= end),
    end,
    [],
  );
  return {
    calibrating: snapshot.overallBaselineStatus === 'calibrating',
    done: snapshot.calibrationDone,
    total: snapshot.calibrationRequired,
  };
});

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/features/data/hooks', () => ({
  useLocalToday: () => mockToday,
  useAnalytics: () => ({ data: mockAnalytics }),
  useSessions: () => ({ data: mockSessions }),
  useLifestyleLogs: () => ({ data: mockLogs }),
  useWeekCalibration: (end: string) => mockWeekCalibration(end),
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) =>
    select({ demoMode: mockIsDemo }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  setLanguage('en');
  mockParams = {};
  mockIsDemo = false;
  mockSessions = [];
  mockLogs = [];
});

async function open() {
  mockAnalytics = buildAnalytics(mockSessions, mockToday, []);
  await render(<WeekScreen />);
}

function expectNoScore() {
  expect(screen.queryByText(t('week.index'))).toBeNull();
  expect(screen.queryByText(t('week.byTask'))).toBeNull();
  expect(screen.queryByText(/^\d+$/)).toBeNull();
}

it('shows the empty copy when there are no sessions or logs', async () => {
  await open();

  expect(screen.getByText(t('week.thisWeek'))).toBeTruthy();
  expect(screen.getByText(t('week.empty'))).toBeTruthy();
  expect(screen.queryByText(t('week.logged'))).toBeNull();
  expect(screen.queryByText(t('today.establishing'))).toBeNull();
  expectNoScore();
});

it('shows logged days without a score in a logs-only week', async () => {
  mockLogs = [
    { ...emptyLog(mockToday, '2026-12-16T09:00:00Z'), sleepHours: 8 },
  ];
  await open();

  expect(screen.queryByText(t('week.empty'))).toBeNull();
  expect(screen.getByText(t('week.logged'))).toBeTruthy();
  expect(screen.getByText('1 / 7')).toBeTruthy();
  expect(screen.getByText('0 / 7')).toBeTruthy();
  expectNoScore();
});

it('shows baseline progress without a score after one personal check-in', async () => {
  mockSessions = demo.sessions.slice(-4).map((s) => ({
    ...s,
    isDemo: false,
    batteryId: 'personal-first',
    localDate: mockToday,
  }));
  await open();

  expect(mockWeekCalibration).toHaveBeenCalledWith(mockToday);
  expect(screen.getByText(t('today.establishing'))).toBeTruthy();
  expect(screen.getByText(t('today.calibrationDays', {
    done: 1,
    total: mockAnalytics.calibrationRequired,
  }))).toBeTruthy();
  expect(screen.getByText(t('week.calibrationSoFar'))).toBeTruthy();
  expect(screen.queryByText(t('common.demoBadge'))).toBeNull();
  expectNoScore();
});

it('shows the scored figure for the completed week selected by start', async () => {
  const start = '2026-12-07';
  mockParams = { start };
  mockIsDemo = true;
  mockSessions = demo.sessions;
  mockLogs = demo.logs;
  await open();

  const summary = buildWeeklySummary(mockAnalytics, mockSessions, mockLogs, start);
  expect(summary.compositeMedian).not.toBeNull();
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expect(screen.getByText(t('week.weekOf', {
    date: formatDate(start, { month: 'long', day: 'numeric' }),
  }))).toBeTruthy();
  expect(screen.getByText(
    `${formatDate(start)} – ${formatDate('2026-12-13')}`,
  )).toBeTruthy();
  expect(mockWeekCalibration).toHaveBeenCalledWith('2026-12-13');
  expect(screen.getByText(t('week.index'))).toBeTruthy();
  expect(screen.getByText(formatNumber(summary.compositeMedian!))).toBeTruthy();
  expect(screen.getByText(t('week.byTask'))).toBeTruthy();
  expect(screen.queryByText(t('today.establishing'))).toBeNull();
  expect(screen.queryByText(t('week.noIndex'))).toBeNull();

  await fireEvent.press(screen.getByLabelText(t('week.next')));
  expect(router.setParams).toHaveBeenCalledWith({ start: '2026-12-14' });
});

it('uses Sunday calibration for a dated week that was still calibrating', async () => {
  mockParams = { start: '2026-12-09' };
  mockSessions = demo.sessions.slice(-4).map((s) => ({
    ...s,
    isDemo: false,
    batteryId: 'personal-earlier',
    localDate: '2026-12-09',
  }));
  await open();

  expect(mockWeekCalibration).toHaveBeenCalledWith('2026-12-13');
  expect(screen.getByText(t('week.weekOf', {
    date: formatDate('2026-12-07', { month: 'long', day: 'numeric' }),
  }))).toBeTruthy();
  expect(screen.getByText(t('week.calibrationAtEnd'))).toBeTruthy();
  expect(screen.queryByText(t('week.calibrationSoFar'))).toBeNull();
  expectNoScore();
});
