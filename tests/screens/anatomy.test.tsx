import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TrialRecord } from '@/core/assessment-engine/types';
import { MeasurementAnatomy } from '@/features/analytics/MeasurementAnatomy';
import { generateDemo } from '@/features/demo/generateDemo';
import { setLanguage, t } from '@/i18n';
import { sessionsRepo, type StoredSession } from '@/services/database/repositories';

let mockDemo = false;
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: mockDemo }),
}));
jest.mock('@/services/database/repositories', () => ({ sessionsRepo: { get: jest.fn() } }));

const fixture: StoredSession = {
  ...generateDemo('2026-12-14').sessions[0]!,
  assessmentId: 'reaction_time', id: 'test', isDemo: false, metrics: { rt_median_ms: 235 },
};
const trials: TrialRecord[] = [268, 206, 210, 200, 270, 290, 260, 195].map((rtMs, index) => ({
  index, onsetMs: 0, responseMs: rtMs, rtMs, expectsResponse: true, outcome: 'hit',
  stimulus: 'signal', response: 'tap', practice: false, flags: [],
}));
async function mount(session = fixture, open = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <MeasurementAnatomy session={session} initiallyExpanded={open} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockDemo = false;
  setLanguage('tr');
});

it('fetches raw trials on demand and explains an even median before calibration', async () => {
  jest.mocked(sessionsRepo.get).mockResolvedValueOnce({ ...fixture, trials });
  await mount();
  expect(sessionsRepo.get).not.toHaveBeenCalled();
  const title = screen.getByRole('button', { name: /Ölçümün anatomisi/, expanded: false });
  await fireEvent.press(title);
  expect(await screen.findByText(t('anatomy.even', { first: 4, second: 5, median: '235 ms' }))).toBeTruthy();
  expect(sessionsRepo.get).toHaveBeenCalledWith(fixture.id, true);
  expect(screen.getByText('195 ms')).toBeTruthy();
  expect(screen.getByText('290 ms')).toBeTruthy();
  expect(screen.queryByText(t('anatomy.note'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: /Denemeleri tek tek/ }));
  expect(screen.getAllByText(/Sıralı sürelerin ortasında/)).toHaveLength(2);
  await fireEvent.press(screen.getByRole('button', { name: /Ölçümün anatomisi/, expanded: true }));
  expect(screen.queryByText(t('anatomy.note'))).toBeNull();
});

it('shows one middle response and hides times from early taps', async () => {
  setLanguage('en');
  const odd = { ...fixture, metrics: { rt_median_ms: 250 } };
  const extra: TrialRecord[] = [
    { ...trials[0]!, rtMs: 250, index: 8 },
    { ...trials[1]!, outcome: 'false_start', rtMs: 77, index: 9 },
  ];
  jest.mocked(sessionsRepo.get).mockResolvedValueOnce({ ...odd, trials: [...trials, ...extra] });
  await mount(odd, true);
  expect(await screen.findByText(t('anatomy.odd', { rank: 5, median: '250 ms' }))).toBeTruthy();
  await fireEvent.press(screen.getByText(t('anatomy.inspect')));
  expect(screen.queryByText(/77 ms/)).toBeNull();
  expect(screen.getAllByText(/Middle of the ordered times/)).toHaveLength(1);
});

it.each(['invalid', 'demo', 'sample'] as const)('never loads trial records for %s', async (mode) => {
  mockDemo = mode === 'demo';
  await mount({ ...fixture, quality: mode === 'invalid' ? 'invalid' : 'usable', isDemo: mode === 'sample' }, true);
  expect(screen.queryByText(t('anatomy.title'))).toBeNull();
  expect(sessionsRepo.get).not.toHaveBeenCalled();
});

it('does not explain a median from incomplete records', async () => {
  jest.mocked(sessionsRepo.get).mockResolvedValueOnce({ ...fixture, trials: trials.slice(1) });
  await mount(fixture, true);
  expect(await screen.findByText(t('task.noTrials'))).toBeTruthy();
  expect(screen.queryByText(t('anatomy.inspect'))).toBeNull();
});
