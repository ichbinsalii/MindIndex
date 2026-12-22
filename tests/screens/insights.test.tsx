import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { router } from 'expo-router';

import Insights from '@/app/(tabs)/insights';
import { COMPARISON_MIN_PER_GROUP, DAY_COMPARISON_VERSION } from '@/core/scoring-engine';
import type { ComparisonSource } from '@/features/analytics/dayComparisons';
import { setLanguage, t } from '@/i18n';
import { questionRepo } from '@/services/database/repositories';

import { datesBefore, logOn, sourceOf } from '../helpers/comparisonSource';

const TODAY = '2026-12-16';
let mockDemo: boolean;
let mockSource: ComparisonSource | undefined;
let mockError: boolean;
const mockRefetch = jest.fn();

const mockParams: { view?: string } = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), setParams: jest.fn((p: { view?: string }) => Object.assign(mockParams, p)) },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/data/hooks', () => ({
  useComparisonSource: () => ({ data: mockSource, isError: mockError, isLoading: !mockSource, refetch: mockRefetch }),
  useLocalToday: () => '2026-12-16',
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) =>
    select({ demoMode: mockDemo }),
}));
jest.mock('@/services/database/repositories', () => ({
  questionRepo: { get: jest.fn(), set: jest.fn() },
  profileRepo: { get: jest.fn().mockResolvedValue(null) },
}));

/** Any inferential wording or statistic the descriptive screen must never show. */
const INFERENTIAL = /ρ|rho|\bq\b|p-value|p =|significan|confidence interval|weak pattern|moderate pattern|clear pattern|anlaml|güven aralığı|örüntü/i;

/** Sixteen days: eight short-sleep days, eight long-sleep days, with every task and every log. */
function richSource(demo = false): ComparisonSource {
  const dates = datesBefore(TODAY, 16);
  const z = (offset: number) => dates.map((d, i) => [d, (i < 8 ? -0.4 : 0.3) + offset] as const);
  return sourceOf({
    today: TODAY,
    z: { reaction: z(0), attention: z(0.1), working_memory: z(-0.1), processing_speed: z(0.2) },
    logs: dates.map((d, i) => logOn(d, {
      isDemo: demo,
      sleepHours: i < 8 ? 5 : 8,
      stress: i < 8 ? 8 : 2,
      focus: i < 8 ? 3 : 7,
      shortVideoMin: i < 8 ? 90 : 10,
      screenTimeMin: i < 8 ? 300 : 60,
    })),
  });
}

beforeEach(() => {
  delete mockParams.view;
  jest.clearAllMocks();
  setLanguage('en');
  mockDemo = false;
  mockError = false;
  mockSource = sourceOf({ today: TODAY });
  jest.mocked(questionRepo.get).mockResolvedValue(null);
  jest.mocked(questionRepo.set).mockResolvedValue(undefined);
});

async function mount() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  await render(
    <QueryClientProvider client={client}>
      <Insights />
    </QueryClientProvider>,
  );
}

const pairTitle = (variable: string, outcome: string) => t('compare.pairTitle', { variable, outcome });
const taskTitles = (variable: string) =>
  (['reaction', 'attention', 'working_memory', 'processing_speed'] as const)
    .map((d) => pairTitle(variable, t(`domains.${d}`)));

it('shows a loading state, then an error state that retries', async () => {
  mockSource = undefined;
  await mount();
  expect(screen.getByRole('progressbar', { name: t('common.loading') })).toBeTruthy();
  expect(screen.queryByText(t('compare.title'))).toBeNull();
});

it('shows an error state with a working retry', async () => {
  mockError = true;
  await mount();
  expect(screen.getByText(t('common.errorTitle'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: t('common.retry') }));
  expect(mockRefetch).toHaveBeenCalledTimes(1);
});

it('explains empty lifestyle logs and offers a way to add one, without numbers', async () => {
  await mount();
  expect(screen.getByText(t('insights.emptyTitle'))).toBeTruthy();
  expect(screen.getByText(t('insights.emptyBody'))).toBeTruthy();
  expect(screen.queryByText(t('compare.title'))).toBeNull();
  expect(screen.queryByText(t('compare.logsTitle'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('insights.emptyAction') }));
  expect(router.push).toHaveBeenCalledWith('/lifestyle');
});

it('shows every task for the chosen habit in battery order, each with its insufficient state', async () => {
  mockSource = sourceOf({
    today: TODAY,
    z: { attention: [['2026-12-12', 0.1]] },
    logs: [logOn('2026-12-12', { sleepHours: 5 })],
  });
  await mount();
  expect(screen.getByText(t('compare.title'))).toBeTruthy();
  expect(screen.getAllByText(t('compare.fixed')).length).toBeGreaterThan(0);
  const titles = taskTitles(t('lifestyle.short.sleepHours'));
  const shown = screen.getAllByText(new RegExp(`^${t('lifestyle.short.sleepHours')} and `)).map((n) => n.props.children);
  // The four tasks first, then the fixed "Sleep and Focus" log pair further down.
  expect(shown).toEqual([...titles, pairTitle(t('lifestyle.short.sleepHours'), t('lifestyle.short.focus'))]);
  // Attention has one short-sleep day; nothing else has a usable pair.
  const sleepCounts = (nLow: number, nHigh: number) => t('compare.insufficientCounts', {
    low: t('compare.band.sleepHours.low'), nLow, high: t('compare.band.sleepHours.high'), nHigh,
  });
  expect(screen.getAllByText(t('compare.insufficient'))).toHaveLength(8);
  expect(screen.getByText(sleepCounts(1, 0))).toBeTruthy();
  // Reaction, working memory, processing speed and the "Sleep and Focus" log pair.
  expect(screen.getAllByText(sleepCounts(0, 0))).toHaveLength(4);
  expect(screen.getAllByText(t('compare.insufficientHint', { min: COMPARISON_MIN_PER_GROUP }))).toHaveLength(8);
  expect(screen.queryByText(INFERENTIAL)).toBeNull();
});

it('lets the person choose the habit from a radio list; the order never depends on results', async () => {
  mockSource = richSource();
  await mount();
  const habit = screen.getByRole('button', { name: new RegExp(`^${t('compare.habit')}\\. `) });
  await fireEvent.press(habit);
  const radios = screen.getAllByRole('radio');
  expect(radios).toHaveLength(10);
  expect(radios[0]?.props.accessibilityState).toMatchObject({ selected: true, checked: true });
  await fireEvent.press(screen.getByRole('radio', { name: t('lifestyle.stress') }));
  expect(screen.queryAllByRole('radio')).toHaveLength(0);
  const shown = screen.getAllByText(new RegExp(`^${t('lifestyle.short.stress')} and `)).map((n) => n.props.children);
  expect(shown).toEqual(taskTitles(t('lifestyle.short.stress')));
});

it('describes both groups with n, median and middle half, and the difference of medians', async () => {
  mockSource = richSource();
  await mount();
  const low = t('compare.group', { band: t('compare.band.sleepHours.low'), n: 8 });
  const high = t('compare.group', { band: t('compare.band.sleepHours.high'), n: 8 });
  // Four tasks plus the fixed "Sleep and Focus" log pair.
  expect(screen.getAllByText(low)).toHaveLength(5);
  expect(screen.getAllByText(high)).toHaveLength(5);
  // Reaction: −0.4 z vs +0.3 z → −4 and +3 points; difference +7 points.
  expect(screen.getAllByText(t('compare.difference', { value: t('compare.pointsUnit', { sign: '+', n: '7' }) })).length)
    .toBeGreaterThan(0);
  expect(screen.getAllByText(t('compare.differenceHow', {
    high: t('compare.band.sleepHours.high'), low: t('compare.band.sleepHours.low'),
  })).length).toBe(5);
  expect(screen.getAllByRole('image', { name: new RegExp(t('compare.band.sleepHours.low')) }).length).toBe(5);
  expect(screen.queryByText(INFERENTIAL)).toBeNull();
  expect(screen.queryByText(/caused by|because of|damaged/i)).toBeNull();
});

it('keeps the days behind each comparison behind a disclosure, with missingness counts', async () => {
  const dates = datesBefore(TODAY, 3);
  mockSource = sourceOf({
    today: TODAY,
    z: { reaction: dates.map((d) => [d, 0] as const) },
    logs: [
      logOn(dates[0] as string, { stress: 5 }),
      logOn(dates[1] as string, { stress: 2 }),
      // Outside the 0–10 rating range: kept, never compared, and counted.
      logOn(dates[2] as string, { stress: 11 }),
    ],
  });
  await mount();
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${t('compare.habit')}\\. `) }));
  await fireEvent.press(screen.getByRole('radio', { name: t('lifestyle.stress') }));
  const title = t('compare.days.title');
  const [first] = screen.getAllByRole('button', { name: title, expanded: false });
  expect(screen.queryByText(t('compare.days.paired', { n: 2 }))).toBeNull();
  await fireEvent.press(first!);
  expect(screen.getByText(t('compare.days.window', { n: 90 }))).toBeTruthy();
  expect(screen.getByText(t('compare.days.outcomeTask', { outcome: t('domains.reaction'), n: 3 }))).toBeTruthy();
  expect(screen.getByText(t('compare.days.exposure', { variable: t('lifestyle.short.stress'), n: 2 }))).toBeTruthy();
  expect(screen.getByText(t('compare.days.paired', { n: 2 }))).toBeTruthy();
  expect(screen.getByText(t('compare.days.middle', { n: 1 }))).toBeTruthy();
  expect(screen.getByText(t('compare.days.excluded', { n: 1 }))).toBeTruthy();
  expect(screen.getByText(t('compare.days.none'))).toBeTruthy();
});

it('always shows the four fixed log pairs in their fixed order', async () => {
  mockSource = richSource();
  await mount();
  expect(screen.getByText(t('compare.logsTitle'))).toBeTruthy();
  const pairs = [
    pairTitle(t('lifestyle.short.shortVideoMin'), t('lifestyle.short.stress')),
    pairTitle(t('lifestyle.short.shortVideoMin'), t('lifestyle.short.focus')),
    pairTitle(t('lifestyle.short.sleepHours'), t('lifestyle.short.focus')),
    pairTitle(t('lifestyle.short.screenTimeMin'), t('lifestyle.short.sleepHours')),
  ];
  const all = screen.getAllByText(/ and /).map((n) => n.props.children as string);
  expect(all.filter((title) => pairs.includes(title))).toEqual(pairs);
  // Ratings report their difference on the 0–10 scale.
  expect(screen.getAllByText(t('compare.difference', { value: t('compare.ratingDifference', { sign: '+', n: '6' }) })).length)
    .toBeGreaterThan(0);
});

it('labels demo data and never reads a real pinned question in the sample', async () => {
  setLanguage('tr');
  mockDemo = true;
  mockSource = richSource(true);
  await mount();
  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expect(questionRepo.get).not.toHaveBeenCalled();
  expect(screen.getByText(t('compare.title'))).toBeTruthy();
  expect(screen.queryByText(INFERENTIAL)).toBeNull();
});

it('keeps the method closed, states what it does not do, and keeps experiments actionable', async () => {
  await mount();
  const method = t('insights.method');
  expect(screen.queryByText(t('insights.methodBody'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: method, expanded: false }));
  expect(screen.getByText(t('insights.methodBody'))).toBeTruthy();
  expect(screen.getByText(t('insights.methodNot'))).toBeTruthy();
  expect(screen.getByText(t('insights.methodVersion', { version: DAY_COMPARISON_VERSION }))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: method, expanded: true }));
  expect(screen.queryByText(t('insights.methodBody'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('insights.experiments') }));
  expect(router.push).toHaveBeenCalledWith('/experiments');
});

it('switches between Insights and the Guide at the top of the tab', async () => {
  await mount();
  const insightsTab = screen.getByRole('tab', { name: t('insights.title') });
  const guideTab = screen.getByRole('tab', { name: t('guide.title') });
  expect(insightsTab.props.accessibilityState.selected).toBe(true);
  expect(guideTab.props.accessibilityState.selected).toBe(false);
  expect(screen.queryByText(t('guide.byTask'))).toBeNull();
  await fireEvent.press(guideTab);
  expect(screen.getByRole('tab', { name: t('guide.title') }).props.accessibilityState.selected).toBe(true);
  expect(screen.getByText(t('guide.byTask'))).toBeTruthy();
  expect(screen.queryByText(t('insights.method'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('domains.working_memory') }));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/guide/[domain]', params: { domain: 'working_memory' } });
  await fireEvent.press(screen.getByRole('tab', { name: t('insights.title') }));
  expect(screen.getByText(t('insights.method'))).toBeTruthy();
});

it('lets a later Guide link win over an earlier manual switch', async () => {
  mockParams.view = 'guide';
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const tree = () => (
    <QueryClientProvider client={client}>
      <Insights />
    </QueryClientProvider>
  );
  const page = await render(tree());
  expect(screen.getByText(t('guide.byTask'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: t('insights.title') }));
  expect(router.setParams).toHaveBeenCalledWith({ view: 'insights' });
  expect(screen.queryByText(t('guide.byTask'))).toBeNull();
  // Assess links to the Guide again.
  mockParams.view = 'guide';
  await page.rerender(tree());
  expect(screen.getByText(t('guide.byTask'))).toBeTruthy();
});

it('renders the Turkish copy with durations as durations, not ratings', async () => {
  setLanguage('tr');
  mockSource = richSource();
  await mount();
  expect(screen.getByText(t('compare.title'))).toBeTruthy();
  expect(screen.getAllByText(t('compare.group', { band: t('compare.band.sleepHours.low'), n: 8 })).length).toBe(5);
  expect(screen.getAllByText(/0–10 ölçeğinde/).length).toBeGreaterThan(0);
  expect(screen.queryByText(INFERENTIAL)).toBeNull();
});
