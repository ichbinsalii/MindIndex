import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import Today from '@/app/(tabs)/today';
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import { setLanguage, t } from '@/i18n';
import type { AssessmentId } from '@/core/assessment-engine/types';
import type { StoredSession } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

import { recordedRun, scoredFields } from '../helpers/consistentSessions';
import { asPersonal, reactionRun } from '../helpers/countRuns';

const today = '2026-12-16';
const sample = generateDemo(today);

let mockAnalytics = buildAnalytics([], today, []);
let mockSessions: StoredSession[] = [];
let mockLogs: LifestyleLog[] | undefined;
let mockLoading = false;
let mockError = false;
let mockDemo = false;
let mockTrials: StoredSession | null = null;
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
  useLocalToday: () => '2026-12-16',
  useExperimentDays: () => ({ data: [] }),
  useIntegrityNotices: () => ({ data: [] }),
  useAcknowledgeNotice: () => jest.fn(),
}));
jest.mock('@/features/data/useSessionTrials', () => ({
  useSessionTrials: (id: string | null) => ({ data: id === null ? undefined : mockTrials, isPending: false }),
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
      ...asPersonal(template),
      id: `personal-${id}`,
      batteryId: 'personal-battery',
      mode,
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
  mockTrials = null;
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

it('keeps calibration, the daily action and all four tasks before baseline', async () => {
  await render(<Today />);
  expect(screen.getByText(t('today.establishing'))).toBeTruthy();
  // The counter names the first days, not a coming total under the app's name (D-067).
  expect(screen.getByText(t('today.firstDays'))).toBeTruthy();
  expect(screen.queryByText('MindIndex')).toBeNull();
  expect(screen.getByText(t('today.calibrationDays', {
    done: mockAnalytics.calibrationDone,
    total: mockAnalytics.calibrationRequired,
  }), { includeHiddenElements: true })).toBeTruthy();
  // Each task has its own empty row; no figure may appear without a result.
  expect(screen.queryByText(/^\d{2,3}$/)).toBeNull();
  expect(screen.getAllByText('—')).toHaveLength(4);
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

describe('task results of today', () => {
  const at = (id: AssessmentId, change: Partial<StoredSession> = {}) => {
    mockSessions = [
      ...sample.sessions.filter((s) => s.localDate < today).map((s) => asPersonal(s)),
      ...completedBattery('daily').map((s) => (s.assessmentId === id ? { ...s, ...change } : s)),
    ];
    mockAnalytics = buildAnalytics(mockSessions, today, []);
  };
  const row = (domain: 'reaction' | 'attention' | 'working_memory' | 'processing_speed') =>
    screen.getByRole('button', { name: new RegExp(`^${t(`domains.${domain}`)}\\. `) }).props.accessibilityLabel as string;

  it('shows every task in its own unit with its counts and earlier results, and no index or band', async () => {
    const run = scoredFields(recordedRun('rt-usable'));
    at('reaction_time', run);
    mockTrials = { ...mockSessions.find((s) => s.assessmentId === 'reaction_time' && s.localDate === today)!, ...run };
    await render(<Today />);
    expect(row('reaction')).toMatch(/^Reaction\. \d+ ms\. Missed signals: \d+ of \d+.*\. \d+ of your last 14 usable results before today: \d+–\d+ ms$/);
    expect(row('attention')).toMatch(/\. \d+ mistakes?\. Missed circles: \d+ of 48 · Tapped diamonds: \d+ of 12\. \d+ of your last 14 usable results before today: /);
    expect(row('working_memory')).toMatch(/\. \d+ mistakes?\. Missed matches: \d+ of 8 · Taps on other letters: \d+ of 18\. /);
    expect(row('processing_speed')).toMatch(/\. [\d.]+\/min\. /);
    for (const name of ['MindIndex', 'your usual']) expect(screen.queryByText(new RegExp(name))).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: /^Attention\. / }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/task/[id]', params: { id: 'sustained_attention' } });
  });

  it('sets no range beside a limited measurement, and counts signals of a run stored as invalid', async () => {
    const limited = reactionRun(today, 9, 6, 'fair', { id: 'personal-reaction_time' });
    at('reaction_time', limited);
    mockTrials = limited;
    await render(<Today />);
    expect(row('reaction')).toBe(`Reaction. 300 ms. ${t('quality.limited')}. Missed signals: 6 of 15`);
    await screen.unmount();
    const invalid = reactionRun(today, 8, 7, 'good', { id: 'personal-reaction_time' });
    at('reaction_time', invalid);
    mockTrials = invalid;
    await render(<Today />);
    expect(row('reaction')).toMatch(new RegExp(`^Reaction\\. ${t('result.invalidTask')}\\. Missed signals: 7 of 15\\. `));
  });

  it('keeps the other tasks when one was not scored, and names every reason', async () => {
    at('sustained_attention', { quality: 'invalid', invalidReasons: ['too_many_false_starts', 'interrupted'] });
    await render(<Today />);
    const label = row('attention');
    expect(label).toContain(t('result.invalidTask'));
    expect(label).toContain(t('result.invalidReason.too_many_false_starts').replace(/\.$/, ''));
    expect(label).toContain(t('result.invalidReason.interrupted').replace(/\.$/, ''));
    expect(label).not.toMatch(/before today/);
    expect(row('working_memory')).toMatch(/mistakes?\. Missed matches/);
    expect(row('processing_speed')).toMatch(/\/min/);
  });

  it('leaves only the missing task empty and still names its earlier results', async () => {
    at('symbol_match');
    mockSessions = mockSessions.filter((s) => !(s.assessmentId === 'symbol_match' && s.localDate === today));
    mockAnalytics = buildAnalytics(mockSessions, today, []);
    await render(<Today />);
    expect(row('processing_speed')).toContain(`${t('spoken.noValue')}. `);
    expect(row('processing_speed')).toMatch(/of your last 14 usable results before today/);
    expect(screen.getAllByText('—')).toHaveLength(1);
  });

  it('says so when the trials of a reaction run cannot be read', async () => {
    at('reaction_time');
    await render(<Today />);
    expect(row('reaction')).toContain(t('results.noSignals').replace(/\.$/, ''));
  });
});
