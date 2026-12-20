import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import Restore from '@/app/restore';
import { pickExportFile } from '@/features/backup/pickExportFile';
import { formatDate, setLanguage, t } from '@/i18n';
import { currentDataSummary, restoreFromExport } from '@/services/database/restore';
import { computePendingNotices } from '@/features/data/integrityNotices';
import { reviewActivityChanged } from '@/services/notifications/reviewActivity';
import { RATING_SCALES, emptyLegacyRatings, emptyLog } from '@/types/lifestyle';

const date = '2026-12-16';
const exportedAtUtc = '2026-12-16T12:00:00Z';
const mockSetDemoMode = jest.fn();
let mockIsDemo: boolean;

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: {
    demoMode: boolean;
    setDemoMode: (value: boolean) => void;
  }) => unknown) => select({
    demoMode: mockIsDemo,
    setDemoMode: mockSetDemoMode,
  }),
}));
jest.mock('@/features/backup/pickExportFile', () => ({
  FileTooLargeError: class FileTooLargeError extends Error {},
  pickExportFile: jest.fn(),
}));
jest.mock('@/services/database/restore', () => ({
  RestoreConflictError: class RestoreConflictError extends Error {},
  currentDataSummary: jest.fn(),
  restoreFromExport: jest.fn(),
}));
jest.mock('@/services/database/exportFile', () => ({
  shareExport: jest.fn(),
}));
jest.mock('@/features/data/integrityNotices', () => ({
  computePendingNotices: jest.fn(async () => undefined),
}));
jest.mock('@/services/notifications/reviewActivity', () => ({
  reviewActivityChanged: jest.fn(),
}));

function exportText(isDemo = false) {
  return JSON.stringify({
    format: 'mindindex-export',
    formatVersion: 1,
    exportedAtUtc,
    sessions: [],
    lifestyleLogs: [
      { localDate: date, updatedAtUtc: exportedAtUtc, sleepHours: 8, focus: 4, isDemo },
    ],
    baselineEvents: [],
    experiments: [],
    experimentDays: [],
    runChecks: [],
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  setLanguage('en');
  mockIsDemo = false;
  jest.mocked(currentDataSummary).mockResolvedValue({
    sessions: 4,
    logDays: 2,
    experiments: 0,
  });
  jest.mocked(restoreFromExport).mockResolvedValue(undefined);
});

async function openAndPick(text: string) {
  jest.mocked(pickExportFile).mockResolvedValueOnce({
    name: 'backup.json',
    text,
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <Restore />
    </QueryClientProvider>,
  );
  expect(screen.getByText(t('restore.intro'))).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(t('restore.pick')));
}

function expectNoWrite() {
  expect(restoreFromExport).not.toHaveBeenCalled();
  expect(computePendingNotices).not.toHaveBeenCalled();
  expect(reviewActivityChanged).not.toHaveBeenCalled();
  expect(mockSetDemoMode).not.toHaveBeenCalled();
}

it('reports invalid JSON and offers another file without reading or writing device data', async () => {
  await openAndPick('{');

  expect(await screen.findByText(t('restore.errors.notJson'))).toBeTruthy();
  expect(screen.getByLabelText(t('restore.pickAnother'))).toBeTruthy();
  expect(screen.queryByText(t('restore.inFile'))).toBeNull();
  expect(currentDataSummary).not.toHaveBeenCalled();
  expectNoWrite();

  jest.mocked(pickExportFile).mockResolvedValueOnce(null);
  await fireEvent.press(screen.getByLabelText(t('restore.pickAnother')));
  expect(await screen.findByLabelText(t('restore.pick'))).toBeTruthy();
  expect(pickExportFile).toHaveBeenCalledTimes(2);
  expectNoWrite();
});

it('previews a valid export and waits for replacement confirmation before writing', async () => {
  await openAndPick(exportText());

  expect(await screen.findByText(t('restore.inFile'))).toBeTruthy();
  expect(screen.getByText('backup.json')).toBeTruthy();
  expect(screen.queryByText(t('restore.intro'))).toBeNull();
  for (const note of ['replace', 'kept', 'consent', 'demo'] as const) {
    expect(screen.getByText(t(`restore.notes.${note}`))).toBeTruthy();
  }
  expect(screen.getByText(t('restore.sessionsValue', { n: 0, d: 0 }))).toBeTruthy();
  expect(screen.getByText('1')).toBeTruthy();
  const day = formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' });
  expect(screen.getByText(`${day} – ${day}`)).toBeTruthy();
  expect(screen.getByText(t('restore.onDevice'))).toBeTruthy();
  expect(screen.getByLabelText(t('restore.exportFirst'))).toBeTruthy();
  expect(currentDataSummary).toHaveBeenCalledTimes(1);
  expectNoWrite();

  await fireEvent.press(screen.getByLabelText(t('restore.restore')));
  expect(await screen.findByText(t('restore.confirmTitle'))).toBeTruthy();
  expect(screen.getByText(t('restore.confirmBody'))).toBeTruthy();
  expectNoWrite();

  await fireEvent.press(screen.getByLabelText(t('restore.confirm')));
  expect(await screen.findByText(t('restore.done', { n: 0, d: 1 }))).toBeTruthy();
  expect(restoreFromExport).toHaveBeenCalledTimes(1);
  expect(restoreFromExport).toHaveBeenCalledWith(expect.objectContaining({
    sessions: [],
    lifestyleLogs: [
      expect.objectContaining({
        localDate: date, sleepHours: 8, isDemo: false, focus: null,
        legacyRatings: { ...emptyLegacyRatings(), focus: 4 },
      }),
    ],
  }));
  expect(reviewActivityChanged).toHaveBeenCalledTimes(1);
  expect(mockSetDemoMode).toHaveBeenCalledWith(false);
  // D-060: the restore notice is summarised right after the restore, on the restored dataset.
  expect(computePendingNotices).toHaveBeenCalledTimes(1);
  expect(jest.mocked(restoreFromExport).mock.invocationCallOrder[0]!)
    .toBeLessThan(jest.mocked(computePendingNotices).mock.invocationCallOrder[0]!);
});

it('reports a successful restore even when the notice summary cannot be computed yet', async () => {
  jest.mocked(computePendingNotices).mockRejectedValueOnce(new Error('busy'));
  await openAndPick(exportText());
  await fireEvent.press(await screen.findByLabelText(t('restore.restore')));
  await fireEvent.press(await screen.findByLabelText(t('restore.confirm')));
  expect(await screen.findByText(t('restore.done', { n: 0, d: 1 }))).toBeTruthy();
  expect(computePendingNotices).toHaveBeenCalledTimes(1);
});

it('previews and restores both v2 rating sets only after confirmation', async () => {
  const log = {
    ...emptyLog(date, exportedAtUtc),
    energy: 0, focus: 3, stress: 10,
    legacyRatings: { ...emptyLegacyRatings(), focus: 3, stress: 2.5 },
    activityMin: 30, caffeineCups: 1, longVideoMin: 45,
  };
  await openAndPick(JSON.stringify({
    format: 'mindindex-export', formatVersion: 2, schemaVersion: 7,
    ratingScales: RATING_SCALES, exportedAtUtc, lifestyleLogs: [log],
  }));
  expect(await screen.findByText(t('restore.inFile'))).toBeTruthy();
  expectNoWrite();
  await fireEvent.press(screen.getByLabelText(t('restore.restore')));
  expect(await screen.findByText(t('restore.confirmTitle'))).toBeTruthy();
  expectNoWrite();
  await fireEvent.press(screen.getByLabelText(t('restore.confirm')));
  expect(await screen.findByText(t('restore.done', { n: 0, d: 1 }))).toBeTruthy();
  expect(restoreFromExport).toHaveBeenCalledWith(expect.objectContaining({ lifestyleLogs: [log] }));
});

it.each([
  { ratingScales: null, energy: 0 },
  { ratingScales: { current: '1-5', legacy: '1-5' }, energy: 3 },
  { ratingScales: RATING_SCALES, energy: 2.5 },
  { ratingScales: RATING_SCALES, energy: 11 },
])('rejects malformed v2 data before preview or write %#', async ({ ratingScales, energy }) => {
  await openAndPick(JSON.stringify({
    format: 'mindindex-export', formatVersion: 2, schemaVersion: 7,
    ratingScales, exportedAtUtc,
    lifestyleLogs: [{ ...emptyLog(date, exportedAtUtc), energy }],
  }));
  expect(await screen.findByText(t('restore.errors.invalidRecords'))).toBeTruthy();
  expect(screen.queryByText(t('restore.inFile'))).toBeNull();
  expect(currentDataSummary).not.toHaveBeenCalled();
  expectNoWrite();
});

it('rejects files containing demo records before preview or write', async () => {
  mockIsDemo = true;
  await openAndPick(exportText(true));

  expect(await screen.findByText(t('restore.errors.demoRecords'))).toBeTruthy();
  expect(screen.getByLabelText(t('restore.pickAnother'))).toBeTruthy();
  expect(screen.queryByText(t('restore.inFile'))).toBeNull();
  expect(currentDataSummary).not.toHaveBeenCalled();
  expectNoWrite();
});

it('keeps demo mode and personal data unchanged when replacement is cancelled', async () => {
  mockIsDemo = true;
  await openAndPick(exportText());

  expect(await screen.findByText(t('restore.notes.demo'))).toBeTruthy();
  expectNoWrite();

  await fireEvent.press(screen.getByLabelText(t('restore.restore')));
  expect(await screen.findByText(t('restore.confirmTitle'))).toBeTruthy();
  expectNoWrite();

  await fireEvent.press(screen.getByLabelText(t('common.cancel')));
  expect(await screen.findByText(t('restore.inFile'))).toBeTruthy();
  expectNoWrite();
});

it.each(['en', 'tr'] as const)('%s: a file with values this version cannot read is rejected without writing, with neutral wording (D-060 R1.5)', async (lang) => {
  setLanguage(lang);
  const file = JSON.parse(exportText()) as Record<string, unknown>;
  file.experiments = [{
    id: 'e', kind: 'more_reading', durationDays: 14, referenceStart: '2026-12-01', startDate: '2026-12-08',
    endDate: '2026-12-21', status: 'paused', createdAtUtc: 'x', endedAtUtc: null, ifThenPlan: null, setupDone: [],
  }];
  await openAndPick(JSON.stringify(file));
  expect(await screen.findByText(t('restore.errors.unsupportedRecords'))).toBeTruthy();
  expect(currentDataSummary).not.toHaveBeenCalled();
  expectNoWrite();
  // Not proof of a newer authentic version, and not "damaged".
  expect(t('restore.errors.unsupportedRecords')).not.toMatch(/newer|update|damag|corrupt|daha yeni|güncelle|bozuk|hasar/i);
});

it.each(['en', 'tr'] as const)('%s: an unknown format version is refused without claiming it came from a newer MindIndex (D-060 review R3)', async (lang) => {
  setLanguage(lang);
  const file = JSON.parse(exportText()) as Record<string, unknown>;
  file.formatVersion = 3;
  await openAndPick(JSON.stringify(file));
  const message = t('restore.errors.newerVersion');
  expect(await screen.findByText(message)).toBeTruthy();
  expect(currentDataSummary).not.toHaveBeenCalled();
  expectNoWrite();
  // A newer version is offered only as a possibility, never stated as fact.
  expect(message).not.toMatch(/This file was made by a newer|daha yeni bir sürümüyle oluşturulmuş\./i);
  expect(message).toMatch(lang === 'en' ? /\bIf it was made by a newer version\b/ : /oluşturulduysa/);
  expect(message).toMatch(lang === 'en' ? /Nothing was changed\./ : /Hiçbir şey değişmedi\./);
});
