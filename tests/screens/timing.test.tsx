import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';

import DevTimingRoute from '@/app/dev/timing';
import { generateDemo } from '@/features/demo/generateDemo';
import { setLanguage, t } from '@/i18n';
import { sessionsRepo, type StoredSession } from '@/services/database/repositories';

const demo = generateDemo('2026-12-14');
let mockSessions: StoredSession[];
let mockIsDemo: boolean;

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({
  router: { canGoBack: () => true, back: jest.fn(), replace: jest.fn() },
  Redirect: () => null,
}));
jest.mock('@/features/data/hooks', () => ({
  useSessions: () => ({
    data: mockSessions,
    dataUpdatedAt: 1,
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (state: { demoMode: boolean }) => unknown) =>
    select({ demoMode: mockIsDemo }),
}));
jest.mock('@/services/database/repositories', () => ({
  sessionsRepo: { trials: jest.fn() },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockSessions = [];
  mockIsDemo = false;
  setLanguage('en');
});

async function open() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <DevTimingRoute />
    </QueryClientProvider>,
  );
}

function personalSession(): StoredSession {
  const session: StoredSession = {
    ...demo.sessions[0]!,
    id: 'personal-timing',
    assessmentId: 'reaction_time',
    mode: 'full',
    batteryId: 'battery-1',
    isDemo: false,
    status: 'completed',
    startedAtUtc: '2026-12-14T10:30:00Z',
    device: {
      platform: 'ios',
      osVersion: '18',
      model: null,
      deviceClass: 'phone',
      installId: 'phone-a',
    },
    timing: {
      clock: 'performance.now',
      frameIntervalMedianMs: 16.7,
      frameIntervalP95Ms: 19.25,
      longFrameRatio: 0.025,
      quality: 'good',
    },
    metrics: { rt_median_ms: 245 },
  };
  delete session.trials;
  return session;
}

it('shows the fixed release-build note and the empty personal state', async () => {
  await open();
  expect(screen.getByText(t('deviceTiming.title'))).toBeTruthy();
  expect(screen.getByText(t('deviceTiming.note'))).toBeTruthy();
  expect(screen.getByText(t('deviceTiming.empty'))).toBeTruthy();
  expect(sessionsRepo.trials).not.toHaveBeenCalled();
});

it('loads missing trial rows and shows one personal session without passing incomplete checks', async () => {
  mockSessions = [personalSession(), demo.sessions[0]!];

  jest.mocked(sessionsRepo.trials).mockResolvedValueOnce(
    Array.from({ length: 5 }, (_, index) => ({
      index,
      practice: index === 0,
      stimulus: 'go',
      expectsResponse: true,
      response: 'tap',
      onsetMs: 1000,
      responseMs: 1245,
      rtMs: 245,
      outcome: 'correct' as const,
      flags: index <= 1 ? ['timing_unstable' as const] : [],
    })),
  );

  await open();

  expect(await screen.findByText(t('deviceTiming.sessions'))).toBeTruthy();
  expect(sessionsRepo.trials).toHaveBeenCalledTimes(1);
  expect(sessionsRepo.trials).toHaveBeenCalledWith('personal-timing');
  expect(screen.getByText(t('deviceTiming.note'))).toBeTruthy();
  expect(screen.getByText(t('tasks.reaction_time.name'))).toBeTruthy();
  expect(screen.getByText(t('deviceTiming.runCount', { n: 1 }))).toBeTruthy();
  expect(screen.getByText('16.7 ms')).toBeTruthy();
  expect(screen.getByText('19.25 ms')).toBeTruthy();
  expect(screen.getByText('2.5%')).toBeTruthy();
  expect(screen.getByText('245 ms')).toBeTruthy();
  expect(screen.getByText(t('deviceTiming.good'))).toBeTruthy();
  expect(screen.getByText(t('deviceTiming.trialShare', {
    share: '25%',
    flagged: 1,
    total: 4,
  }))).toBeTruthy();
  expect(screen.getAllByText(t('deviceTiming.missing')).length).toBeGreaterThan(0);
  expect(screen.queryByText(t('deviceTiming.pass'))).toBeNull();
});

it('keeps demo-only rows out of the personal view', async () => {
  mockSessions = [demo.sessions[0]!];
  await open();
  expect(screen.getByText(t('deviceTiming.empty'))).toBeTruthy();
  expect(sessionsRepo.trials).not.toHaveBeenCalled();
});

it('does not read personal trials in demo mode', async () => {
  mockIsDemo = true;
  mockSessions = [personalSession()];
  await open();
  expect(screen.getByText(t('deviceTiming.demo'))).toBeTruthy();
  expect(screen.queryByText(t('deviceTiming.sessions'))).toBeNull();
  expect(sessionsRepo.trials).not.toHaveBeenCalled();
});

it('shows a retry action when trial loading fails', async () => {
  mockSessions = [personalSession()];
  jest.mocked(sessionsRepo.trials).mockRejectedValueOnce(new Error('Read failed'));
  await open();
  expect(await screen.findByText(t('common.errorTitle'))).toBeTruthy();
  expect(screen.getByText(t('common.retry'))).toBeTruthy();
});

it('renders translated timing guidance in Turkish', async () => {
  setLanguage('tr');
  await open();
  expect(screen.getByText(t('deviceTiming.title'))).toBeTruthy();
  expect(screen.getByText(t('deviceTiming.note'))).toBeTruthy();
  expect(screen.getByText(t('deviceTiming.empty'))).toBeTruthy();
});
