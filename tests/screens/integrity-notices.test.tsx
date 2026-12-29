import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import DataChecks from '@/app/data-checks';
import type { ImpactSummary } from '@/features/analytics/consistencyImpact';
import type { DisplayNotice } from '@/features/data/integrityNotices';
import { IntegrityBanner, bannerLines, bannerNotice, noticeLines } from '@/features/data/IntegrityNotice';
import { en } from '@/i18n/en';
import { tr } from '@/i18n/tr';
import { setLanguage, t } from '@/i18n';

let mockDemo = false;
let mockNotices: { data?: DisplayNotice[]; isLoading?: boolean; isError?: boolean } = { data: [] };
const mockAck = jest.fn();
const mockRefetch = jest.fn();

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: mockDemo }),
}));
jest.mock('@/features/data/hooks', () => ({
  useIntegrityNotices: () => ({ refetch: mockRefetch, ...mockNotices }),
  useAcknowledgeNotice: () => mockAck,
}));

const zero = { engineChanged: 0, displayedChanged: 0, lost: 0, gained: 0 };
const counts = { total: 40, qualified: 30, excluded: 10, version: 4, malformed: 1, mismatch: 5 };

function determined(over: Partial<Extract<ImpactSummary, { status: 'determined' }>> = {}): ImpactSummary {
  return {
    v: 1, status: 'determined', basis: 'full', eventDate: '2026-12-01',
    event: { ...counts, otherwiseEligible: 6 },
    referenceChanged: ['reaction_time'],
    task: { engineChanged: 49, displayedChanged: 40, lost: 6, gained: 0 },
    composite: { engineChanged: 12, displayedChanged: 9, lost: 1, gained: 0 },
    comparisons: { lost: 3, gained: 0 },
    ...over,
  };
}

function notice(over: Partial<DisplayNotice> = {}): DisplayNotice {
  return {
    id: 1, kind: 'migration', occurredAtUtc: '2026-12-01T09:00:00.000Z', scoringVersion: '1.7.0',
    attribution: 'established', eventCounts: counts, summary: determined(), computedAtUtc: '2026-12-01T09:00:01.000Z',
    attempts: 1, acknowledgedAtUtc: null,
    ...over,
  };
}

const quiet = determined({
  event: { total: 10, qualified: 10, excluded: 0, version: 0, malformed: 0, mismatch: 0, otherwiseEligible: 0 },
  referenceChanged: [], task: zero, composite: zero, comparisons: { lost: 0, gained: 0 },
});
const undetermined: ImpactSummary = { v: 1, status: 'undetermined', reason: 'changed_since_event', eventDate: '2026-12-01', event: counts };
const attribution: ImpactSummary = { v: 1, status: 'undetermined', reason: 'attribution' };

beforeEach(() => {
  jest.clearAllMocks();
  mockDemo = false;
  mockNotices = { data: [] };
  setLanguage('en');
});
afterAll(() => setLanguage('en'));

describe('banner selection (R1.4 materiality)', () => {
  it('A1: no banner when nothing was excluded and nothing changed', () => {
    expect(bannerNotice([notice({ summary: quiet })])).toBeUndefined();
  });

  it('A2/A3: shows the newest unacknowledged relevant notice', () => {
    const newest = notice({ id: 2 });
    expect(bannerNotice([newest, notice({ id: 1 })])).toBe(newest);
  });

  it('never shows a pending summary', () => {
    expect(bannerNotice([notice({ summary: null })])).toBeUndefined();
  });

  it('A10: an acknowledged notice is not shown again', () => {
    expect(bannerNotice([notice({ acknowledgedAtUtc: '2026-12-02T00:00:00.000Z' })])).toBeUndefined();
  });

  it('A23: undetermined is relevant even without a known excluded record', () => {
    expect(bannerNotice([notice({ summary: attribution, eventCounts: null, attribution: 'unknown' })])).toBeDefined();
  });

  it('distinguishes a visible change from an exclusion with no visible change', () => {
    expect(bannerLines(notice())).toContain(t('integrity.banner.scoresMayDiffer'));
    const hidden = determined({ referenceChanged: [], task: { ...zero, engineChanged: 2 }, composite: zero, comparisons: { lost: 0, gained: 0 } });
    expect(bannerLines(notice({ summary: hidden }))).toContain(t('integrity.banner.noVisibleChange'));
  });
});

describe.each(['en', 'tr'] as const)('wording in %s (A13, A23, A24, A6)', (lang) => {
  beforeEach(() => setLanguage(lang));

  it('A24: migration keeps measurements; restore names the replacement', () => {
    const migration = noticeLines(notice());
    const restore = noticeLines(notice({ kind: 'restore' }));
    expect(migration).toContain(t('integrity.kept', { n: '40' }));
    expect(migration).not.toContain(t('integrity.replaced'));
    expect(restore).toContain(t('integrity.restored', { n: '40' }));
    expect(restore).toContain(t('integrity.replaced'));
    expect(restore.join(' ')).not.toContain(t('integrity.kept', { n: '40' }));
    expect(bannerLines(notice())[0]).toBe(t('integrity.banner.migration'));
    expect(bannerLines(notice({ kind: 'restore' }))[0]).toBe(t('integrity.banner.restore'));
  });

  it('lists counted, excluded, reasons, otherwise-eligible, references and separate displayed and engine counts', () => {
    const lines = noticeLines(notice());
    for (const line of [
      t('integrity.counted', { n: '30' }),
      t('integrity.notCounted', { n: '10' }),
      t('integrity.reason.version', { n: '4' }),
      t('integrity.reason.malformed', { n: '1' }),
      t('integrity.reason.mismatch', { n: '5' }),
      t('integrity.otherwiseEligible', { n: '6' }),
      t('integrity.referenceChanged', { tasks: t('tasks.reaction_time.name') }),
      t('integrity.taskShown', { n: '40' }),
      t('integrity.compositeShown', { n: '9' }),
      t('integrity.taskLost', { n: '6' }),
      t('integrity.compositeLost', { n: '1' }),
      t('integrity.comparisonsLost', { n: '3' }),
      t('integrity.engine', { task: '49', composite: '12' }),
      t('integrity.mechanical'),
    ]) expect(lines).toContain(line);
  });

  it('A6: unknown-version records add the comparability note', () => {
    expect(noticeLines(notice())).toContain(t('integrity.versionNote', { n: '4' }));
    const none = determined({ event: { ...counts, version: 0, otherwiseEligible: 6 } });
    expect(noticeLines(notice({ summary: none })).join(' ')).not.toContain(t('integrity.versionNote', { n: '0' }));
  });

  it('A23: undetermined says the effect could not be determined, with the reason', () => {
    expect(bannerLines(notice({ summary: undetermined }))).toEqual([t('integrity.banner.undeterminedMigration')]);
    expect(bannerLines(notice({ kind: 'restore', summary: undetermined }))).toEqual([t('integrity.banner.undeterminedRestore')]);
    const lines = noticeLines(notice({ summary: undetermined }));
    expect(lines[0]).toBe(t('integrity.undetermined.changed_since_event'));
    expect(lines).toContain(t('integrity.atTheTime', { total: '40', excluded: '10' }));
    expect(noticeLines(notice({ summary: attribution }))[0]).toBe(t('integrity.undetermined.attribution'));
    expect(noticeLines(notice({ summary: { ...attribution, reason: 'failed' } }))[0]).toBe(t('integrity.undetermined.failed'));
  });

  it('basis no_excluded_at_event says nothing was left out and claims no score changes', () => {
    const lines = noticeLines(notice({ summary: { ...quiet, basis: 'no_excluded_at_event', event: { ...quiet.status === 'determined' ? quiet.event : counts, otherwiseEligible: null } } as ImpactSummary }));
    expect(lines).toContain(t('integrity.noneExcluded'));
    expect(lines.join(' ')).not.toContain(t('integrity.mechanical'));
  });

  it('pending summaries say they are being calculated', () => {
    expect(noticeLines(notice({ summary: null }))).toEqual([t('integrity.pending')]);
  });
});

describe('copy rules (R1.4)', () => {
  const strings = (o: unknown): string[] =>
    typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : [];

  it.each([['en', en], ['tr', tr]] as const)('%s: no causal, medical or database language; every key present', (_lang, dict) => {
    const all = [...strings(dict.integrity), dict.trends.markerRestore, ...strings(dict.report)];
    expect(all.length).toBeGreaterThan(40);
    for (const s of strings(dict.integrity).concat(dict.trends.markerRestore)) {
      expect(s).not.toMatch(/\b(caus|because|led to|result(ed)? in|damag|diagnos|brain|database|sqlite|table)|neden ol|yüzünden|sebep|hasar|teşhis|beyin|veritaban/i);
    }
    expect(Object.keys(dict.integrity)).toEqual(Object.keys(en.integrity));
    expect(Object.keys(dict.integrity.banner)).toEqual(Object.keys(en.integrity.banner));
    expect(Object.keys(dict.integrity.undetermined)).toEqual(Object.keys(en.integrity.undetermined));
  });

  it('restore copy never says nothing is deleted', () => {
    for (const dict of [en, tr]) {
      for (const s of [dict.integrity.banner.restore, dict.integrity.restored, dict.integrity.replaced, dict.integrity.banner.undeterminedRestore]) {
        expect(s).not.toMatch(/deletes nothing|nothing is (ever )?deleted|hiçbir şey silinmez|silmez/i);
      }
    }
  });
});

describe('Today banner', () => {
  it('shows the relevant notice with quiet actions, navigates and dismisses', async () => {
    mockNotices = { data: [notice({ id: 7 })] };
    await render(<IntegrityBanner />);
    expect(screen.getByText(t('integrity.banner.migration'))).toBeTruthy();
    expect(screen.getByText(t('integrity.banner.scoresMayDiffer'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('integrity.see') }));
    expect(router.push).toHaveBeenCalledWith('/data-checks');
    await fireEvent.press(screen.getByRole('button', { name: t('integrity.dismiss') }));
    expect(mockAck).toHaveBeenCalledWith(7);
  });

  it('A10: renders nothing once acknowledged; A1: nothing for an immaterial notice; nothing while pending', async () => {
    for (const data of [
      [notice({ acknowledgedAtUtc: '2026-12-02T00:00:00.000Z' })],
      [notice({ summary: quiet })],
      [notice({ summary: null })],
      [],
    ]) {
      mockNotices = { data };
      const view = await render(<IntegrityBanner />);
      expect(view.toJSON()).toBeNull();
      await view.unmount();
    }
  });

  it('A13: renders in Turkish', async () => {
    setLanguage('tr');
    mockNotices = { data: [notice({ kind: 'restore', summary: undetermined })] };
    await render(<IntegrityBanner />);
    expect(screen.getByText(tr.integrity.banner.undeterminedRestore)).toBeTruthy();
    expect(screen.getByRole('button', { name: tr.integrity.see })).toBeTruthy();
  });
});

describe('Data checks screen', () => {
  it('handles loading, error and empty states', async () => {
    mockNotices = { isLoading: true };
    let view = await render(<DataChecks />);
    expect(screen.getByLabelText(t('common.loading'))).toBeTruthy();
    await view.unmount();

    mockNotices = { isError: true };
    view = await render(<DataChecks />);
    await fireEvent.press(screen.getByRole('button', { name: t('common.retry') }));
    expect(mockRefetch).toHaveBeenCalled();
    await view.unmount();

    mockNotices = { data: [] };
    await render(<DataChecks />);
    expect(screen.getByText(t('integrity.empty'))).toBeTruthy();
  });

  it('A10: an acknowledged notice is still listed, without a dismiss action', async () => {
    mockNotices = { data: [notice({ acknowledgedAtUtc: '2026-12-02T00:00:00.000Z' })] };
    await render(<DataChecks />);
    expect(screen.getByText(t('integrity.mechanical'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('integrity.dismiss') })).toBeNull();
  });

  it('lists each notice with its own title and dismisses an unacknowledged one', async () => {
    mockNotices = { data: [notice({ id: 3, kind: 'restore' }), notice({ id: 2, summary: attribution, attribution: 'unknown', eventCounts: null })] };
    await render(<DataChecks />);
    expect(screen.getByText(t('integrity.replaced'))).toBeTruthy();
    expect(screen.getByText(t('integrity.undetermined.attribution'))).toBeTruthy();
    const dismiss = screen.getAllByRole('button', { name: t('integrity.dismiss') });
    expect(dismiss).toHaveLength(2);
    await fireEvent.press(dismiss[0]!);
    expect(mockAck).toHaveBeenCalledWith(3);
  });
});
