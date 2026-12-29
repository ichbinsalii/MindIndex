import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Insights from '@/app/(tabs)/insights';
import { ChartReadings } from '@/design-system/charts/ChartReadings';
import type { ComparisonSource } from '@/features/analytics/dayComparisons';
import { missingInput, questions } from '@/features/research/questions';
import { setLanguage, t } from '@/i18n';
import { profileRepo, questionRepo } from '@/services/database/repositories';

import { datesBefore, logOn, sourceOf } from '../helpers/comparisonSource';

let mockDemo = false;
const TODAY = '2026-12-16';
const videoDates = datesBefore(TODAY, 6);
/** Six paired days for the video question: three under 30 min, three at 1 h or more. */
const initialSource: ComparisonSource = sourceOf({
  today: TODAY,
  z: { attention: videoDates.map((d, i) => [d, i < 3 ? 0.2 : -0.1] as const) },
  logs: videoDates.map((d, i) => logOn(d, { shortVideoMin: i < 3 ? 10 : 90 })),
});
let mockSource: ComparisonSource = initialSource;
type Banded = 'shortVideoMin' | 'sleepHours';
/** The group counts line of an insufficient comparison for the given habit. */
const insufficient = (nLow: number, nHigh: number, variable: Banded = 'shortVideoMin') =>
  t('compare.insufficientCounts', {
    low: t(`compare.band.${variable}.low`), nLow, high: t(`compare.band.${variable}.high`), nHigh,
  });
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
  useComparisonSource: () => ({ data: mockSource, isError: false, isLoading: false, refetch: jest.fn() }),
  useLocalToday: () => '2026-12-16',
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: mockDemo }),
}));
jest.mock('@/services/database/repositories', () => ({
  questionRepo: { get: jest.fn(), set: jest.fn() },
  profileRepo: { get: jest.fn() },
}));

beforeEach(() => {
  delete mockParams.view;
  setLanguage('tr');
  mockDemo = false;
  jest.clearAllMocks();
  mockSource = initialSource;
  jest.mocked(profileRepo.get).mockResolvedValue(null);
  jest.mocked(questionRepo.get).mockResolvedValue(null);
  jest.mocked(questionRepo.set).mockResolvedValue(undefined);
});

async function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}><Insights /></QueryClientProvider>);
}

const tap = async (label: string) => fireEvent.press(await screen.findByText(label));

it('uses pair-specific counts, preserves progress across changes, and removes the pin', async () => {
  await mount();
  await tap(t('research.choose'));
  await tap(t('research.video'));
  expect((await screen.findAllByText(insufficient(3, 3))).length).toBeGreaterThan(0);
  expect(screen.queryByText(/ρ|q =|anlaml|significan/i)).toBeNull();
  expect(screen.queryByText(t('insights.emptyTitle'))).toBeNull();
  await tap(t('research.change'));
  await tap(t('research.sleep'));
  expect((await screen.findAllByText(insufficient(0, 0, 'sleepHours'))).length).toBeGreaterThan(0);
  await tap(t('research.change'));
  await tap(t('research.video'));
  expect((await screen.findAllByText(insufficient(3, 3))).length).toBeGreaterThan(0);
  await tap(t('research.remove'));
  expect(await screen.findByText(t('research.choose'))).toBeTruthy();
  expect(jest.mocked(questionRepo.set).mock.calls).toEqual([['video'], ['sleep'], ['video'], [null]]);
});

it('keeps a failed edit recoverable and the saved selection intact', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('stress');
  jest.mocked(questionRepo.set).mockRejectedValueOnce(new Error('storage'));
  await mount();
  await tap(t('research.change'));
  await tap(t('research.video'));
  expect(await screen.findByText(t('common.errorBody'))).toBeTruthy();
  await tap(t('common.cancel'));
  expect(screen.getByText(t('research.stress'))).toBeTruthy();
});

it('can try a question in the sample without reading or writing a real question', async () => {
  setLanguage('en');
  mockDemo = true;
  await mount();
  await tap(t('research.choose'));
  await tap(t('research.stress'));
  await waitFor(() => expect(screen.getByText(t('research.change'))).toBeTruthy());
  expect(questionRepo.get).not.toHaveBeenCalled();
  expect(profileRepo.get).not.toHaveBeenCalled();
  expect(questionRepo.set).not.toHaveBeenCalled();
  expect(screen.queryByText(t('research.log'))).toBeNull();
});

it('suggests the first recognized goal without saving it and allows another choice', async () => {
  setLanguage('en');
  jest.mocked(profileRepo.get).mockResolvedValue({
    goals: ['routine', 'digital'],
    habits: {},
    createdAtUtc: '2026-12-01T00:00:00Z',
  });
  await mount();
  expect(await screen.findByText(t('research.suggested'))).toBeTruthy();
  expect(screen.getByText(t('research.sleep'))).toBeTruthy();
  expect(screen.getAllByText(insufficient(0, 0, 'sleepHours')).length).toBeGreaterThan(0);
  expect(screen.getByText(t('research.missing.both', {
    variable: t('lifestyle.sleepHours'), domain: t('domains.working_memory'),
  }))).toBeTruthy();
  expect(screen.queryByText(t('research.suggestedLog', {
    variable: t('lifestyle.sleepHours'),
  }))).toBeNull();
  expect(questionRepo.set).not.toHaveBeenCalled();
  expect(screen.queryByText(t('research.remove'))).toBeNull();
  await tap(t('research.choose'));
  // A suggestion is not a saved choice: it is announced as suggested, not as selected.
  const suggestion = screen.getByRole('button', { name: t('research.sleep') });
  expect(suggestion.props.accessibilityState.selected).toBe(false);
  expect(suggestion.props.accessibilityHint).toBe(t('research.suggested'));
  expect(screen.queryByText(/physical activity|fiziksel aktivite/i)).toBeNull();
  await tap(t('research.stress'));
  expect(await screen.findByText(t('research.change'))).toBeTruthy();
  expect(questionRepo.set).toHaveBeenCalledWith('stress');
  expect(screen.queryByText(t('research.suggested'))).toBeNull();
});

it('pins a suggestion only after confirmation and offers it again after unpinning', async () => {
  jest.mocked(profileRepo.get).mockResolvedValue({
    goals: ['performance'],
    habits: {},
    createdAtUtc: '2026-12-01T00:00:00Z',
  });
  await mount();
  expect(await screen.findByText(t('research.stress'))).toBeTruthy();
  expect(questionRepo.set).not.toHaveBeenCalled();
  await tap(t('research.pinSuggestion'));
  await tap(t('research.remove'));
  expect(await screen.findByText(t('research.suggested'))).toBeTruthy();
  expect(jest.mocked(questionRepo.set).mock.calls).toEqual([['stress'], [null]]);
});

it('preserves an existing pin and never reads goals for its suggestion', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('sleep');
  await mount();
  expect(await screen.findByText(t('research.sleep'))).toBeTruthy();
  expect(screen.queryByText(t('research.suggested'))).toBeNull();
  expect(profileRepo.get).not.toHaveBeenCalled();
  expect(questionRepo.set).not.toHaveBeenCalled();
});

it('falls back safely for a retired question identifier without rewriting storage', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('retired-question');
  await mount();
  expect(await screen.findByText(t('research.choose'))).toBeTruthy();
  expect(screen.queryByText(t('research.remove'))).toBeNull();
  expect(questionRepo.set).not.toHaveBeenCalled();
});

it('names the missing habit when usable task days exist', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('video');
  mockSource = sourceOf({ today: TODAY, z: { attention: [['2026-12-01', 0]] } });
  await mount();
  expect(await screen.findByText(t('research.missing.habit', {
    variable: t('lifestyle.shortVideo'), domain: t('domains.attention'),
  }))).toBeTruthy();
});

it('names the missing task with habit-only records and keeps zero as a recorded value', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('video');
  mockSource = sourceOf({ today: TODAY, logs: [logOn('2026-12-01', { shortVideoMin: 0 })] });
  await mount();
  expect(await screen.findByText(t('research.missing.task', {
    variable: t('lifestyle.shortVideo'), domain: t('domains.attention'),
  }))).toBeTruthy();
  expect(screen.getAllByText(insufficient(0, 0)).length).toBeGreaterThan(0);
});

it('gives a same-day next step with no records', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('sleep');
  mockSource = sourceOf({ today: TODAY });
  await mount();
  expect(await screen.findByText(t('research.missing.both', {
    variable: t('lifestyle.sleepHours'), domain: t('domains.working_memory'),
  }))).toBeTruthy();
  expect(screen.getAllByText(insufficient(0, 0, 'sleepHours')).length).toBeGreaterThan(0);
});

it('names records on different days and counts only the comparison window', () => {
  const video = questions[0];
  const window = { start: '2026-09-17', end: '2026-12-15' };
  const split = sourceOf({
    today: TODAY,
    z: { attention: [['2026-12-01', 0]] },
    logs: [logOn('2026-12-02', { shortVideoMin: 20 })],
  });
  expect(missingInput(video, split, window)).toBe('sameDay');
  const outside = sourceOf({ today: TODAY, z: { attention: [['2026-01-01', 0]] } });
  expect(missingInput(video, outside, window)).toBe('both');
  expect(missingInput(video, initialSource, window)).toBeNull();
});

it('shows a descriptive comparison with groups, medians and no inferential labels', async () => {
  setLanguage('en');
  jest.mocked(questionRepo.get).mockResolvedValue('video');
  const dates = datesBefore(TODAY, 16);
  mockSource = sourceOf({
    today: TODAY,
    z: { attention: dates.map((d, i) => [d, i < 8 ? 0.5 : -0.3] as const) },
    logs: dates.map((d, i) => logOn(d, { shortVideoMin: i < 8 ? 10 : 90 })),
  });
  await mount();
  // The pinned pair also appears in "Compare your days" for the same habit.
  expect((await screen.findAllByText(t('compare.group', { band: t('compare.band.shortVideoMin.low'), n: 8 }))).length).toBe(2);
  expect(screen.getAllByText(t('compare.group', { band: t('compare.band.shortVideoMin.high'), n: 8 }))).toHaveLength(2);
  expect(screen.getAllByText(t('compare.difference', { value: t('compare.pointsUnit', { sign: '\u2212', n: '8' }) }))).toHaveLength(2);
  expect(screen.getAllByText(t('compare.fixed')).length).toBeGreaterThan(0);
  expect(screen.queryByText(/ρ|\bq\b|p-value|significan|strong|moderate|weak/i)).toBeNull();
  expect(screen.queryByText(/caused by|because of|damaged/i)).toBeNull();
  expect(screen.queryByText(t('common.demoBadge'))).toBeNull();
});

it('lets readers page to older chart gaps and markers and keeps zero distinct', async () => {
  const points = Array.from({ length: 9 }, (_, i) => ({ date: '2026-10-0' + (i + 1), value: i === 1 ? null : i }));
  await render(<ChartReadings label="Index" points={points} markers={['2026-10-02']} changes={['2026-10-01']} formatValue={(n) => n + ' ms'} />);
  await tap(t('chartText.show'));
  expect(screen.getByText('8 ms')).toBeTruthy();
  await tap(t('chartText.older'));
  expect(screen.getByText('0 ms')).toBeTruthy();
  expect(screen.getByText(t('chartText.marker'))).toBeTruthy();
  expect(screen.getByText(t('chartText.change'))).toBeTruthy();
  expect(screen.getByText(t('chartText.gap'))).toBeTruthy();
  await tap(t('chartText.newer'));
  await tap(t('chartText.hide'));
  expect(screen.queryByText('8 ms')).toBeNull();
});


it('offers a goal suggestion for stored activity without rewriting the retired selection', async () => {
  setLanguage('en');
  jest.mocked(questionRepo.get).mockResolvedValue('activity');
  jest.mocked(profileRepo.get).mockResolvedValue({
    goals: ['performance'],
    habits: {},
    createdAtUtc: '2026-12-01T00:00:00Z',
  });
  await mount();
  expect(await screen.findByText(t('research.suggested'))).toBeTruthy();
  expect(screen.getByText(t('research.stress'))).toBeTruthy();
  expect(screen.queryByText(/physical activity|fiziksel aktivite/i)).toBeNull();
  expect(screen.queryByText(t('research.remove'))).toBeNull();
  expect(questionRepo.set).not.toHaveBeenCalled();
});
