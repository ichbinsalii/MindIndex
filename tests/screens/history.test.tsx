import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import Trends from '@/app/(tabs)/trends';
import { markerPeriods, type ExperimentRecord } from '@/core/experiments';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import { DayHistory } from '@/features/history/DayHistory';
import { HISTORY_KEYS, calendarPage, historyIndex, recordedTime } from '@/features/history/days';
import { formatDate, setLanguage, t, tPlural } from '@/i18n';
import { formatLifestyle } from '@/features/analytics/format';
import { runChecksRepo, sessionsRepo, type StoredSession } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

import { countRun, reactionRun } from '../helpers/countRuns';

const today = '2026-12-14';
const demo = generateDemo(today);
let mockIsDemo: boolean;
let mockSessions: StoredSession[];
let mockLogs: LifestyleLog[];
let mockMarkers: ExperimentRecord[];
let mockAnalytics: ReturnType<typeof buildAnalytics>;
let mockStale: boolean;

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/data/hooks', () => ({
  useAnalytics: () => ({
    data: mockAnalytics, isLoading: false, isError: mockStale, refetch: jest.fn(),
  }),
  useSessions: () => ({ data: mockSessions }),
  useLifestyleLogs: () => ({ data: mockLogs }),
  useExperiments: () => ({ data: mockMarkers }),
  useLocalToday: () => '2026-12-14',
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: mockIsDemo }),
}));
jest.mock('@/services/database/repositories', () => ({
  runChecksRepo: { get: jest.fn() },
  sessionsRepo: { get: jest.fn().mockResolvedValue(null) },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockIsDemo = false;
  mockSessions = [];
  mockLogs = [];
  mockMarkers = [];
  mockStale = false;
  setLanguage('en');
});

async function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const analytics = buildAnalytics(mockSessions.filter((s) => s.isDemo === mockIsDemo), today, []);
  await render(<QueryClientProvider client={client}><DayHistory analytics={analytics} /></QueryClientProvider>);
  expect(runChecksRepo.get).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(t('history.title')));
}

async function pick(date: string, recorded: boolean) {
  const label = formatDate(date, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
  await fireEvent.press(screen.getByLabelText(label + '. ' + t(recorded ? 'history.recorded' : 'history.empty')));
}

it('keeps missing days empty and does not present zero minutes as missing', async () => {
  setLanguage('tr');
  mockLogs = [{ ...emptyLog('2026-12-13', ''), shortVideoMin: 0, sleepHours: 8, screenTimeMin: 150 }];
  await open();
  expect(screen.getByText('0 dk')).toBeTruthy();
  expect(screen.getByText('8 sa')).toBeTruthy();
  expect(screen.getByText(t('lifestyle.screenTime'))).toBeTruthy();
  expect(screen.getByText(t('history.noSession'))).toBeTruthy();
  await pick('2026-12-12', false);
  expect(screen.getByText(t('history.empty'))).toBeTruthy();
  expect(screen.queryByText('0 dk')).toBeNull();
  await pick('2026-12-13', true);
  expect(screen.getByText('0 dk')).toBeTruthy();
});

it('uses the eight daily fields followed by energy and mood', () => {
  expect(HISTORY_KEYS).toEqual([
    'sleepQuality', 'stress', 'fatigue', 'focus',
    'sleepHours', 'screenTimeMin', 'shortVideoMin', 'workHours',
    'energy', 'mood',
  ]);
});

it.each(['en', 'tr'] as const)('shows both original rating scales on one date in %s', async (language) => {
  setLanguage(language);
  const log = emptyLog(today, '');
  log.focus = 0;
  log.legacyRatings.focus = 4;
  log.legacyRatings.energy = 2.75;
  mockLogs = [log];
  await open();
  expect(screen.getByText('0/10')).toBeTruthy();
  expect(screen.getByText(t('rhythm.week.legacyRating', { n: '4' }))).toBeTruthy();
  expect(screen.getByText(t('rhythm.week.legacyRating', { n: '2.75' }))).toBeTruthy();
  expect(screen.getAllByText(t('lifestyle.focus'))).toHaveLength(2);
  expect(screen.queryByText(t('history.retired'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.activity'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.caffeine'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.longVideo'))).toBeNull();
});

it('marks legacy-only and retired-only dates and labels retired values', async () => {
  const old = emptyLog('2026-12-12', '');
  old.legacyRatings.stress = 5;
  const archived = emptyLog('2026-12-13', '');
  archived.activityMin = 0;
  archived.caffeineCups = 1.5;
  archived.longVideoMin = 45;
  mockLogs = [old, archived, emptyLog(today, '')];
  await open();
  expect(screen.getByText(t('history.retired'))).toBeTruthy();
  expect(screen.getByText(t('lifestyle.activity'))).toBeTruthy();
  expect(screen.getByText(t('lifestyle.caffeine'))).toBeTruthy();
  expect(screen.getByText(t('lifestyle.longVideo'))).toBeTruthy();
  expect(screen.getByText('0 min')).toBeTruthy();
  expect(screen.getByText('1.5 cups')).toBeTruthy();
  expect(screen.getByText('45 min')).toBeTruthy();

  await pick('2026-12-12', true);
  expect(screen.getByText('5/5 (previous scale)')).toBeTruthy();
  expect(screen.queryByText(t('history.retired'))).toBeNull();
  expect(screen.queryByText('5/10')).toBeNull();

  // An empty row for today is not an entry: the date is never marked as recorded.
  const todayLabel = formatDate(today, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
  expect(screen.queryByLabelText(`${todayLabel}. ${t('history.recorded')}`)).toBeNull();
  await pick('2026-12-13', true);
  expect(screen.getByText(t('history.retired'))).toBeTruthy();
});

it('shows only the retired fields that have a recorded value', async () => {
  setLanguage('tr');
  mockLogs = [{ ...emptyLog(today, ''), caffeineCups: 0 }];
  await open();
  expect(screen.getByText('Artık kaydedilmiyor')).toBeTruthy();
  expect(screen.getByText(t('lifestyle.caffeine'))).toBeTruthy();
  expect(screen.getByText(`0 ${t('lifestyle.cupsUnit')}`)).toBeTruthy();
  expect(screen.queryByText(t('lifestyle.activity'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.longVideo'))).toBeNull();
});

it('shows each task, check context and interrupted repeats with no new score', async () => {
  const runs = demo.sessions.slice(-4).map((s) => ({ ...s, isDemo: false, provenance: 'local' as const, consistency: 'consistent' as const, consistencyReason: null, batteryId: 'first', localDate: today }));
  mockSessions = [...runs, { ...runs[0]!, id: 'one', batteryId: null, mode: 'single', startedAtUtc: today + 'T20:20:00Z', status: 'interrupted', quality: 'invalid' }];
  jest.mocked(runChecksRepo.get).mockResolvedValueOnce({
    batteryId: 'first', localDate: today, createdAtUtc: today, focus: 'focused', setting: 'quiet', isDemo: false,
  });
  await open();
  expect(await screen.findByText(t('check.resultNote', {
    items: [t('check.resultFocus.focused'), t('check.resultSetting.quiet')].join(', '),
  }))).toBeTruthy();
  for (const s of runs) expect(screen.getAllByText(t(`tasks.${s.assessmentId}.name`), { exact: false }).length).toBeGreaterThan(0);
  expect(screen.getByText(t('history.repeat'), { exact: false })).toBeTruthy();
  expect(screen.getByText(t('result.invalidReason.interrupted'))).toBeTruthy();
  expect(screen.queryByText(/MindIndex/)).toBeNull();
  expect(runChecksRepo.get).toHaveBeenCalledTimes(1);
});

it.each([
  ['a limited run', 9, 6, 'fair'],
  ['a run stored as invalid', 8, 7, 'good'],
] as const)('states the missed signals of %s', async (_name, hits, missed, timing) => {
  const run = reactionRun(today, hits, missed, timing);
  expect(run.status).toBe(timing === 'fair' ? 'completed' : 'invalid');
  mockSessions = [run];
  jest.mocked(runChecksRepo.get).mockResolvedValue(null);
  jest.mocked(sessionsRepo.get).mockResolvedValueOnce(run);
  await open();
  expect(await screen.findByText(t('results.reaction', { missed, n: 15 }))).toBeTruthy();
  expect(sessionsRepo.get).toHaveBeenCalledWith(run.id, true);
  if (timing === 'fair') {
    expect(screen.getByText('300 ms')).toBeTruthy();
    expect(screen.getByText(t('quality.limited'))).toBeTruthy();
  } else {
    expect(screen.getByText(t('result.invalidTask'))).toBeTruthy();
    expect(screen.queryByText('300 ms')).toBeNull();
    for (const reason of run.invalidReasons) expect(screen.getByText(t(`result.invalidReason.${reason}` as never))).toBeTruthy();
  }
});

it('never reads a personal check or renders personal entries in demo', async () => {
  mockIsDemo = true;
  mockSessions = [...demo.sessions, { ...demo.sessions[0]!, id: 'private', isDemo: false, provenance: 'local' as const, consistency: 'consistent' as const, consistencyReason: null, localDate: today, mode: 'single' }];
  mockLogs = [{ ...emptyLog(today, ''), caffeineCups: 4 }];
  await open();
  expect(screen.getByText(t('history.mode.daily'))).toBeTruthy();
  expect(screen.queryByText(t('history.mode.single'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.caffeine'))).toBeNull();
  expect(runChecksRepo.get).not.toHaveBeenCalled();
});

it('aligns Mondays, handles leap days and never offers future dates', () => {
  const page = calendarPage('2024-02-28', '2024-03-05', '2024-02-03', false);
  expect(page.dates[3]).toBe('2024-02-01');
  expect(page.dates).toContain('2024-02-29');
  expect(page.previous).toBeNull();
  expect(page.next).toBe('2024-03-01');
  const week = calendarPage('2024-03-05', '2024-03-05', '2024-02-03', true);
  expect(week.dates.filter(Boolean)).toEqual(['2024-03-04', '2024-03-05']);
  expect(week.next).toBeNull();
  expect(week.previous).toBe('2024-03-03');
});

it('preserves original local time and filters future or empty entries', () => {
  const run = { ...demo.sessions[0]!, startedAtUtc: '2026-12-13T23:40:03Z', utcOffsetMin: 330 };
  expect(recordedTime(run)).toBe('05:10');
  const index = historyIndex(today, true, [{ ...run, localDate: '2026-12-15' }], [{ ...emptyLog(today, ''), isDemo: true }]);
  expect(index.dates.size).toBe(0);
});

it('ignores impossible dates when choosing the first and last available day', () => {
  const corrupt = { ...demo.sessions[0]!, localDate: '2026-02-30', isDemo: false, provenance: 'local' as const, consistency: 'consistent' as const, consistencyReason: null };
  const log = { ...emptyLog('0000-00-00', ''), stress: 3 };
  const valid = { ...emptyLog('2026-01-10', ''), shortVideoMin: 0 };
  const index = historyIndex(today, false, [corrupt], [log, valid]);
  expect(index.earliest).toBe(valid.localDate);
  expect(index.latest).toBe(valid.localDate);
  expect(index.dates.size).toBe(1);
});


async function openTrends() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  mockAnalytics = buildAnalytics(
    mockSessions.filter((s) => s.isDemo === mockIsDemo), today, [],
  );
  await render(
    <QueryClientProvider client={client}>
      <Trends />
    </QueryClientProvider>,
  );
}

it('shows one shared legend for the recent results, no index chart, and keeps day history closed', async () => {
  mockIsDemo = true;
  mockSessions = demo.sessions;
  mockLogs = demo.logs;
  await openTrends();
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expect(screen.getAllByText(t('trends.recentLegend'), { exact: false })).toHaveLength(1);
  expect(screen.queryByText(/MindIndex/)).toBeNull();
  expect(screen.getByText(t('history.title'))).toBeTruthy();
  expect(runChecksRepo.get).not.toHaveBeenCalled();
});

it('keeps each task calibration marker and hides the legend while no range exists', async () => {
  mockSessions = demo.sessions.slice(-4).map((s) => ({
    ...s, isDemo: false, provenance: 'local' as const, consistency: 'consistent' as const, consistencyReason: null, batteryId: 'first', localDate: today,
  }));
  await openTrends();
  expect(screen.queryByText(/MindIndex/)).toBeNull();
  expect(screen.queryByText(t('trends.recentLegend'), { exact: false })).toBeNull();
  expect(screen.getAllByText(t('quality.calibrating'))).toHaveLength(4);
  expect(screen.queryByText(t('common.demoBadge'))).toBeNull();
  expect(runChecksRepo.get).not.toHaveBeenCalled();
});

it.each(['en', 'tr'] as const)('says that a value on a chart is a limited measurement (%s)', async (language) => {
  setLanguage(language);
  mockSessions = [reactionRun(today, 9, 6, 'fair')];
  mockLogs = [{ ...emptyLog(today, ''), shortVideoMin: 30 }];
  await openTrends();
  const day = formatDate(today);
  expect(screen.getByText(`${day} · ${t('quality.limited')}`)).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: t('trends.compare') }));
  await fireEvent.press(screen.getByRole('button', { name: t('domains.attention'), expanded: false }));
  await fireEvent.press(screen.getByRole('radio', { name: t('domains.reaction') }));
  expect(screen.getByText(`${t('common.ms', { n: 300 })} · ${t('quality.limited')}`)).toBeTruthy();
});

it('explains the shading only when a chart also holds results from another set-up', async () => {
  const dates = Array.from({ length: 9 }, (_, i) => `2026-12-${String(6 + i).padStart(2, '0')}`);
  mockSessions = dates.map((date, i) => countRun('sustained_attention', date, i % 3, 1));
  await openTrends();
  expect(screen.getByText(t('trends.recentLegend'), { exact: false })).toBeTruthy();
  expect(screen.queryByText(t('trends.recentLegendSetup'), { exact: false })).toBeNull();
  await screen.unmount();
  mockSessions.unshift(countRun('sustained_attention', '2026-12-05', 1, 1, { install: 'old phone' }));
  await openTrends();
  expect(screen.getByText(t('trends.recentLegendSetup'), { exact: false })).toBeTruthy();
});

it('uses period-specific lifestyle copy and updates it with the selected range', async () => {
  setLanguage('tr');
  mockLogs = [{ ...emptyLog('2026-11-25', ''), sleepHours: 8 }];
  await openTrends();
  expect(screen.queryByText(t('trends.lifestyleEmpty'))).toBeNull();
  await fireEvent.press(screen.getByRole('radio', { name: t('trends.range.d7') }));
  expect(screen.getByText('Bu dönemde kayıt yok.')).toBeTruthy();
  expect(screen.queryByText('Bugün için kayıt yok.')).toBeNull();
  await fireEvent.press(screen.getByRole('radio', { name: t('trends.range.d30') }));
  expect(screen.queryByText(t('trends.lifestyleEmpty'))).toBeNull();
  expect(screen.queryByText(/MindIndex/)).toBeNull();
});

it('keeps both graphs on one day, including a real zero and a gap, and resets on range change', async () => {
  setLanguage('tr');
  mockLogs = [{ ...emptyLog(today, ''), shortVideoMin: 0, sleepHours: 7 }];
  await openTrends();
  await fireEvent.press(screen.getByRole('radio', { name: t('trends.compare') }));
  expect(screen.getByText('0 dk')).toBeTruthy();
  expect(screen.getByText(t('trends.noOverlap'))).toBeTruthy();
  expect(screen.getByRole('button', { name: t('trends.next') }).props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByRole('button', { name: t('trends.previous') }));
  expect(screen.getAllByText(t('chartText.gap'))).toHaveLength(2);
  expect(screen.queryByText('0 dk')).toBeNull();
  await fireEvent.press(screen.getByRole('radio', { name: t('trends.range.d7') }));
  expect(screen.getByText('0 dk')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: t('chartText.shortVideoMin'), expanded: false }));
  await fireEvent.press(screen.getByRole('radio', { name: t('chartText.sleepHours') }));
  expect(screen.getByText('7 sa')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: t('domains.attention'), expanded: false }));
  await fireEvent.press(screen.getByRole('radio', { name: t('domains.reaction') }));
  expect(screen.getByText(new RegExp(t('trends.reactionHint')))).toBeTruthy();
  expect(screen.queryByText(/MindIndex/)).toBeNull();
});

it('selects the latest shared day, preserving demo labels and independent values', async () => {
  mockIsDemo = true;
  mockSessions = demo.sessions;
  mockLogs = demo.logs;
  await openTrends();
  await fireEvent.press(screen.getByRole('radio', { name: t('trends.compare') }));
  const shared = mockAnalytics.tasks.sustained_attention.points.filter((p) =>
    p.localDate >= '2026-11-15' && mockLogs.some((l) => l.localDate === p.localDate && l.shortVideoMin != null));
  const dates = [...new Set(shared.map((p) => p.localDate))].sort();
  expect(dates.length).toBeGreaterThan(0);
  expect(screen.getByText(t('trends.shared', { n: dates.length }))).toBeTruthy();
  expect(screen.getByText(formatDate(dates.at(-1)!, { day: 'numeric', month: 'long', year: 'numeric' }))).toBeTruthy();
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: t('trends.charts') }));
  expect(screen.getByText(t('trends.recentLegend'), { exact: false })).toBeTruthy();
});

it('keeps the inspected day when either measure changes and announces each arrow step', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  mockLogs = [
    { ...emptyLog(today, ''), shortVideoMin: 0 },
    { ...emptyLog('2026-12-13', ''), sleepHours: 7 },
  ];
  await openTrends();
  await fireEvent.press(screen.getByRole('radio', { name: t('trends.compare') }));
  await fireEvent.press(screen.getByRole('button', { name: t('trends.previous') }));
  const day = formatDate('2026-12-13', { day: 'numeric', month: 'long', year: 'numeric' });
  expect(screen.getByText(day)).toBeTruthy();
  expect(announce).toHaveBeenCalledWith(t('trends.dayReadout', {
    date: day, habit: t('chartText.shortVideoMin'), log: t('chartText.gap'),
    task: t('domains.attention'), value: t('chartText.gap'),
  }));
  await fireEvent.press(screen.getByRole('button', { name: t('chartText.shortVideoMin'), expanded: false }));
  await fireEvent.press(screen.getByRole('radio', { name: t('chartText.sleepHours') }));
  expect(screen.getByText(day)).toBeTruthy();
  expect(screen.getByText(formatLifestyle('sleepHours', 7))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: t('domains.attention'), expanded: false }));
  await fireEvent.press(screen.getByRole('radio', { name: t('domains.reaction') }));
  expect(screen.getByText(day)).toBeTruthy();
  announce.mockRestore();
});

it('keeps showing loaded records with a neutral notice when a refresh fails', async () => {
  mockStale = true;
  await openTrends();
  expect(screen.getByText(t('common.staleBody'))).toBeTruthy();
  expect(screen.getByRole('button', { name: t('common.retry') })).toBeTruthy();
  expect(screen.getByText(t('trends.title'))).toBeTruthy();
});

it('counts no future-dated session and bounds the All range against an ancient log', async () => {
  const runs = demo.sessions.slice(-4).map((s) => ({ ...s, isDemo: false, provenance: 'local' as const, consistency: 'consistent' as const, consistencyReason: null, batteryId: 'first', localDate: today }));
  mockSessions = [...runs, ...runs.map((s) => ({ ...s, id: `${s.id}-future`, batteryId: 'later', localDate: '2026-12-20' }))];
  mockLogs = [{ ...emptyLog('1850-01-01', ''), sleepHours: 8 }, { ...emptyLog(today, ''), sleepHours: 7 }];
  await openTrends();
  expect(screen.getByText(`${tPlural('trends.sessionsInRange', 1)} · ${t('trends.gapNote')}`)).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: t('trends.range.all') }));
  expect(screen.getByText(`${tPlural('trends.sessionsInRange', 1)} · ${t('trends.gapNote')}`)).toBeTruthy();
  expect(screen.getByText(formatLifestyle('sleepHours', 7))).toBeTruthy();
  expect(screen.queryByText(t('trends.lifestyleEmpty'))).toBeNull();
});

describe('unverified history (P0-4)', () => {
  const last = demo.sessions.slice(-4);
  const restored = last.map((s) => ({
    ...s, isDemo: false, provenance: 'restored' as const,
    consistency: 'not_verifiable' as const, consistencyReason: 'version' as const,
  }));

  it('lists excluded sessions with their raw value and no score, never as verified', async () => {
    mockSessions = [
      ...restored.slice(0, 3),
      { ...restored[3]!, provenance: 'unknown', consistency: 'inconsistent', consistencyReason: 'mismatch' },
    ];
    await openTrends();
    expect(screen.getByText(t('trends.excludedTitle'))).toBeTruthy();
    expect(screen.getByText(t('trends.excludedNote'))).toBeTruthy();
    expect(screen.getAllByText(`${t('trends.excludedRestored')} · ${t('history.excluded.version')}`)).toHaveLength(3);
    expect(screen.getByText(`${t('trends.excludedEarlier')} · ${t('history.excluded.mismatch')}`)).toBeTruthy();
    const s = mockSessions[0]!;
    expect(screen.getByText(`${formatDate(s.localDate)} · ${t(`tasks.${s.assessmentId}.name`)}`)).toBeTruthy();
    // Nothing is scored: no composite and no per-task chart points.
    expect(screen.queryByText(/MindIndex/)).toBeNull();
    expect(mockAnalytics.tasks.reaction_time.points).toEqual([]);
    expect(screen.queryByText(/\bverified\b/i)).toBeNull();
  });

  it('shows no section when every session is consistency-checked', async () => {
    mockSessions = last.map((s) => ({ ...s, isDemo: false, provenance: 'local' as const, consistency: 'consistent' as const, consistencyReason: null }));
    await openTrends();
    expect(screen.queryByText(t('trends.excludedTitle'))).toBeNull();
  });

  it('marks an excluded session in day history with the reason', async () => {
    mockSessions = restored;
    jest.mocked(runChecksRepo.get).mockResolvedValue(null);
    await open();
    expect(screen.getAllByText(`${t('trends.excludedRestored')} · ${t('history.excluded.version')}`)).toHaveLength(restored.length);
  });

  it('keeps the provenance of a consistency-checked restored or earlier session, never "verified"', async () => {
    mockSessions = [
      { ...restored[0]!, consistency: 'consistent', consistencyReason: null },
      { ...restored[1]!, provenance: 'unknown', consistency: 'consistent', consistencyReason: null },
      { ...restored[2]!, provenance: 'local', consistency: 'consistent', consistencyReason: null },
    ];
    jest.mocked(runChecksRepo.get).mockResolvedValue(null);
    await open();
    expect(screen.getByText(t('history.checkedRestored'))).toBeTruthy();
    expect(screen.getByText(t('history.checkedEarlier'))).toBeTruthy();
    expect(screen.queryByText(/\bverified\b/i)).toBeNull();
  });

  it('labels an excluded local session as recorded on this device', async () => {
    mockSessions = [{ ...restored[0]!, provenance: 'local', consistency: 'inconsistent', consistencyReason: 'mismatch' }];
    await openTrends();
    expect(screen.getByText(`${t('trends.excludedLocal')} · ${t('history.excluded.mismatch')}`)).toBeTruthy();
  });

  it('lists excluded practice, interrupted and future-dated runs with provenance and reason, never scored (review I3)', async () => {
    mockSessions = [
      { ...restored[0]!, id: 'x-practice', mode: 'single', batteryId: null },
      { ...restored[1]!, id: 'x-interrupted', status: 'interrupted', quality: 'invalid', metrics: {}, provenance: 'unknown', consistency: 'inconsistent', consistencyReason: 'mismatch' },
      { ...restored[2]!, id: 'x-future', localDate: '2026-12-30', startedAtUtc: '2026-12-30T09:00:00.000Z', provenance: 'local', consistencyReason: 'malformed' },
    ];
    await openTrends();
    const p = mockSessions[0]!;
    expect(screen.getByText(`${formatDate(p.localDate)} · ${t(`tasks.${p.assessmentId}.name`)} · ${t('history.mode.single')}`)).toBeTruthy();
    expect(screen.getByText(`${t('trends.excludedRestored')} · ${t('history.excluded.version')}`)).toBeTruthy();
    expect(screen.getByText(`${t('trends.excludedEarlier')} · ${t('history.excluded.mismatch')}`)).toBeTruthy();
    expect(screen.getByText(`${t('trends.excludedLocal')} · ${t('history.excluded.malformed')}`)).toBeTruthy();
    expect(screen.getAllByText(t('result.invalidTask')).length).toBeGreaterThanOrEqual(1);
    expect(mockAnalytics.unverified).toHaveLength(3);
    expect(screen.queryByText(/MindIndex/)).toBeNull();
  });

  it('never marks demo sessions', async () => {
    mockIsDemo = true;
    mockSessions = last;
    await open();
    expect(screen.queryByText(new RegExp(t('trends.excludedRestored')))).toBeNull();
    expect(screen.queryByText(new RegExp(t('trends.excludedEarlier')))).toBeNull();
  });
});

it('draws a marked day in every chart, also in Compare, and lists it once', async () => {
  mockIsDemo = true;
  mockSessions = demo.sessions;
  mockLogs = demo.logs;
  mockMarkers = [{
    id: 'm', kind: 'consistent_sleep', ...markerPeriods('2026-12-08'), status: 'active',
    createdAtUtc: '2026-12-08T09:00:00.000Z', endedAtUtc: null, ifThenPlan: null, setupDone: [], isDemo: true,
  }];
  /** Vertical lines of marked days on screen, by their dash pattern. */
  type Node = { props: Record<string, unknown>; children: unknown[] };
  const count = (node: unknown): number => typeof node !== 'object' || node === null ? 0
    : Number(String((node as Node).props.strokeDasharray) === '7,4') + ((node as Node).children ?? []).reduce<number>((n, c) => n + count(c), 0);
  const lines = () => count(screen.root);
  await openTrends();
  const layout = async () => {
    for (const plot of screen.getAllByRole('image')) {
      await fireEvent(plot, 'layout', { nativeEvent: { layout: { width: 320, height: 140, x: 0, y: 0 } } });
    }
  };
  await layout();
  expect(lines()).toBe(5);
  expect(screen.getAllByText(new RegExp(t('changes.kinds.consistent_sleep')))).toHaveLength(1);
  await fireEvent.press(screen.getByText(t('trends.compare')));
  await layout();
  expect(lines()).toBe(2);
  expect(screen.getAllByText(new RegExp(t('changes.kinds.consistent_sleep')))).toHaveLength(1);
});
