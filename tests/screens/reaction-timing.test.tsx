import { fireEvent, render, screen } from '@testing-library/react-native';

import Route from '@/app/dev/reaction-timing';
import type { ReactionTimingRun } from '@/core/timing/reactionDiagnosis';
import { setLanguage, t } from '@/i18n';

const mockPush = jest.fn();
const mockShare = jest.fn();
let mockDemo = false;

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    router: { canGoBack: () => true, back: jest.fn(), replace: jest.fn(), push: (to: unknown) => mockPush(to) },
    Redirect: ({ href }: { href: string }) => <Text>{`redirect ${href}`}</Text>,
  };
});
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (state: { demoMode: boolean }) => unknown) => select({ demoMode: mockDemo }),
}));
jest.mock('@/services/files/shareJson', () => ({ shareJson: (...args: unknown[]) => mockShare(...args) }));
jest.mock('@/features/timing-diagnosis/probe', () => {
  const { create } = jest.requireActual<typeof import('zustand')>('zustand');
  return { TIMING_DIAGNOSIS: true, hasFrameReports: true, useTimingRuns: create(() => ({ runs: [] })) };
});

const probe = jest.requireMock<{ TIMING_DIAGNOSIS: boolean; useTimingRuns: { setState: (s: { runs: ReactionTimingRun[] }) => void } }>(
  '@/features/timing-diagnosis/probe',
);

/** One flagged and one kept trial: light requested at 1000 and noted at 1010. */
const run = (n: number): ReactionTimingRun => ({
  startedAtUtc: `2026-12-27T08:0${n}:00.000Z`,
  originMs: 0,
  traces: [3, 4].map((index) => ({
    index, plannedWaitMs: 1000, startMs: index * 5000 - 1000, emitMs: index * 5000, commitMs: index * 5000 + 4, stampMs: index * 5000 + 10,
    touchMs: index * 5000 + 303, touchNativeMs: index * 5000 + 300, loopMedianMs: 15.6, longInterval: index === 4,
  })),
  records: [3, 4].map((index) => ({
    index, practice: false, stimulus: 'signal', expectsResponse: true, response: 'tap', onsetMs: index * 5000 + 10,
    responseMs: index * 5000 + 303, rtMs: 293, outcome: 'hit' as const, flags: index === 4 ? ['timing_unstable' as const] : [],
  })),
  loop: [], refresh: [], missedReports: 0, conditions: null,
  frames: [[15_000, 15_000, 16, 16, 15_005], [20_000, 20_000, 18.5, 16, 20_005]],
  clocks: [{ beforeMs: 1, nanoMs: 1.05, uptimeMs: 1, afterMs: 1.1 }],
});

beforeEach(() => {
  jest.clearAllMocks();
  mockDemo = false;
  probe.TIMING_DIAGNOSIS = true;
  probe.useTimingRuns.setState({ runs: [] });
});
afterEach(() => setLanguage('en'));

it('does not open in any other build', async () => {
  probe.TIMING_DIAGNOSIS = false;
  await render(<Route />);
  expect(screen.getByText('redirect /')).toBeTruthy();
  expect(screen.queryByText(t('timingDiagnosis.title'))).toBeNull();
});

it.each(['en', 'tr'] as const)('starts the ordinary reaction test and shares what was recorded in %s', async (lang) => {
  setLanguage(lang);
  await render(<Route />);
  expect(screen.getByText(t('timingDiagnosis.count', { n: 0, total: 5 }))).toBeTruthy();
  await fireEvent.press(screen.getByText(t('timingDiagnosis.share')));
  expect(mockShare).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(t('timingDiagnosis.start')));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/assessment/[mode]', params: { mode: 'single', task: 'reaction_time' } });

  const runs = [1, 2, 3, 4, 5].map(run);
  await screen.unmount();
  probe.useTimingRuns.setState({ runs });
  await render(<Route />);
  expect(screen.getByText(t('timingDiagnosis.count', { n: 5, total: 5 }))).toBeTruthy();
  expect(screen.getAllByText(t('common.of', { a: 1, b: 2 }))).toHaveLength(10); // set aside now and by the earlier rule, five tests
  expect(screen.getAllByText(lang === 'en' ? '8.5 ms / 6 ms' : '8,5 ms / 6 ms')).toHaveLength(5);
  await fireEvent.press(screen.getByText(t('timingDiagnosis.share')));
  const [name, json] = mockShare.mock.calls[0] as [string, string];
  expect(name).toMatch(/^mindindex-timing-\d{4}-\d{2}-\d{2}\.json$/);
  expect(JSON.parse(json)).toEqual({ kind: 'mindindex-reaction-timing', version: 2, runs: JSON.parse(JSON.stringify(runs)) });
});

it('says so when the file cannot be shared', async () => {
  probe.useTimingRuns.setState({ runs: [run(1)] });
  mockShare.mockRejectedValueOnce(new Error('no app'));
  await render(<Route />);
  await fireEvent.press(screen.getByText(t('timingDiagnosis.share')));
  expect(await screen.findByText(t('common.errorBody'))).toBeTruthy();
});

it('takes no test while sample data is shown', async () => {
  mockDemo = true;
  await render(<Route />);
  await fireEvent.press(screen.getByText(t('timingDiagnosis.start')));
  expect(mockPush).not.toHaveBeenCalled();
  expect(screen.getByText(t('common.demoNote'))).toBeTruthy();
});
