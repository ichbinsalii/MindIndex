import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { router } from 'expo-router';

import Insights from '@/app/(tabs)/insights';
import { DEFAULT_ASSOCIATION_CONFIG, addDays } from '@/core/scoring-engine';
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
  useAssociationQuery: (extended: boolean) => {
    if (!extended) throw new Error('Insights must request the combined analysis');
    return { data: mockSummary, isError: mockError, refetch: jest.fn() };
  },
  useLifestyleLogs: () => ({ data: mockLogs, isError: false, refetch: jest.fn() }),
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
  delete mockParams.view;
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

async function openComparisons(n: number, pinned = false) {
  const title = t('insights.listTitle', {
    label: t(pinned ? 'research.other' : 'insights.comparisons'),
    n,
  });
  const button = await screen.findByRole('button', { name: title, expanded: false });
  await fireEvent.press(button);
  expect(screen.getByRole('button', { name: title, expanded: true })).toBeTruthy();
}

it('explains empty lifestyle logs without showing numerical findings', async () => {
  await mount();
  expect(screen.getByText(t('insights.emptyTitle'))).toBeTruthy();
  expect(screen.getByText(t('insights.emptyBody'))).toBeTruthy();
  expect(screen.queryByText(t('insights.pendingTitle'))).toBeNull();
  expect(screen.queryByText(t('insights.noneFound'))).toBeNull();
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
});

it('keeps compact paired-day counts and unstarted comparisons behind disclosures', async () => {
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

  expect(screen.queryByText(t('insights.pendingTitle'))).toBeNull();
  expect(screen.queryByText(`5 / ${minPairs}`)).toBeNull();
  await openComparisons(3);
  expect(screen.getByText(t('insights.pair', {
    variable: t('chartText.sleepHours'),
    outcome: t('lifestyle.short.focus'),
  }))).toBeTruthy();
  expect(screen.getByText(`5 / ${minPairs}`)).toBeTruthy();
  expect(screen.getByText(`${minPairs - 1} / ${minPairs}`)).toBeTruthy();
  expect(screen.queryByText(`0 / ${minPairs}`)).toBeNull();
  const unstarted = t('insights.showUnstarted', { n: 1 });
  await fireEvent.press(screen.getByRole('button', { name: unstarted, expanded: false }));
  expect(screen.getByText(`0 / ${minPairs}`)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: unstarted, expanded: true }));
  expect(screen.queryByText(`0 / ${minPairs}`)).toBeNull();
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
});

it.each(['en', 'tr'] as const)('reports focus as a noun without calibrated days (%s)', async (language) => {
  setLanguage(language);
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

  expect(screen.getByText(t('insights.findings'))).toBeTruthy();
  expect(screen.queryByText(/ρ/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('insights.details', { n: 21 }), expanded: false }));
  expect(screen.queryByText(new RegExp(lower(t('lifestyle.focus'))))).toBeNull();
  expect(screen.getByText(t('insights.loggedPattern.positive', {
    variable: t('insights.nouns.sleepHours'),
    outcome: lower(t('lifestyle.short.focus')),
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
  expect(questionRepo.get).not.toHaveBeenCalled();
  expect(screen.getByText(t('insights.findings'))).toBeTruthy();
  expect(screen.queryByText(/ρ/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('insights.details', { n: 24 }), expanded: false }));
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

  await openComparisons(1);
  expect(screen.getByText(t('research.variation.insufficient'))).toBeTruthy();
  expect(screen.getByText(t('research.sampleSize', { n: 22 }))).toBeTruthy();
  expect(screen.queryByText(`22 / ${minPairs}`)).toBeNull();
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
});


it('keeps n, rho and adjusted q on each finding and one limitation per list', async () => {
  mockLogs = [{ ...emptyLog('2026-12-12', ''), sleepHours: 7, focus: 4 }];
  mockSummary = result({
    tested: [
      {
        variable: 'sleepHours', outcome: 'focus', n: 21, rho: 0.58,
        p: 0.003, q: 0.024, direction: 'positive', strength: 'strong', reportable: true,
      },
      {
        variable: 'shortVideoMin', outcome: 'stress', n: 19, rho: 0.52,
        p: 0.004, q: 0.031, direction: 'positive', strength: 'strong', reportable: true,
      },
    ],
    untested: [],
  });
  await mount();
  expect(screen.getByText(t('insights.limitations'))).toBeTruthy();
  expect(screen.queryByText(/ρ/)).toBeNull();
  for (const row of mockSummary.extended!.tested) {
    await fireEvent.press(screen.getByRole('button', { name: t('insights.details', { n: row.n }), expanded: false }));
    expect(screen.getByText(t('insights.evidence', {
      n: row.n, rho: formatNumber(row.rho, 2), q: formatNumber(row.q, 3),
    }))).toBeTruthy();
  }
  expect(screen.getAllByText(t('insights.limitations'))).toHaveLength(1);
  expect(screen.queryByText(/caused|because of|damaged/i)).toBeNull();
  expect(screen.queryByText(t('today.indexLabel'))).toBeNull();
});

it('shows a pinned finding once and preserves its own limitation beside other findings', async () => {
  jest.mocked(questionRepo.get).mockResolvedValue('video');
  mockLogs = [{ ...emptyLog('2026-12-12', ''), shortVideoMin: 30, stress: 2 }];
  mockSummary = result({
    tested: [
      {
        variable: 'shortVideoMin', domain: 'attention', n: 24, rho: -0.51,
        p: 0.01, q: 0.052, direction: 'negative', strength: 'strong', reportable: true,
      },
      {
        variable: 'shortVideoMin', outcome: 'stress', n: 19, rho: 0.52,
        p: 0.004, q: 0.031, direction: 'positive', strength: 'strong', reportable: true,
      },
    ],
    untested: [],
  });
  await mount();
  expect(await screen.findByText(t('research.video'))).toBeTruthy();
  const evidence = t('insights.evidence', {
    n: 24, rho: formatNumber(-0.51, 2), q: formatNumber(0.052, 3),
  });
  expect(screen.queryByText(evidence)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('insights.details', { n: 24 }) }));
  expect(screen.queryByText(t('research.matched', { n: 24, min: minPairs }))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: t('insights.details', { n: 19 }) }));
  expect(screen.getAllByText(evidence)).toHaveLength(1);
  expect(screen.getAllByText(t('insights.limitations'))).toHaveLength(2);
  expect(screen.queryByText(/caused|because of|damaged/i)).toBeNull();
});

it('collapses early observations and retains a sample size per observation', async () => {
  mockLogs = Array.from({ length: 8 }, (_, i) => ({
    ...emptyLog(addDays('2026-12-16', -i)!, ''),
    shortVideoMin: i * 15,
    stress: i < 4 ? 1 : 5,
    focus: i < 4 ? 5 : 1,
  }));
  await mount();
  const title = t('rhythm.obs.title');
  expect(screen.queryByText(t('rhythm.obs.limit'))).toBeNull();
  expect(screen.queryByText(t('rhythm.week.title'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: title, expanded: false }));
  expect(screen.getAllByText(t('rhythm.obs.sample', { n: 8 }))).toHaveLength(2);
  expect(screen.getAllByText(t('rhythm.obs.limit'))).toHaveLength(1);
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
  expect(screen.queryByText(/caused|because of|damaged/i)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: title, expanded: true }));
  expect(screen.queryByText(t('rhythm.obs.limit'))).toBeNull();
});

it('keeps method details closed and the experiments row actionable', async () => {
  await mount();
  const method = t('insights.method');
  expect(screen.queryByText(t('insights.methodBody'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: method, expanded: false }));
  expect(screen.getByText(t('insights.methodBody'))).toBeTruthy();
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

it('shows a tested but inconclusive comparison without inventing evidence', async () => {
  mockLogs = [{ ...emptyLog('2026-12-12', ''), sleepHours: 7, focus: 4 }];
  mockSummary = result({
    tested: [{
      variable: 'sleepHours', outcome: 'focus', n: 21, rho: 0.12,
      p: 0.4, q: 0.6, direction: 'positive', strength: 'strong', reportable: false,
    }],
    untested: [],
  });
  await mount();
  expect(screen.queryByText(t('insights.noneFound'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', {
    name: t('insights.comparisons'), expanded: false,
  }));
  expect(screen.getByText(t('insights.noneFound'))).toBeTruthy();
  expect(screen.queryByText(t('insights.limitations'))).toBeNull();
  expect(screen.queryByText(/ρ/)).toBeNull();
});

it('describes sleep duration in Turkish without calling it a rating', async () => {
  setLanguage('tr');
  mockLogs = [{ ...emptyLog('2026-12-12', ''), screenTimeMin: 75, sleepHours: 7 }];
  mockSummary = result({
    tested: [{
      variable: 'screenTimeMin', outcome: 'sleepHours', n: 21, rho: -0.58, p: 0.003, q: 0.024,
      direction: 'negative', strength: 'strong', reportable: true,
    }],
    untested: [],
  });
  await mount();
  expect(screen.getByText('Ekran sürenin daha uzun olduğu günlerde genellikle daha kısa uyudun.')).toBeTruthy();
  expect(screen.queryByText(/ρ/)).toBeNull();
});
