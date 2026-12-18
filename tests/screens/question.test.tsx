import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Insights from '@/app/(tabs)/insights';
import { ChartReadings } from '@/design-system/charts/ChartReadings';
import type { AssociationSummary } from '@/features/analytics/associations';
import { evidenceFor, questionReviewDate, questions } from '@/features/research/questions';
import { formatNumber, setLanguage, t } from '@/i18n';
import { profileRepo, questionRepo } from '@/services/database/repositories';

let mockDemo = false;
const initialAssoc: AssociationSummary = {
  analysis: { tested: [], untested: [{ variable: 'shortVideoMin', domain: 'attention', n: 6, reason: 'insufficient_pairs' }] },
  minPairs: 14, pairedDays: 31,
};
let mockAssoc: AssociationSummary = initialAssoc;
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
  useAssociationQuery: () => ({ data: mockAssoc }),
  useLifestyleLogs: () => ({ data: [] }),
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
  mockAssoc = initialAssoc;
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
  expect(await screen.findByText(t('research.matched', { n: 6, min: 14 }))).toBeTruthy();
  expect(screen.getByText(t('research.calibration'))).toBeTruthy();
  expect(screen.queryByText(/8 eşleşen gün daha|değişkenlik incelenecek/i)).toBeNull();
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
  expect(screen.queryByText(t('insights.emptyTitle'))).toBeNull();
  expect(screen.queryByText(t('insights.noneFound'))).toBeNull();
  await tap(t('research.change'));
  await tap(t('research.sleep'));
  expect(await screen.findByText(t('research.matched', { n: 0, min: 14 }))).toBeTruthy();
  await tap(t('research.change'));
  await tap(t('research.video'));
  expect(await screen.findByText(t('research.matched', { n: 6, min: 14 }))).toBeTruthy();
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
  expect(screen.getByText(t('research.matched', { n: 0, min: 14 }))).toBeTruthy();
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
  mockAssoc = {
    ...initialAssoc,
    inputDays: [{
      localDate: '2026-12-01', domainZ: { attention: 0 }, lifestyle: { shortVideoMin: null },
    }],
  };
  await mount();
  expect(await screen.findByText(t('research.missing.habit', {
    variable: t('lifestyle.shortVideo'), domain: t('domains.attention'),
  }))).toBeTruthy();
});

it('names the missing task with habit-only records and handles one remaining day', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('video');
  mockAssoc = {
    ...initialAssoc,
    analysis: {
      tested: [],
      untested: [{ ...questions[0], n: 13, reason: 'insufficient_pairs' }],
    },
    inputDays: [{
      localDate: '2026-12-01', domainZ: {}, lifestyle: { shortVideoMin: 0 },
    }],
  };
  await mount();
  expect(await screen.findByText(t('research.missing.task', {
    variable: t('lifestyle.shortVideo'), domain: t('domains.attention'),
  }))).toBeTruthy();
  expect(screen.getByText(t('research.matched', { n: 13, min: 14 }))).toBeTruthy();
  expect(screen.queryByText(t('research.calibration'))).toBeNull();
  expect(screen.queryByText(/Bir eşleşen gün daha/)).toBeNull();
});

it('gives a same-day next step with no records', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('sleep');
  mockAssoc = {
    ...initialAssoc, analysis: { tested: [], untested: [] }, pairedDays: 0, inputDays: [],
  };
  await mount();
  expect(await screen.findByText(t('research.missing.both', {
    variable: t('lifestyle.sleepHours'), domain: t('domains.working_memory'),
  }))).toBeTruthy();
  expect(screen.getByText(t('research.matched', { n: 0, min: 14 }))).toBeTruthy();
  expect(screen.queryByText(t('research.calibration'))).toBeNull();
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
});

it('shows insufficient variation without asking for more paired days', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('video');
  mockAssoc = {
    ...initialAssoc,
    analysis: {
      tested: [],
      untested: [{ ...questions[0], n: 20, reason: 'no_variation' }],
    },
  };
  await mount();
  expect(await screen.findByText(t('research.variation.insufficient'))).toBeTruthy();
  expect(screen.getByText(t('research.sampleSize', { n: 20 }))).toBeTruthy();
  expect(screen.queryByText(t('research.matched', { n: 20, min: 14 }))).toBeNull();
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
  expect(screen.queryByText(t('research.calibration'))).toBeNull();
});

it('distinguishes sufficient variation from a reportable pattern', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('video');
  mockAssoc = {
    ...initialAssoc,
    analysis: {
      tested: [{
        ...questions[0], n: 20, rho: 0.4, p: 0.1, q: 0.2,
        direction: 'positive', strength: 'strong', reportable: false,
      }],
      untested: [],
    },
  };
  await mount();
  expect(await screen.findByText(t('research.unclear'))).toBeTruthy();
  expect(screen.getByText(t('research.sampleSize', { n: 20 }))).toBeTruthy();
  expect(screen.queryByText(t('research.variation.insufficient'))).toBeNull();
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
  expect(screen.queryByText(/ρ/)).toBeNull();
});

it('respects no variation and the engine reportability decision without retesting', () => {
  const q = questions[0];
  expect(evidenceFor(q, { ...mockAssoc, analysis: {
    tested: [], untested: [{ ...q, n: 20, reason: 'no_variation' }],
  } }).state).toBe('no_variation');
  for (const reportable of [true, false]) {
    const row = { ...q, n: 20, rho: 0.74, p: 0.01, q: reportable ? 0.03 : 0.14,
      direction: 'positive', strength: 'strong', reportable } as const;
    const result = evidenceFor(q, { ...mockAssoc, analysis: { tested: [row], untested: [] } });
    expect(result.state).toBe(reportable ? 'observed' : 'unclear');
    expect(result.tested).toBe(row);
  }
});

it('lets readers page to older chart gaps and markers and keeps zero distinct', async () => {
  const points = Array.from({ length: 9 }, (_, i) => ({ date: '2026-10-0' + (i + 1), value: i === 1 ? null : i }));
  await render(<ChartReadings label="Index" points={points} markers={['2026-10-02']} formatValue={(n) => n + ' ms'} />);
  await tap(t('chartText.show'));
  expect(screen.getByText('8 ms')).toBeTruthy();
  await tap(t('chartText.older'));
  expect(screen.getByText('0 ms')).toBeTruthy();
  expect(screen.getByText(t('chartText.marker'))).toBeTruthy();
  expect(screen.getByText(t('chartText.gap'))).toBeTruthy();
  await tap(t('chartText.newer'));
  await tap(t('chartText.hide'));
  expect(screen.queryByText('8 ms')).toBeNull();
});


it('shows standalone evidence and its limitation without a second readiness figure', async () => {
  setLanguage('en');
  jest.mocked(questionRepo.get).mockResolvedValue('video');
  mockAssoc = {
    ...initialAssoc,
    analysis: {
      tested: [{
        ...questions[0], n: 20, rho: 0.74, p: 0.01, q: 0.03,
        direction: 'positive', strength: 'strong', reportable: true,
      }],
      untested: [],
    },
  };
  await mount();
  const details = await screen.findByRole('button', { name: t('insights.details', { n: 20 }), expanded: false });
  expect(screen.queryByText(/ρ/)).toBeNull();
  await fireEvent.press(details);
  expect(await screen.findByText(t('insights.evidence', {
    n: 20, rho: formatNumber(0.74, 2), q: formatNumber(0.03, 3),
  }))).toBeTruthy();
  expect(screen.getAllByText(t('insights.limitations'))).toHaveLength(1);
  expect(screen.queryByText(t('research.matched', { n: 20, min: 14 }))).toBeNull();
  expect(screen.queryByText(t('research.sampleSize', { n: 20 }))).toBeNull();
  expect(screen.queryByText(t('research.unclear'))).toBeNull();
  expect(screen.queryByText(t('insights.emptyTitle'))).toBeNull();
  expect(screen.queryByText(/caused|because of|damaged/i)).toBeNull();
  expect(screen.queryByText(t('common.demoBadge'))).toBeNull();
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

it('estimates only when there is evidence, without counting a matched day twice', () => {
  const question = questions[0];
  expect(questionReviewDate(questions[1], initialAssoc, '2026-12-28')).toBeNull();
  expect(questionReviewDate(question, initialAssoc, '2026-12-28')).toBe('2027-01-04');
  expect(questionReviewDate(question, {
    ...initialAssoc,
    inputDays: [{ localDate: '2026-12-28', domainZ: { attention: 0 }, lifestyle: { shortVideoMin: 0 } }],
  }, '2026-12-28')).toBe('2027-01-05');
});
