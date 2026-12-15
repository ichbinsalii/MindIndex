import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import Insights from '@/app/(tabs)/insights';
import { DEFAULT_ASSOCIATION_CONFIG } from '@/core/scoring-engine';
import type {
  AssociationSummary,
  ExtendedAnalysis,
} from '@/features/analytics/associations';
import { formatNumber, lower, setLanguage, t } from '@/i18n';
import { questionRepo } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

const minPairs = DEFAULT_ASSOCIATION_CONFIG.minPairs;
let mockDemo: boolean;
let mockLogs: LifestyleLog[];
let mockSummary: AssociationSummary | undefined;
let mockError: boolean;

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/data/hooks', () => ({
  useAssociationQuery: (extended: boolean) => {
    if (!extended) throw new Error('Insights must request the combined analysis');
    return { data: mockSummary, isError: mockError, refetch: jest.fn() };
  },
  useLifestyleLogs: () => ({ data: mockLogs, isError: false }),
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) =>
    select({ demoMode: mockDemo }),
}));
jest.mock('@/services/database/repositories', () => ({
  questionRepo: { get: jest.fn(), set: jest.fn() },
  profileRepo: { get: jest.fn().mockResolvedValue(null) },
}));

function result(extended: ExtendedAnalysis): AssociationSummary {
  return {
    analysis: {
      tested: extended.tested.filter((row) => 'domain' in row),
      untested: extended.untested.filter((row) => 'domain' in row),
    },
    extended,
    pairedDays: 0,
    minPairs,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  setLanguage('en');
  mockDemo = false;
  mockError = false;
  mockLogs = [];
  mockSummary = result({ tested: [], untested: [] });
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

it('explains empty lifestyle logs without showing numerical findings', async () => {
  await mount();
  expect(screen.getByText(t('insights.emptyTitle'))).toBeTruthy();
  expect(screen.getByText(t('insights.emptyBody'))).toBeTruthy();
  expect(screen.queryByText(t('insights.pendingTitle'))).toBeNull();
  expect(screen.queryByText(t('insights.noneFound'))).toBeNull();
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
});

it('shows the remaining paired days for each incomplete comparison', async () => {
  mockLogs = [{ ...emptyLog('2026-12-12', ''), sleepHours: 7, focus: 4 }];
  mockSummary = result({
    tested: [],
    untested: [
      { variable: 'sleepHours', outcome: 'focus', n: 5, reason: 'insufficient_pairs' },
      { variable: 'stress', domain: 'attention', n: minPairs - 1, reason: 'insufficient_pairs' },
      { variable: 'shortVideoMin', outcome: 'stress', n: 0, reason: 'insufficient_pairs' },
    ],
  });
  await mount();

  expect(screen.getByText(t('insights.pair', {
    variable: t('lifestyle.sleepHours'),
    outcome: t('lifestyle.focus'),
  }))).toBeTruthy();
  expect(screen.getByText(t('insights.remaining', {
    n: 5, remaining: minPairs - 5,
  }))).toBeTruthy();
  expect(screen.getByText(t('insights.oneRemaining', {
    n: minPairs - 1, remaining: 1,
  }))).toBeTruthy();

  await fireEvent.press(screen.getByLabelText(t('insights.showUnstarted', { n: 1 })));
  expect(screen.getByText(t('insights.remaining', {
    n: 0, remaining: minPairs,
  }))).toBeTruthy();
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
});

it('shows a reportable lifestyle outcome without calibrated task days', async () => {
  mockLogs = [{ ...emptyLog('2026-12-12', ''), sleepHours: 7, focus: 4 }];
  mockSummary = result({
    tested: [{
      variable: 'sleepHours',
      outcome: 'focus',
      n: 21,
      rho: 0.58,
      p: 0.003,
      q: 0.024,
      direction: 'positive',
      strength: 'strong',
      reportable: true,
    }],
    untested: [],
  });
  await mount();

  expect(screen.getByText(t('insights.loggedPattern.positive', {
    variable: t('insights.nouns.sleepHours'),
    outcome: lower(t('lifestyle.focus')),
  }))).toBeTruthy();
  expect(screen.getByText(t('insights.evidence', {
    n: 21, rho: formatNumber(0.58, 2), q: formatNumber(0.024, 3),
  }))).toBeTruthy();
  expect(screen.getByText(t('insights.limitations'))).toBeTruthy();
  expect(screen.queryByText(t('insights.emptyTitle'))).toBeNull();
});

it('labels demo data and shows a localized negative task association', async () => {
  setLanguage('tr');
  mockDemo = true;
  mockLogs = [{ ...emptyLog('2026-12-12', ''), isDemo: true, stress: 4 }];
  mockSummary = result({
    tested: [{
      variable: 'stress',
      domain: 'attention',
      n: 24,
      rho: -0.51,
      p: 0.01,
      q: 0.052,
      direction: 'negative',
      strength: 'strong',
      reportable: true,
    }],
    untested: [],
  });
  await mount();

  expect(screen.getByText(t('common.demoBadge'))).toBeTruthy();
  expect(screen.getByText(t('insights.pattern.negative', {
    variable: t('insights.nouns.stress'),
    domain: lower(t('domains.attention')),
  }))).toBeTruthy();
  expect(screen.getByText(t('insights.evidence', {
    n: 24, rho: formatNumber(-0.51, 2), q: formatNumber(0.052, 3),
  }))).toBeTruthy();
  expect(screen.getByText(t('insights.limitations'))).toBeTruthy();
});

it('distinguishes insufficient variation from insufficient paired days', async () => {
  mockLogs = [{ ...emptyLog('2026-12-12', ''), sleepHours: 7 }];
  mockSummary = result({
    tested: [],
    untested: [{
      variable: 'sleepHours',
      outcome: 'focus',
      n: 22,
      reason: 'no_variation',
    }],
  });
  await mount();

  expect(screen.getByText(t('insights.littleVariation', { n: 22 }))).toBeTruthy();
  expect(screen.queryByText(t('insights.remaining', {
    n: 22, remaining: 0,
  }))).toBeNull();
});
