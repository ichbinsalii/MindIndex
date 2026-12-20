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
const mockLeaveDemo = jest.fn();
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
  useIntegrityNotices: () => ({ data: [] }),
  useAcknowledgeNotice: () => jest.fn(),
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean; setDemoMode: typeof mockLeaveDemo }) => unknown) =>
    select({ demoMode: mockDemo, setDemoMode: mockLeaveDemo }),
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
      isDemo: false, provenance: 'local' as const, consistency: 'consistent' as const, consistencyReason: null,
      localDate: today,
      startedAtUtc: new Date(start).toISOString(),
      endedAtUtc: new Date(start + 60000).toISOString(),
      utcOffsetMin: 180,
    };
  });
}

const EMPTY = 'Sleep, how you feel and time spent.';

function expectRow(detail: string) {
  expect(screen.getAllByText(t('lifestyle.title'))).toHaveLength(1);
  expect(screen.getByRole('button', { name: `${t('lifestyle.title')}. ${detail}` })).toBeTruthy();
  expect(screen.getByText(t('today.todaySection'))).toBeTruthy();
}

function expectNoRow() {
  expect(screen.queryByText(t('lifestyle.title'))).toBeNull();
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

it('shows one daily log line with a hint and opens the daily log', async () => {
  await render(<Today />);
  expectRow(EMPTY);
  // The energy and mood sliders moved into the daily log.
  expect(screen.queryAllByRole('adjustable')).toHaveLength(0);
  await fireEvent.press(screen.getByRole('button', { name: `${t('lifestyle.title')}. ${EMPTY}` }));
  expect(router.push).toHaveBeenCalledWith('/lifestyle');
});

it('summarises up to three recorded values in log order, zero included', async () => {
  mockLogs = [{ ...log(), stress: 0, energy: 7, sleepHours: 7.5, workHours: 3 }];
  await render(<Today />);
  expectRow('Sleep 7 h 30 min · Energy 7 · Stress 0');
});

it('does not use yesterday’s log for today’s summary', async () => {
  mockLogs = [{ ...log('2026-12-15'), sleepHours: 8 }];
  await render(<Today />);
  expectRow(EMPTY);
});

it('responds to refreshed logs, clearing the last field and local-date rollover', async () => {
  const page = await render(<Today />);
  expectRow(EMPTY);

  mockLogs = [{ ...log(), screenTimeMin: 0 }];
  await page.rerender(<Today />);
  expectRow('Screen 0 h');

  mockLogs = [{ ...log() }];
  await page.rerender(<Today />);
  expectRow(EMPTY);

  mockLogs = [{ ...log(), workHours: 3 }];
  await page.rerender(<Today />);
  expectRow('Study or work 3 h');

  mockAnalytics = buildAnalytics([], '2026-12-17', []);
  await page.rerender(<Today />);
  expectRow(EMPTY);
});

it('shows no personal logging line in demo mode', async () => {
  mockDemo = true;
  mockSessions = sample.sessions;
  mockAnalytics = buildAnalytics(mockSessions, today, []);
  mockLogs = sample.logs;
  const page = await render(<Today />);
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expectNoRow();
  await fireEvent.press(screen.getByText(t('common.useMyData')));
  expect(mockLeaveDemo).toHaveBeenCalledWith(false);
  expect(router.push).not.toHaveBeenCalled();

  mockLogs = [];
  await page.rerender(<Today />);
  expectNoRow();
});

it('waits for the logs query before showing the line', async () => {
  mockLoading = true;
  mockLogs = undefined;
  const page = await render(<Today />);
  expectNoRow();

  mockLogs = [];
  await page.rerender(<Today />);
  expectNoRow();

  mockLoading = false;
  await page.rerender(<Today />);
  expectRow(EMPTY);
});

it('keeps retry on a logs error and hides the line even with cached data', async () => {
  mockError = true;
  mockLogs = [{ ...log(), stress: 3 }];
  await render(<Today />);
  expectNoRow();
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
  expectRow(EMPTY);
});

it('uses Turkish labels and summary', async () => {
  setLanguage('tr');
  const page = await render(<Today />);
  expect(screen.getByText('Bugün')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Günlük kayıt. Uyku, nasıl hissettiğin ve gün içindeki süreler.' })).toBeTruthy();

  mockLogs = [{ ...log(), sleepHours: 7.5, stress: 4, energy: 7 }];
  await page.rerender(<Today />);
  expect(screen.getByRole('button', { name: 'Günlük kayıt. Uyku 7 sa 30 dk · Enerji 7 · Stres 4' })).toBeTruthy();
});

it('opens the exact completed week for personal activity, even a zero rating', async () => {
  mockLogs = [{ ...log('2026-12-13'), energy: 0 }];
  const page = await render(<Today />);
  await fireEvent.press(screen.getByText(t('today.review')));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/week', params: { start: '2026-12-07' } });
  mockLogs = [log('2026-12-13'), { ...log('2026-12-13'), energy: 1, isDemo: true }];
  await page.rerender(<Today />);
  expect(screen.queryByText(t('today.review'))).toBeNull();
});

it('welcomes a returning person only after more than fourteen days', async () => {
  mockLogs = [{ ...log('2026-12-02'), energy: 1 }];
  const page = await render(<Today />);
  expect(screen.queryByText(t('today.welcomeBack'))).toBeNull();
  mockLogs = [{ ...log('2026-12-01'), energy: 1 }];
  await page.rerender(<Today />);
  expect(screen.getByText(t('today.welcomeBack'))).toBeTruthy();
  mockLogs.push({ ...log(), energy: 0 });
  await page.rerender(<Today />);
  expect(screen.queryByText(t('today.welcomeBack'))).toBeNull();
});
