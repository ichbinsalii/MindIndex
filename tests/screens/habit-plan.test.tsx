/** Habit plans: what a plan shows in each phase, including records of earlier versions (D-067). */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import HabitPlan from '@/app/experiments/[id]';
import HabitPlans from '@/app/experiments/index';
import NewPlan from '@/app/experiments/new';
import { planExperiment, type ExperimentRecord } from '@/core/experiments';
import { addDays } from '@/core/scoring-engine';
import { formatDate, setLanguage, t } from '@/i18n';
import { experimentsRepo } from '@/services/database/repositories';
import type { LifestyleLog } from '@/types/lifestyle';

const TODAY = '2026-12-14';
const d = (n: number) => addDays(TODAY, n)!;
const noon = (n: number) => new Date(`${d(n)}T12:00:00`).toISOString();

let mockLogs: LifestyleLog[] = [];
let mockPlans: ExperimentRecord[] = [];
let mockToday = '2026-12-14';
let mockClock = '2026-12-14';
let mockDays: { experimentId: string; date: string; adherence: 'yes' | 'partly' | 'no' }[] = [];

jest.mock('react-native-gesture-handler');
jest.mock('react-native-reanimated', () => jest.requireActual('../helpers/scrubberReanimated'));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: 'e1' }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/features/data/hooks', () => ({
  useLifestyleLogs: () => ({ data: mockLogs, refetch: jest.fn() }),
  useExperimentDays: () => ({ data: mockDays, refetch: jest.fn() }),
  useExperiments: () => ({ data: mockPlans, refetch: jest.fn() }),
  useLocalToday: () => mockToday,
}));
jest.mock('@/services/device', () => ({ newId: () => 'new-plan' }));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: false }),
}));
jest.mock('@/utils/time', () => ({ ...jest.requireActual('@/utils/time'), todayLocal: () => mockClock }));
jest.mock('@/services/database/repositories', () => ({
  experimentsRepo: {
    get: jest.fn(), setStatus: jest.fn().mockResolvedValue(undefined),
    setDay: jest.fn().mockResolvedValue(undefined), create: jest.fn().mockResolvedValue(undefined),
  },
}));

function plan(over: Partial<ExperimentRecord> = {}): ExperimentRecord {
  return {
    id: 'e1', kind: 'less_short_video', durationDays: 14, referenceStart: d(-28), startDate: d(-14), endDate: d(-1),
    status: 'completed', createdAtUtc: noon(-14), endedAtUtc: noon(0), ifThenPlan: null, setupDone: [], isDemo: false, ...over,
  };
}

/** Short video: 60 minutes on each day before `from`, `during` minutes from then on. */
function logs(from: number, during: number): LifestyleLog[] {
  return Array.from({ length: 29 }, (_, i) => i - 28).map((n) => ({
    localDate: d(n), sleepHours: null, screenTimeMin: null, shortVideoMin: n < from ? 60 : during, focus: null,
  }) as unknown as LifestyleLog);
}

async function show(record: ExperimentRecord) {
  jest.mocked(experimentsRepo.get).mockResolvedValue(record);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}><HabitPlan /></QueryClientProvider>);
  await screen.findByText(t('experiments.limitsTitle'));
}

/** Words of the comparison that left the app, and its old name. */
function expectNoComparison(lang: 'en' | 'tr') {
  const shown = JSON.stringify(screen.toJSON());
  expect(shown).not.toMatch(/MindIndex|Mann|\br = /);
  expect(shown).not.toMatch(lang === 'en' ? /experiment|points|most .* days were/i : /\bdeney(?!im)|puan|günlerinin çoğu/i);
}

beforeEach(() => {
  jest.clearAllMocks();
  setLanguage('en');
  mockLogs = [];
  mockDays = [];
  mockPlans = [];
  mockToday = mockClock = TODAY;
});

it.each(['en', 'tr'] as const)('%s: a finished plan shows days followed and medians with their days', async (lang) => {
  setLanguage(lang);
  mockLogs = logs(-14, 20);
  mockDays = [-14, -13, -12].map((n) => ({ experimentId: 'e1', date: d(n), adherence: 'yes' as const }));
  await show(plan());
  expect(screen.getByText(t('experiments.adherenceSummary', { logged: 3, elapsed: 14, yes: 3, partly: 0, no: 0 }))).toBeTruthy();
  expect(screen.getByText(t('experiments.beforeCount', { n: 14 }))).toBeTruthy();
  expect(screen.getByText(t('experiments.duringCount', { n: 14 }))).toBeTruthy();
  expect(screen.getAllByText(t('experiments.everydayInsufficient', { pre: 0, during: 0 })).length).toBe(3);
  // The number of days needed is said once, not as a fraction such as 14/5 in each row.
  expect(screen.getAllByText(t('experiments.everydayNeed', { need: 5 }))).toHaveLength(1);
  expect(screen.getByText(t('experiments.repeatPlan'))).toBeTruthy();
  expectNoComparison(lang);
});

it('counts no day after a plan was stopped', async () => {
  mockLogs = logs(-14, 20);
  await show(plan({ status: 'cancelled', endedAtUtc: noon(-9) }));
  expect(screen.getAllByText(t('experiments.phase.cancelled')).length).toBeGreaterThan(0);
  expect(screen.getByText(t('experiments.duringCount', { n: 6 }))).toBeTruthy();
  expectNoComparison('en');
});

it.each([
  ['stopped on its sixth day', { status: 'cancelled', endedAtUtc: noon(-9) }, -14, -9],
  ['finished', {}, -14, -1],
  ['stopped before its first day', { startDate: d(-1), endDate: d(12), status: 'cancelled', endedAtUtc: noon(-3) }, -1, 12],
] as const)('the list and the plan itself show the same dates: %s', async (_name, over, from, to) => {
  const dates = `${formatDate(d(from))} – ${formatDate(d(to))}`;
  const record = plan(over);
  mockPlans = [record];
  await show(record);
  expect(screen.getByText(dates)).toBeTruthy();
  await screen.unmount();
  await render(<HabitPlans />);
  expect(screen.getByText(`${dates} · ${t(`experiments.phase.${record.status === 'cancelled' ? 'cancelled' : 'finished'}`)}`)).toBeTruthy();
});

it('shows no measures for a plan stopped before its first day', async () => {
  mockLogs = logs(0, 20);
  await show(plan({ referenceStart: d(-7), startDate: d(-1), endDate: d(12), status: 'cancelled', endedAtUtc: noon(-3) }));
  expect(screen.queryByText(t('experiments.everydayTitle'))).toBeNull();
  expectNoComparison('en');
});

it('asks about today while the plan runs, and only waits before it starts', async () => {
  const running = plan({ startDate: d(-3), endDate: d(10), status: 'active', endedAtUtc: null });
  await show(running);
  expect(screen.getByText(t('experiments.kinds.less_short_video.question'))).toBeTruthy();
  expect(experimentsRepo.setStatus).not.toHaveBeenCalled();
  await screen.unmount();
  await show({ ...running, startDate: d(3), endDate: d(16) });
  expect(screen.getByText(t('experiments.referenceNote'))).toBeTruthy();
  expect(screen.queryByText(t('experiments.everydayTitle'))).toBeNull();
});

it('follows the calendar day while a plan screen stays open', async () => {
  const running = plan({ startDate: d(-3), endDate: d(0), durationDays: 14, status: 'active', endedAtUtc: null });
  await show(running);
  expect(screen.getByText(t('experiments.kinds.less_short_video.question'))).toBeTruthy();
  await screen.unmount();
  mockToday = d(1);
  await show(running);
  expect(screen.queryByText(t('experiments.kinds.less_short_video.question'))).toBeNull();
  expect(screen.getAllByText(t('experiments.phase.finished')).length).toBeGreaterThan(0);
});

it('counts a new plan from the day it is saved, not from the day the screen was drawn', async () => {
  mockClock = d(1);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<QueryClientProvider client={client}><NewPlan /></QueryClientProvider>);
  await fireEvent.press(screen.getByRole('radio', { name: t('experiments.kinds.less_short_video.title') }));
  await fireEvent.press(screen.getByRole('button', { name: t('experiments.confirm') }));
  const saved = jest.mocked(experimentsRepo.create).mock.calls[0]![0];
  const { referenceStart, startDate, endDate } = planExperiment(d(1), 14, []);
  expect(saved).toMatchObject({ referenceStart, startDate, endDate });
  expect(saved.startDate).not.toBe(planExperiment(TODAY, 14, []).startDate);
});
