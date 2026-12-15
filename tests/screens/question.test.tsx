import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Insights from '@/app/(tabs)/insights';
import { ChartReadings } from '@/design-system/charts/ChartReadings';
import type { AssociationSummary } from '@/features/analytics/associations';
import { evidenceFor, questions } from '@/features/research/questions';
import { setLanguage, t } from '@/i18n';
import { questionRepo } from '@/services/database/repositories';

let mockDemo = false;
const mockAssoc: AssociationSummary = {
  analysis: { tested: [], untested: [{ variable: 'shortVideoMin', domain: 'attention', n: 6, reason: 'insufficient_pairs' }] },
  minPairs: 14, pairedDays: 31,
};
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/data/hooks', () => ({
  useAssociationQuery: () => ({ data: mockAssoc }),
  useLifestyleLogs: () => ({ data: [] }),
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: mockDemo }),
}));
jest.mock('@/services/database/repositories', () => ({
  questionRepo: { get: jest.fn(), set: jest.fn() },
}));

beforeEach(() => {
  setLanguage('tr');
  mockDemo = false;
  jest.clearAllMocks();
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
  expect(await screen.findByText(t('research.matched', { n: 6 }))).toBeTruthy();
  expect(screen.queryByText(t('insights.noneFound'))).toBeNull();
  await tap(t('research.change'));
  await tap(t('research.sleep'));
  expect(await screen.findByText(t('research.matched', { n: 0 }))).toBeTruthy();
  await tap(t('research.change'));
  await tap(t('research.video'));
  expect(await screen.findByText(t('research.matched', { n: 6 }))).toBeTruthy();
  await tap(t('research.remove'));
  expect(await screen.findByText(t('research.choose'))).toBeTruthy();
  expect(jest.mocked(questionRepo.set).mock.calls).toEqual([['video'], ['sleep'], ['video'], [null]]);
});

it('keeps a failed edit recoverable and the saved selection intact', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('activity');
  jest.mocked(questionRepo.set).mockRejectedValueOnce(new Error('storage'));
  await mount();
  await tap(t('research.change'));
  await tap(t('research.video'));
  expect(await screen.findByText(t('common.errorBody'))).toBeTruthy();
  await tap(t('common.cancel'));
  expect(screen.getByText(t('research.activity'))).toBeTruthy();
});

it('can try a question in the sample without reading or writing a real question', async () => {
  setLanguage('en');
  mockDemo = true;
  await mount();
  await tap(t('research.choose'));
  await tap(t('research.stress'));
  await waitFor(() => expect(screen.getByText(t('research.change'))).toBeTruthy());
  expect(questionRepo.get).not.toHaveBeenCalled();
  expect(questionRepo.set).not.toHaveBeenCalled();
  expect(screen.queryByText(t('research.log'))).toBeNull();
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
