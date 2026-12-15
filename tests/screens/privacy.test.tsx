import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement } from 'react';

import Assess from '@/app/(tabs)/assess';
import Today from '@/app/(tabs)/today';
import Assessment from '@/app/assessment/[mode]';
import NewExperiment from '@/app/experiments/new';
import LifestyleScreen from '@/app/lifestyle';
import Result from '@/app/result/[batteryId]';
import GuideDomain from '@/app/guide/[domain]';
import TaskDetail from '@/app/task/[id]';
import { guide } from '@/content/guide';
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { buildAssociations } from '@/features/analytics/associations';
import { MilestonesSection } from '@/features/dashboard/Milestones';
import { StorageGate } from '@/features/data/StorageGate';
import { generateDemo } from '@/features/demo/generateDemo';
import { setLanguage, t } from '@/i18n';
import { getDb } from '@/services/database/db';
import { baselineEventsRepo, runChecksRepo, sessionsRepo } from '@/services/database/repositories';

const mockDemo = generateDemo('2026-12-14');
const mockCalibrated = buildAnalytics(mockDemo.sessions, '2026-12-14', []);
const mockPatterns = buildAssociations(mockCalibrated, mockDemo.logs);
let mockAnalytics = mockCalibrated;
let mockPersonalSessions: typeof mockDemo.sessions = [];
let mockParams: Record<string, string>;
let mockIsDemo: boolean;

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/data/hooks', () => ({
  useSessions: () => ({ data: mockIsDemo ? mockDemo.sessions : mockPersonalSessions }),
  useAnalytics: () => ({ data: mockAnalytics, refetch: jest.fn() }),
  useLifestyleLogs: () => ({ data: mockIsDemo ? mockDemo.logs : [], refetch: jest.fn() }),
  useExperiments: () => ({ data: [] }),
  useExperimentDays: () => ({ data: [] }),
  useAssociations: () => mockIsDemo ? mockPatterns : undefined,
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: mockIsDemo }),
}));
jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));
jest.mock('@/services/device', () => ({ newId: () => 'battery-a', randomSeed: () => 32 }));
jest.mock('@/services/database/repositories', () => ({
  baselineEventsRepo: { list: jest.fn() },
  runChecksRepo: { get: jest.fn(), save: jest.fn().mockResolvedValue(undefined) },
  sessionsRepo: { get: jest.fn(), byBattery: jest.fn() },
}));

async function show(page: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockIsDemo = false;
  mockAnalytics = mockCalibrated;
  mockPersonalSessions = [];
  setLanguage('en');
});

it('requires safe storage before input and supports a non-destructive retry', async () => {
  setLanguage('tr');
  jest.mocked(getDb)
    .mockRejectedValueOnce(new Error('private native details'))
    .mockResolvedValueOnce({} as Awaited<ReturnType<typeof getDb>>);
  await show(<StorageGate><Assessment /></StorageGate>);
  expect(await screen.findByText(t('common.storageError'))).toBeTruthy();
  expect(screen.queryByText('private native details')).toBeNull();
  expect(screen.queryByText(t('check.title'))).toBeNull();
  mockParams = { mode: 'daily' };
  await fireEvent.press(screen.getByText(t('common.retry')));
  expect(await screen.findByText(t('check.title'))).toBeTruthy();
});

it.each(['daily', 'full'])('%s pre-check is optional and reveals the first task only after skip', async (mode) => {
  mockParams = { mode };
  await show(<Assessment />);
  expect(screen.getByText(t('check.title'))).toBeTruthy();
  expect(screen.queryByText(t('tasks.reaction_time.name'), { exact: false })).toBeNull();
  expect(screen.queryByText(t('assess.tip1'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('assess.tips'), expanded: false }));
  expect(screen.getByText(t('assess.tip1'))).toBeTruthy();
  expect(screen.getByText(t('assess.tip2'))).toBeTruthy();
  expect(screen.getByText(t('assess.tip3'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: t('assess.tips'), expanded: true }));
  expect(screen.queryByText(t('assess.tip1'))).toBeNull();
  await fireEvent.press(screen.getByText(t('check.focusOptions.focused')));
  await fireEvent.press(screen.getByText(t('check.skip')));
  expect(runChecksRepo.save).not.toHaveBeenCalled();
  expect(screen.getByText(t('tasks.startPractice'))).toBeTruthy();
  expect(screen.getByText(t('tasks.reaction_time.name'))).toBeTruthy();
});

it('keeps a partial answer as context and starts practice even if saving fails', async () => {
  setLanguage('tr');
  mockParams = { mode: 'daily' };
  jest.mocked(runChecksRepo.save).mockRejectedValueOnce(new Error('offline'));
  await show(<Assessment />);
  await fireEvent.press(screen.getByText(t('check.settingOptions.quiet')));
  await fireEvent.press(screen.getByText(t('check.continue')));
  expect(runChecksRepo.save).toHaveBeenCalledWith(expect.objectContaining({
    batteryId: 'battery-a', setting: 'quiet', focus: null, isDemo: false,
  }));
  expect(screen.getByText(t('tasks.startPractice'))).toBeTruthy();
});

it('prevents assessment writes through deep links while exploring the demo', async () => {
  mockIsDemo = true;
  mockParams = { mode: 'daily' };
  await show(<Assessment />);
  expect(screen.getByText(t('common.demoNote'))).toBeTruthy();
  expect(screen.queryByText(t('check.title'))).toBeNull();
  expect(runChecksRepo.save).not.toHaveBeenCalled();
});

it.each([LifestyleScreen, NewExperiment, Result])('blocks personal reads and writes on demo deep links (%p)', async (Page) => {
  mockIsDemo = true;
  mockParams = { batteryId: 'sample' };
  await show(<Page />);
  expect(screen.getByText(t('common.demoNote'))).toBeTruthy();
  expect(sessionsRepo.get).not.toHaveBeenCalled();
  expect(sessionsRepo.byBattery).not.toHaveBeenCalled();
  expect(runChecksRepo.get).not.toHaveBeenCalled();
});

it('does not fetch personal recalibration dates while viewing the demo', async () => {
  mockIsDemo = true;
  const { useBaselineEvents } = jest.requireActual<typeof import('@/features/data/hooks')>('@/features/data/hooks');
  function Events() {
    const events = useBaselineEvents();
    return events.isSuccess ? <MilestonesSection /> : null;
  }
  await show(<Events />);
  expect(await screen.findByText(t('common.demoBadge'))).toBeTruthy();
  expect(baselineEventsRepo.list).not.toHaveBeenCalled();
});

it.each([true, false])('keeps the daily index off Result and limits bands to matching runs (matches: %s)', async (matches) => {
  expect(mockAnalytics.todayComposite?.status).toBe('ok');
  const batteryId = matches ? 'demo-2026-12-14' : mockDemo.sessions[0]!.batteryId!;
  mockParams = { batteryId };
  const rows = mockDemo.sessions.filter((s) => s.batteryId === batteryId).map((s) => ({ ...s, isDemo: false }));
  jest.mocked(sessionsRepo.byBattery).mockResolvedValueOnce(rows);
  await show(<Result />);
  expect(await screen.findByText(t('tasks.batteryDone'))).toBeTruthy();
  expect(screen.queryByText(t('today.indexLabel'))).toBeNull();
  expect(screen.queryByText(t('today.indexCaption'))).toBeNull();
  expect(screen.queryByText(t('today.lifestyleCta'))).toBeNull();
  expect(screen.getByText(t('result.finish'))).toBeTruthy();
  expect(runChecksRepo.get).not.toHaveBeenCalled();
  expect(screen.getAllByText(t('anatomy.title'))).toHaveLength(rows.length);
  expect(sessionsRepo.get).not.toHaveBeenCalled();
  const bands = (['above_usual', 'within_usual', 'below_usual'] as const)
    .flatMap((band) => screen.queryAllByText(t(`today.bands.${band}`)));
  if (matches) expect(bands.length).toBeGreaterThan(0);
  else expect(bands).toHaveLength(0);
});

it('returns an empty state for an unavailable result instead of presenting a score', async () => {
  mockParams = { batteryId: 'session:unavailable' };
  jest.mocked(sessionsRepo.get).mockResolvedValueOnce(null);
  await show(<Result />);
  expect(await screen.findByText(t('result.unavailable'))).toBeTruthy();
  expect(screen.queryByText(t('today.indexLabel'))).toBeNull();
});

it('offers a way out of an invalid single-task link', async () => {
  mockParams = { mode: 'single', task: 'unavailable' };
  await show(<Assessment />);
  await fireEvent.press(screen.getByText(t('common.close')));
  expect(router.back).toHaveBeenCalled();
});

it('single task practice bypasses the check', async () => {
  mockParams = { mode: 'single', task: 'reaction_time' };
  await show(<Assessment />);
  expect(screen.queryByText(t('check.title'))).toBeNull();
  expect(screen.getByText(t('tasks.startPractice'))).toBeTruthy();
});

it.each(DOMAIN_IDS)('labels demo patterns and prevents experiment creation on %s', async (domain) => {
  mockIsDemo = true;
  mockParams = { domain };
  setLanguage('tr');
  await show(<GuideDomain />);
  expect(screen.getByText(guide().domains[domain].measures)).toBeTruthy();
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expect(screen.queryByText(t('guide.tryIt'))).toBeNull();
  expect(screen.queryByText(t('guide.yourData'))).toBeNull();
  if (domain === 'reaction') expect(screen.getAllByText(t('guide.demoData')).length).toBeGreaterThan(0);
});

it('shows sample history without inventing zero trials or allowing practice', async () => {
  mockIsDemo = true;
  mockParams = { id: 'reaction_time' };
  await show(<TaskDetail />);
  expect(screen.getByText(t('task.demoTrials'))).toBeTruthy();
  expect(screen.queryByText(t('task.practice'))).toBeNull();
  expect(sessionsRepo.get).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(t('task.guide')));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/guide/[domain]', params: { domain: 'reaction' } });
});

it('rejects non-task object properties in deep links', async () => {
  mockParams = { id: 'constructor' };
  await show(<TaskDetail />);
  expect(screen.getByText(t('common.errorTitle'))).toBeTruthy();
});

it('marks Profile milestones as examples and shows cumulative days', async () => {
  mockIsDemo = true;
  await show(<MilestonesSection />);
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expect(screen.queryByText(t('milestones.days_30'))).toBeNull();
  expect(screen.queryByText(t('milestones.note'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('milestones.title'), expanded: false }));
  expect(screen.getByText(t('milestones.days_30'))).toBeTruthy();
  expect(screen.queryByText(t('milestones.days_100'))).toBeNull();
  expect(screen.getByText(t('milestones.note'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: t('milestones.title'), expanded: true }));
  expect(screen.queryByText(t('milestones.days_30'))).toBeNull();
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
});

it('shows the baseline tally and links to the latest personal assessment without exposing a score', async () => {
  const first = mockDemo.sessions[0]!;
  mockPersonalSessions = mockDemo.sessions
    .filter((s) => s.batteryId === first.batteryId)
    .map((s) => ({ ...s, isDemo: false }));
  mockAnalytics = buildAnalytics(mockPersonalSessions, first.localDate, []);
  expect(mockAnalytics.overallBaselineStatus).toBe('calibrating');
  await show(<Today />);
  expect(screen.getByText(t('today.establishing'))).toBeTruthy();
  expect(screen.getByText(t('today.calibrationDays', {
    done: mockAnalytics.calibrationDone,
    total: mockAnalytics.calibrationRequired,
  }), { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByText(t('today.indexCaption'))).toBeNull();
  expect(screen.queryByText(t('today.bands.within_usual'))).toBeNull();
  expect(screen.queryByText(t('today.bands.above_usual'))).toBeNull();
  expect(screen.queryByText(t('today.bands.below_usual'))).toBeNull();
  expect(screen.getAllByText(t('today.lifestyleCta'))).toHaveLength(1);
  expect(screen.getByText(t('rhythm.checkInTitle'))).toBeTruthy();
  await fireEvent.press(screen.getByText(t('today.latestResult')));
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/result/[batteryId]',
    params: { batteryId: first.batteryId },
  });
});

it('keeps task charts reachable from a closed task list on Today', async () => {
  mockIsDemo = true;
  await show(<Today />);
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expect(screen.queryByText(t('today.latestResult'))).toBeNull();
  expect(screen.queryByText(t('rhythm.checkInTitle'))).toBeNull();
  expect(screen.queryByText(t('today.indexCaption'))).toBeNull();
  expect(screen.queryByText(t('domains.reaction'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('today.domains'), expanded: false }));
  await fireEvent.press(screen.getByText(t('domains.reaction')));
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/task/[id]',
    params: { id: 'reaction_time' },
  });
  expect(sessionsRepo.get).not.toHaveBeenCalled();
  expect(sessionsRepo.byBattery).not.toHaveBeenCalled();
});

it('keeps Assess compact and explains single-task eligibility before practice', async () => {
  await show(<Assess />);
  expect(screen.getByText(t('today.ctaDailyMeta'))).toBeTruthy();
  expect(screen.getByText(t('assess.fullBody'))).toBeTruthy();
  expect(screen.getByText(t('assess.singleBody'))).toBeTruthy();
  expect(screen.queryByText(t('assess.tips'))).toBeNull();
  expect(screen.queryByText(t('assess.tip1'))).toBeNull();
  for (const id of BATTERY_ORDER) {
    expect(screen.getByText(t(`tasks.${id}.name`))).toBeTruthy();
  }
  await fireEvent.press(screen.getByText(t('tasks.reaction_time.name')));
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/assessment/[mode]',
    params: { mode: 'single', task: 'reaction_time' },
  });
});

it('keeps practice unscored and measurement anatomy closed on Result', async () => {
  const session = {
    ...mockDemo.sessions[0]!,
    id: 'practice-example',
    mode: 'single' as const,
    batteryId: null,
    isDemo: false,
  };
  mockParams = { batteryId: `session:${session.id}` };
  jest.mocked(sessionsRepo.get).mockResolvedValueOnce(session);
  await show(<Result />);
  expect(await screen.findByText(t('result.practiceNote'))).toBeTruthy();
  expect(screen.queryByText(t('result.calibratingWhat'))).toBeNull();
  expect(screen.queryByText(t('today.indexLabel'))).toBeNull();
  expect(screen.queryByText(t('today.bands.within_usual'))).toBeNull();
  expect(screen.queryByText(t('today.bands.above_usual'))).toBeNull();
  expect(screen.queryByText(t('today.bands.below_usual'))).toBeNull();
  expect(screen.getByRole('button', {
    name: `${t('anatomy.title')} · ${t(`tasks.${session.assessmentId}.name`)}`,
    expanded: false,
  })).toBeTruthy();
  expect(sessionsRepo.get).toHaveBeenCalledTimes(1);
  expect(runChecksRepo.get).not.toHaveBeenCalled();
});

it('labels calibration results as raw and never presents a current score', async () => {
  const first = mockDemo.sessions[0]!;
  const rows = mockDemo.sessions
    .filter((s) => s.batteryId === first.batteryId)
    .map((s) => ({ ...s, isDemo: false }));
  mockAnalytics = buildAnalytics(rows, first.localDate, []);
  mockParams = { batteryId: first.batteryId! };
  jest.mocked(sessionsRepo.byBattery).mockResolvedValueOnce(rows);
  await show(<Result />);
  expect(await screen.findByText(t('result.calibratingWhat'))).toBeTruthy();
  expect(screen.queryByText(t('today.indexLabel'))).toBeNull();
  expect(screen.queryByText(t('result.practiceNote'))).toBeNull();
  expect(screen.queryByText(t('today.bands.within_usual'))).toBeNull();
  expect(screen.queryByText(t('today.bands.above_usual'))).toBeNull();
  expect(screen.queryByText(t('today.bands.below_usual'))).toBeNull();
  expect(screen.getAllByText(t('anatomy.title'))).toHaveLength(rows.length);
  expect(sessionsRepo.get).not.toHaveBeenCalled();
});
