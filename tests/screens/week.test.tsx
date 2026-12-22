import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import WeekScreen from '@/app/week';
import { addDays } from '@/core/scoring-engine';
import { ASSESSMENT_DOMAIN } from '@/core/assessment-engine/types';
import { formatShown, periodDetail } from '@/features/analytics/results';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { formatLifestyle } from '@/features/analytics/format';
import { buildWeeklySummary } from '@/features/analytics/weeklySummary';
import { generateDemo } from '@/features/demo/generateDemo';
import { formatDate, setLanguage, t } from '@/i18n';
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
  expect(screen.queryByText(/MindIndex|your usual/)).toBeNull();
  expect(screen.queryByText(t('week.byTask'))).toBeNull();
}

it('shows the empty copy when there are no sessions or logs', async () => {
  await open();

  expect(screen.getByText(t('week.thisWeek'))).toBeTruthy();
  expect(screen.getByText(t('week.empty'))).toBeTruthy();
  expect(screen.queryByText(t('week.logged'))).toBeNull();
  expect(screen.queryByText(t('rhythm.week.title'))).toBeNull();
  expect(screen.queryByText(t('rhythm.week.caveat'))).toBeNull();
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

it('shows baseline progress and the raw task results after one personal check-in', async () => {
  mockSessions = demo.sessions.slice(-4).map((s) => ({
    ...s,
    isDemo: false, provenance: 'local' as const, consistency: 'consistent' as const, consistencyReason: null,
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
  expect(screen.queryByText(/MindIndex|your usual/)).toBeNull();
  expect(screen.getByText(t('week.byTask'))).toBeTruthy();
  expect(screen.getAllByText(/^(1 usable day|0 usable days)/)).toHaveLength(4);
});

it('shows the median, the days and the attempts of each task for the completed week selected by start', async () => {
  const start = '2026-12-07';
  mockParams = { start };
  mockIsDemo = true;
  mockSessions = demo.sessions;
  mockLogs = demo.logs;
  await open();

  const summary = buildWeeklySummary(mockAnalytics, mockSessions, mockLogs, start);
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expect(screen.getByText(t('week.weekOf', {
    date: formatDate(start, { month: 'long', day: 'numeric' }),
  }))).toBeTruthy();
  expect(screen.getByText(
    `${formatDate(start)} – ${formatDate('2026-12-13')}`,
  )).toBeTruthy();
  expect(mockWeekCalibration).toHaveBeenCalledWith('2026-12-13');
  expect(screen.queryByText(/MindIndex|your usual/)).toBeNull();
  expect(screen.getByText(t('week.byTask'))).toBeTruthy();
  for (const task of summary.tasks) {
    expect(task.median).not.toBeNull();
    const label = [t(`domains.${ASSESSMENT_DOMAIN[task.id]}`), formatShown(task.id, task.median!), periodDetail(task)].join('. ');
    expect(screen.getByLabelText(label)).toBeTruthy();
  }
  expect(screen.getByText(t('rhythm.week.title'))).toBeTruthy();
  expect(screen.getAllByText(t('rhythm.week.caveat'))).toHaveLength(1);
  expect(screen.queryByText(/A week says more than a single day/)).toBeNull();
  expect(screen.queryByText(t('today.establishing'))).toBeNull();

  await fireEvent.press(screen.getByLabelText(t('week.next')));
  expect(router.setParams).toHaveBeenCalledWith({ start: '2026-12-14' });
});

it('uses Sunday calibration for a dated week that was still calibrating', async () => {
  mockParams = { start: '2026-12-09' };
  mockSessions = demo.sessions.slice(-4).map((s) => ({
    ...s,
    isDemo: false, provenance: 'local' as const, consistency: 'consistent' as const, consistencyReason: null,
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
  expect(screen.queryByText(/MindIndex|your usual/)).toBeNull();
});


it('compares the selected calendar week with its predecessor without exposing scores', async () => {
  mockParams = { start: '2026-12-09' };
  mockLogs = [
    ...Array.from({ length: 7 }, (_, i) => ({
      ...emptyLog(addDays('2026-11-30', i)!, ''), sleepHours: 6,
    })),
    ...Array.from({ length: 7 }, (_, i) => ({
      ...emptyLog(addDays('2026-12-07', i)!, ''), sleepHours: 8,
    })),
    ...Array.from({ length: 3 }, (_, i) => ({
      ...emptyLog(addDays('2026-12-14', i)!, ''), sleepHours: 10,
    })),
  ];
  await open();
  expect(screen.getByText(t('rhythm.week.title'))).toBeTruthy();
  expect(screen.getByText(formatLifestyle('sleepHours', 8))).toBeTruthy();
  expect(screen.getByText(t('rhythm.week.previous', {
    v: formatLifestyle('sleepHours', 6),
  }))).toBeTruthy();
  expect(screen.queryByText(formatLifestyle('sleepHours', 10))).toBeNull();
  expect(screen.getByText(t('week.calibrationAtEnd'))).toBeTruthy();
  expect(screen.getByText(t('rhythm.week.caveat'))).toBeTruthy();
  expect(screen.queryByText(t('common.demoBadge'))).toBeNull();
  expectNoScore();
});

it('does not borrow last week’s days or future logs to complete the current week', async () => {
  mockLogs = [
    ...Array.from({ length: 7 }, (_, i) => ({
      ...emptyLog(addDays('2026-12-07', i)!, ''), sleepHours: 7,
    })),
    { ...emptyLog('2026-12-14', ''), sleepHours: 8 },
    { ...emptyLog('2026-12-15', ''), sleepHours: 8 },
    { ...emptyLog('2026-12-17', ''), sleepHours: 10 },
  ];
  await open();
  expect(screen.getByText(t('week.calibrationSoFar'))).toBeTruthy();
  expect(screen.queryByText(t('rhythm.week.title'))).toBeNull();
  expect(screen.queryByText(t('rhythm.week.caveat'))).toBeNull();
  expectNoScore();
});
