import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactElement } from 'react';

import Assess from '@/app/(tabs)/assess';
import Today from '@/app/(tabs)/today';
import Assessment from '@/app/assessment/[mode]';
import ExperimentDetail from '@/app/experiments/[id]';
import NewExperiment from '@/app/experiments/new';
import ExperimentsIndex from '@/app/experiments/index';
import GuideIndex from '@/app/guide/index';
import About from '@/app/about';
import LifestyleScreen from '@/app/lifestyle';
import Result from '@/app/result/[batteryId]';
import GuideDomain from '@/app/guide/[domain]';
import TaskDetail from '@/app/task/[id]';
import { guide } from '@/content/guide';
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { ExperimentRecord } from '@/core/experiments';
import { DOMAIN_IDS } from '@/core/assessment-engine/types';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { EXPERIMENT_TEMPLATES } from '@/features/experiments/templates';
import { MilestonesSection } from '@/features/dashboard/Milestones';
import { StorageGate } from '@/features/data/StorageGate';
import { generateDemo } from '@/features/demo/generateDemo';
import { addDays } from '@/core/scoring-engine';
import { setLanguage, t, tPlural } from '@/i18n';
import { getDb } from '@/services/database/db';
import { baselineEventsRepo, experimentsRepo, runChecksRepo, sessionsRepo } from '@/services/database/repositories';

const mockDemo = generateDemo('2026-12-14');
const mockCalibrated = buildAnalytics(mockDemo.sessions, '2026-12-14', []);

let mockExperiments: ExperimentRecord[] = [];
let mockAnalytics = mockCalibrated;
let mockPersonalSessions: typeof mockDemo.sessions = [];
let mockParams: Record<string, string>;
let mockIsDemo: boolean;

jest.mock('react-native-gesture-handler');
jest.mock('react-native-reanimated', () => jest.requireActual('../helpers/scrubberReanimated'));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  usePreventRemove: () => jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/data/hooks', () => ({
  useSessions: () => ({ data: mockIsDemo ? mockDemo.sessions : mockPersonalSessions }),
  useAnalytics: () => ({ data: mockAnalytics, refetch: jest.fn() }),
  useLifestyleLogs: () => ({ data: mockIsDemo ? mockDemo.logs : [], refetch: jest.fn() }),
  useExperiments: () => ({ data: mockExperiments }),
  useExperimentDays: () => ({ data: [] }),

}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: mockIsDemo }),
}));
jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));
jest.mock('@/services/device', () => ({ newId: () => 'battery-a', randomSeed: () => 32 }));
jest.mock('@/services/database/repositories', () => ({
  baselineEventsRepo: { list: jest.fn() },
  experimentsRepo: { get: jest.fn() },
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
  mockExperiments = [];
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
  expect(screen.queryByText(t('lifestyle.title'))).toBeNull();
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

it.each(DOMAIN_IDS)('keeps evidence visible and prevents demo experiment creation on %s', async (domain) => {
  mockIsDemo = true;
  mockParams = { domain };
  setLanguage('tr');
  await show(<GuideDomain />);
  const d = guide().domains[domain];
  expect(screen.getByText(d.intro)).toBeTruthy();
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expect(screen.queryByText(d.measures)).toBeNull();
  expect(screen.queryByText(d.doesNotMeasure)).toBeNull();
  expect(screen.queryByText(d.weakEvidence)).toBeNull();
  expect(screen.queryByText(t('guide.tryIt'))).toBeNull();
  expect(screen.queryByText('Senin verinde')).toBeNull();
  expect(screen.queryByText('Örnek verilerde')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: t('guide.measures'), expanded: false }));
  expect(screen.getByText(d.measures)).toBeTruthy();
  expect(screen.getByText(d.doesNotMeasure)).toBeTruthy();

  for (const item of [...d.factors, ...d.actions]) {
    expect(screen.getAllByText(t(`guide.evidence.${item.evidence}`)).length).toBeGreaterThan(0);
    expect(screen.queryByText(item.body)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: item.title, expanded: false }));
    expect(screen.getByText(item.body)).toBeTruthy();
    expect(screen.queryByText(t('guide.tryIt'))).toBeNull();
    expect(screen.queryByText('Senin verinde')).toBeNull();
    expect(screen.queryByText('Örnek verilerde')).toBeNull();
  }

  await fireEvent.press(screen.getByRole('button', { name: t('guide.weakEvidence'), expanded: false }));
  expect(screen.getByText(d.weakEvidence)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: t('tabs.insights') }));
  expect(router.push).toHaveBeenCalledWith('/(tabs)/insights');
});

it('keeps guide navigation free of measurement excerpts and opens article bodies on demand', async () => {
  await show(<GuideIndex />);
  const g = guide();
  for (const domain of DOMAIN_IDS) {
    expect(screen.getByRole('button', { name: t(`domains.${domain}`) })).toBeTruthy();
    expect(screen.queryByText(g.domains[domain].intro)).toBeNull();
    expect(screen.queryByText(g.domains[domain].measures)).toBeNull();
  }
  expect(screen.queryByText(t('guide.sourcesIntro'))).toBeNull();
  expect(screen.getByRole('button', { name: t('guide.sources') })).toBeTruthy();
  const article = g.cards[0]!;
  expect(screen.queryByText(article.body)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: article.title, expanded: false }));
  expect(screen.getByText(article.body)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: article.title, expanded: true }));
  expect(screen.queryByText(article.body)).toBeNull();
});

it('shows the medical scope and keeps all five About sections available on demand', async () => {
  await show(<About />);
  expect(screen.getByText(t('onboarding.limits'))).toBeTruthy();
  for (const key of ['what', 'baseline', 'index', 'limits', 'never'] as const) {
    const title = t(`about.sections.${key}Title`);
    const body = t(`about.sections.${key}`);
    expect(screen.queryByText(body)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: title, expanded: false }));
    expect(screen.getByText(body)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: title, expanded: true }));
    expect(screen.queryByText(body)).toBeNull();
  }
});

it('offers a first experiment without an active-experiment warning', async () => {
  await show(<ExperimentsIndex />);
  expect(screen.getByText(t('experiments.intro'))).toBeTruthy();
  expect(screen.getByText(t('experiments.none'))).toBeTruthy();
  expect(screen.queryByText(t('experiments.oneAtATime'))).toBeNull();
  await fireEvent.press(screen.getByLabelText(t('experiments.start')));
  expect(router.push).toHaveBeenCalledWith('/experiments/new');
});

it('shows only the selected template description and folds optional experiment setup', async () => {
  await show(<NewExperiment />);
  for (const { kind } of EXPERIMENT_TEMPLATES) {
    expect(screen.getByRole('radio', { name: t(`experiments.kinds.${kind}.title`) })).toBeTruthy();
    expect(screen.queryByText(t(`experiments.kinds.${kind}.body`))).toBeNull();
  }
  expect(screen.queryByText(t('experiments.limits'))).toBeNull();
  expect(screen.getByText(t('experiments.before'))).toBeTruthy();
  expect(screen.getByText(t('experiments.during'))).toBeTruthy();

  const first = EXPERIMENT_TEMPLATES[0].kind;
  const second = EXPERIMENT_TEMPLATES[1].kind;
  await fireEvent.press(screen.getByRole('radio', { name: t(`experiments.kinds.${first}.title`) }));
  expect(screen.getByText(t(`experiments.kinds.${first}.body`))).toBeTruthy();
  expect(screen.queryByText(t(`experiments.kinds.${second}.body`))).toBeNull();
  expect(screen.queryByText(t('experiments.planStepHint'))).toBeNull();
  expect(screen.queryByText(t('experiments.setupStepHint'))).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: t('experiments.planStep'), expanded: false }));
  expect(screen.getByText(t('experiments.planStepHint'))).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(t('experiments.useExample')));
  expect(screen.getByDisplayValue(t(`experiments.kinds.${first}.ifThen`))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: t('experiments.setupStep'), expanded: false }));
  expect(screen.getByText(t('experiments.setupStepHint'))).toBeTruthy();

  await fireEvent.press(screen.getByRole('radio', { name: t(`experiments.kinds.${second}.title`) }));
  expect(screen.queryByText(t(`experiments.kinds.${first}.body`))).toBeNull();
  expect(screen.getByText(t(`experiments.kinds.${second}.body`))).toBeTruthy();
  expect(screen.queryByText(t('experiments.planStepHint'))).toBeNull();
  expect(screen.queryByText(t('experiments.setupStepHint'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('experiments.planStep'), expanded: false }));
  expect(screen.queryByDisplayValue(t(`experiments.kinds.${first}.ifThen`))).toBeNull();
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
  expect(screen.getByRole('button', { name: `${t('lifestyle.title')}. ${t('today.lifestyleSummary')}` })).toBeTruthy();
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
  expect(screen.queryByText(t('lifestyle.title'))).toBeNull();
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

it('links to an unreviewed finish only for a personal experiment', async () => {
  const plan: ExperimentRecord = {
    id: 'review-a', kind: 'consistent_sleep', durationDays: 7, status: 'active',
    startDate: '2026-01-01', endDate: '2026-01-07', referenceStart: '2025-12-18',
    createdAtUtc: '2025-12-18T12:00:00Z', endedAtUtc: null, ifThenPlan: null,
    setupDone: [], isDemo: false,
  };
  mockExperiments = [plan];
  await show(<Today />);
  await fireEvent.press(screen.getByText(t('experiments.reviewReady')));
  expect(router.push).toHaveBeenCalledWith('/experiments/review-a');
  mockExperiments = [{ ...plan, status: 'completed' }, { ...plan, isDemo: true }];
  await show(<Today />);
  expect(screen.queryByText(t('experiments.reviewReady'))).toBeNull();
});

it('lets an experiment start only once the baseline is established', async () => {
  const start = () => screen.getByRole('button', { name: t('experiments.confirm') });
  const title = t(`experiments.kinds.${EXPERIMENT_TEMPLATES[0].kind}.title`);
  await show(<NewExperiment />);
  await fireEvent.press(screen.getByRole('radio', { name: title }));
  expect(start()).toBeEnabled();
  expect(screen.queryByText(t('experiments.notYet'))).toBeNull();

  const dates = [...new Set(mockDemo.sessions.map((s) => s.localDate))].sort().slice(0, 12);
  mockAnalytics = buildAnalytics(mockDemo.sessions.filter((s) => dates.includes(s.localDate)), dates.at(-1)!, []);
  expect(mockAnalytics.overallBaselineStatus).toBe('provisional');
  await screen.unmount();
  await show(<NewExperiment />);
  await fireEvent.press(screen.getByRole('radio', { name: title }));
  expect(start()).toBeDisabled();
  const done = mockAnalytics.progress.daily.baselineDays;
  expect(done).toBeGreaterThan(7);
  expect(screen.getByText(t('experiments.needsBaseline', { min: 15, max: 20, done }))).toBeTruthy();
  // No dates are promised while it is unknown when the experiment can start.
  expect(screen.queryByText(t('experiments.before'))).toBeNull();
});

it('says how many days an early experiment leaves out', async () => {
  const first = mockCalibrated.composites.find((c) => c.established)!.date;
  const at = (n: number) => addDays(first, n)!;
  const plan: ExperimentRecord = {
    id: 'early', kind: 'more_reading', durationDays: 14, referenceStart: at(-7), startDate: at(7), endDate: at(20),
    status: 'completed', createdAtUtc: `${at(7)}T08:00:00.000Z`, endedAtUtc: null, ifThenPlan: null, setupDone: [], isDemo: false,
  };
  const before = mockCalibrated.composites.filter((c) => c.composite.status === 'ok' && c.date >= at(-7) && c.date < first).length;
  expect(before).toBeGreaterThan(0);
  mockParams = { id: 'early' };
  jest.mocked(experimentsRepo.get).mockResolvedValueOnce(plan);
  await show(<ExperimentDetail />);
  expect(await screen.findByText(tPlural('experiments.leftOut', before))).toBeTruthy();

  jest.mocked(experimentsRepo.get).mockResolvedValueOnce({ ...plan, referenceStart: first });
  await screen.unmount();
  await show(<ExperimentDetail />);
  expect(await screen.findByText(t('experiments.overall'))).toBeTruthy();
  expect(screen.queryByText(/baseline was still forming/)).toBeNull();
});

it('separates Daily and Full results in the task chart', async () => {
  mockParams = { id: 'reaction_time' };
  await show(<TaskDetail />);
  expect(screen.queryByRole('radiogroup', { name: t('runLength.choose') })).toBeNull();

  const last = [...new Set(mockDemo.sessions.map((s) => s.localDate))].sort().slice(-3);
  mockAnalytics = buildAnalytics(
    mockDemo.sessions.map((s) => (last.includes(s.localDate) ? { ...s, mode: 'full' as const } : s)), '2026-12-14', []);
  await screen.unmount();
  await show(<TaskDetail />);
  expect(screen.getByRole('radio', { name: t('history.mode.daily'), checked: true })).toBeTruthy();
  expect(screen.getByText(t('task.baseline.established'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: t('history.mode.full') }));
  expect(screen.getByText(t('runLength.separate.full'))).toBeTruthy();
  expect(screen.getByText(t('task.baseline.calibrating'))).toBeTruthy();
});

it('previews a repeat with its original template and duration', async () => {
  mockParams = { kind: 'consistent_sleep', duration: '21' };
  await show(<NewExperiment />);
  expect(screen.getByRole('radio', {
    name: t('experiments.durationDays', { n: 21 }), checked: true,
  })).toBeTruthy();
  expect(screen.getByText(t('experiments.kinds.consistent_sleep.body'))).toBeTruthy();
});
