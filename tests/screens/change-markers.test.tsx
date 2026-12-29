/** Change markers: setting and taking back a marker, and the log before and after it (D-073). */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import MarkChange from '@/app/change';
import GuideDomain from '@/app/guide/[domain]';
import { MARKER_WINDOW_DAYS, markerPeriods, type ExperimentRecord } from '@/core/experiments';
import { addDays } from '@/core/scoring-engine';
import { formatLifestyle } from '@/features/analytics/format';
import { ChangeMarkers } from '@/features/changes/ChangeMarkers';
import { CHANGE_KINDS } from '@/features/changes/kinds';
import { formatDate, setLanguage, t } from '@/i18n';
import { experimentsRepo } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

const TODAY = '2026-12-14';
const d = (n: number) => addDays(TODAY, n)!;

let mockRecords: { data?: ExperimentRecord[]; isError?: boolean };
let mockLogs: { data?: LifestyleLog[]; isError?: boolean };
let mockToday: string;
let mockClock: string;
let mockDemo: boolean;
let mockParams: Record<string, string>;
const mockRefetch = jest.fn();

jest.mock('react-native-gesture-handler');
jest.mock('react-native-reanimated', () => jest.requireActual('../helpers/scrubberReanimated'));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/features/data/hooks', () => ({
  useExperiments: () => ({ ...mockRecords, refetch: mockRefetch }),
  useLifestyleLogs: () => ({ ...mockLogs, refetch: mockRefetch }),
  useLocalToday: () => mockToday,
}));
jest.mock('@/services/device', () => ({ newId: () => 'new-marker' }));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean; setDemoMode: () => void }) => unknown) => select({ demoMode: mockDemo, setDemoMode: jest.fn() }),
}));
jest.mock('@/utils/time', () => ({ ...jest.requireActual('@/utils/time'), todayLocal: () => mockClock }));
jest.mock('@/services/database/repositories', () => ({ experimentsRepo: { mark: jest.fn(), takeBack: jest.fn() } }));

function marker(n: number, over: Partial<ExperimentRecord> = {}): ExperimentRecord {
  return {
    id: `m${n}`, kind: 'less_short_video', ...markerPeriods(d(n)), status: 'active', createdAtUtc: `${d(n)}T09:00:00.000Z`,
    endedAtUtc: null, ifThenPlan: null, setupDone: [], isDemo: false, ...over,
  };
}
const longDate = (day: string) => formatDate(day, { day: 'numeric', month: 'short', year: 'numeric' });
const title = (n: number, kind: (typeof CHANGE_KINDS)[number]['kind'] = 'less_short_video') => `${longDate(d(n))} · ${t(`changes.kinds.${kind}`)}`;

async function show(page: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(experimentsRepo.mark).mockResolvedValue(true);
  jest.mocked(experimentsRepo.takeBack).mockResolvedValue(undefined);
  setLanguage('en');
  mockRecords = { data: [] };
  mockLogs = { data: [] };
  mockToday = mockClock = TODAY;
  mockDemo = false;
  mockParams = {};
});

describe('placing a marker', () => {
  it.each(['en', 'tr'] as const)('%s: needs one choice, says the rule first and stores the day of the press', async (lang) => {
    setLanguage(lang);
    // The screen was drawn before midnight and is pressed after it.
    mockClock = d(1);
    await show(<MarkChange />);
    expect(screen.getByText(t('changes.rule'))).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(CHANGE_KINDS.length);
    expect(screen.getByRole('button', { name: t('changes.confirm') }).props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByRole('radio', { name: t('changes.kinds.focused_work') }));
    await fireEvent.press(screen.getByRole('button', { name: t('changes.confirm') }));
    expect(experimentsRepo.mark).toHaveBeenCalledTimes(1);
    expect(jest.mocked(experimentsRepo.mark).mock.calls[0]![0]).toMatchObject({
      id: 'new-marker', kind: 'focused_work', ...markerPeriods(d(1)), status: 'active', endedAtUtc: null, isDemo: false,
    });
  });

  it('says so when it could not be stored, and can be pressed again', async () => {
    jest.mocked(experimentsRepo.mark).mockRejectedValueOnce(new Error('disk'));
    mockParams = { kind: 'consistent_sleep' };
    await show(<MarkChange />);
    expect(screen.getByRole('radio', { name: t('changes.kinds.consistent_sleep'), checked: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('changes.confirm') }));
    expect(await screen.findByText(t('common.errorBody'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('changes.confirm') }));
    expect(screen.queryByText(t('common.errorBody'))).toBeNull();
    expect(experimentsRepo.mark).toHaveBeenCalledTimes(2);
  });

  it('ignores a habit it does not know', async () => {
    mockParams = { kind: 'sleep_less' };
    await show(<MarkChange />);
    expect(screen.queryByRole('radio', { checked: true })).toBeNull();
  });

  it('offers only to take back the marker of today', async () => {
    mockRecords = { data: [marker(0), marker(-3)] };
    await show(<MarkChange />);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByText(t('changes.placed', { date: formatDate(TODAY, { day: 'numeric', month: 'long', year: 'numeric' }) }))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('changes.seeTrends') }));
    expect(router.dismissTo).toHaveBeenCalledWith('/(tabs)/trends');
    await fireEvent.press(screen.getByRole('button', { name: t('changes.takeBack') }));
    expect(experimentsRepo.takeBack).toHaveBeenCalledWith('m0', TODAY);
  });

  it('shows loading and error states', async () => {
    mockRecords = {};
    await show(<MarkChange />);
    expect(screen.queryByRole('radio')).toBeNull();
    await screen.unmount();
    mockRecords = { isError: true };
    await show(<MarkChange />);
    await fireEvent.press(screen.getByRole('button', { name: t('common.retry') }));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('is reached from the guide with its habit, never in the demo', async () => {
    mockParams = { domain: 'attention' };
    await show(<GuideDomain />);
    for (const row of screen.getAllByRole('button', { expanded: false })) await fireEvent.press(row);
    await fireEvent.press(screen.getAllByText(t('guide.tryIt'))[0]!);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/change', params: { kind: expect.any(String) } });
  });
});

describe('the markers in Trends', () => {
  const values = (from: number, to: number, shortVideoMin: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => ({ ...emptyLog(d(from + i), 'x'), shortVideoMin }));

  it('explains itself and leads to the form while there is no marker', async () => {
    await show(<ChangeMarkers />);
    expect(screen.getByText(t('changes.intro'))).toBeTruthy();
    expect(screen.queryByText(t('changes.limitsTitle'))).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: t('changes.add') }));
    expect(router.push).toHaveBeenCalledWith('/change');
  });

  it.each(['en', 'tr'] as const)('%s: shows days and medians on both sides, the reservation, and no test result', async (lang) => {
    setLanguage(lang);
    mockRecords = { data: [marker(-10), marker(-20, { kind: 'more_reading' })] };
    mockLogs = { data: [...values(-24, -11, 60), ...values(-10, -10, 500), ...values(-9, -1, 20)] };
    await show(<ChangeMarkers />);
    expect(screen.queryByText(t('changes.beforeCount', { n: 14 }))).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: title(-10) }));
    const range = (a: number, b: number) => `${formatDate(d(a))} – ${formatDate(d(b))}`;
    expect(screen.getByText(`${t('changes.beforeDays', { dates: range(-38, -11) })} ${t('changes.afterDays', { dates: range(-9, 0) })}`)).toBeTruthy();
    expect(screen.getByText(t('changes.others', { dates: formatDate(d(-20)) }))).toBeTruthy();
    // The 500 minutes of the marked day are on neither side.
    expect(screen.getByLabelText(`${t('changes.beforeCount', { n: 14 })}. ${formatLifestyle('shortVideoMin', 60)}`)).toBeTruthy();
    expect(screen.getByLabelText(`${t('changes.afterCount', { n: 9 })}. ${formatLifestyle('shortVideoMin', 20)}`)).toBeTruthy();
    expect(screen.getAllByText(t('changes.insufficient', { pre: 0, after: 0 }))).toHaveLength(3);
    expect(screen.getByText(`${t('changes.need', { need: 5 })} ${t('changes.note')}`)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('changes.limitsTitle') }));
    expect(screen.getByText(t('changes.method', { days: MARKER_WINDOW_DAYS, need: 5 }))).toBeTruthy();
    expect(screen.getByText(t('changes.limits'))).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/MindIndex|\bms\b/);
  });

  it('says that the days after count from tomorrow, and calls today’s marker by its name', async () => {
    mockRecords = { data: [marker(0)] };
    await show(<ChangeMarkers />);
    await fireEvent.press(screen.getByRole('button', { name: title(0) }));
    expect(screen.getByText(t('changes.afterStarts'), { exact: false })).toBeTruthy();
    expect(screen.queryByText(t('changes.note'), { exact: false })).toBeNull();
    expect(screen.getByRole('button', { name: t('changes.today') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('changes.add') })).toBeNull();
  });

  it.each(['en', 'tr'] as const)('%s: names the real first day after an earlier plan that has not begun', async (lang) => {
    setLanguage(lang);
    mockRecords = { data: [marker(6)] };
    await show(<ChangeMarkers />);
    await fireEvent.press(screen.getByRole('button', { name: title(6) }));
    expect(screen.queryByText(t('changes.afterStarts'), { exact: false })).toBeNull();
    expect(screen.getByText(formatDate(d(7)), { exact: false })).toBeTruthy();
    expect(screen.getByRole('button', { name: t('changes.add') })).toBeTruthy();
  });

  it('shows the sample marker without a way to add one in the demo', async () => {
    mockDemo = true;
    mockRecords = { data: [marker(-10, { isDemo: true })] };
    await show(<ChangeMarkers />);
    expect(screen.getByRole('button', { name: title(-10) })).toBeTruthy();
    expect(screen.getByText(t('changes.demoNote'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('changes.add') })).toBeNull();
  });

  it.each(['records', 'logs'] as const)('offers a retry when the %s cannot be read', async (broken) => {
    if (broken === 'records') mockRecords = { isError: true };
    else mockLogs = { isError: true };
    await show(<ChangeMarkers />);
    await fireEvent.press(screen.getByRole('button', { name: t('common.retry') }));
    expect(mockRefetch).toHaveBeenCalledTimes(2);
  });
});
