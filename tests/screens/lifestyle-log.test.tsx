import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import LifestyleScreen from '@/app/lifestyle';
import { ThemeProvider } from '@/design-system/themes/ThemeProvider';
import { setLanguage, t } from '@/i18n';
import { lifestyleRepo } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';
import { todayLocal } from '@/utils/time';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/research/useQuestion', () => ({ useQuestion: () => ({ selected: null }) }));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: false }),
}));
jest.mock('@/services/database/repositories', () => ({
  lifestyleRepo: { get: jest.fn(), upsert: jest.fn() },
}));

const today = todayLocal();
let yesterdayLog: LifestyleLog | null = null;

beforeEach(() => {
  setLanguage('en');
  jest.clearAllMocks();
  yesterdayLog = { ...emptyLog('2000-01-01', 'x'), screenTimeMin: 240, shortVideoMin: 60, sleepHours: 7, mood: 4 };
  jest.mocked(lifestyleRepo.get).mockImplementation(async (date: string) => (date === today ? null : yesterdayLog));
  jest.mocked(lifestyleRepo.upsert).mockResolvedValue(undefined);
});

async function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <LifestyleScreen />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

it('asks four things by default and keeps the rest one tap away', async () => {
  await mount();
  expect(await screen.findByText(t('lifestyle.sleepHours'))).toBeTruthy();
  expect(screen.getByText('Estimates are fine. Logs never change your score.')).toBeTruthy();
  expect(screen.getByText(t('lifestyle.focus'))).toBeTruthy();
  expect(screen.queryByText(t('lifestyle.moodOnToday'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.reusedNote'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.caffeine'))).toBeNull();
  // Mood and energy are rated on Today, never twice.
  expect(screen.queryByText(t('lifestyle.mood'))).toBeNull();
  fireEvent.press(screen.getByText(t('lifestyle.more', { n: 4 })));
  expect(await screen.findByText(t('lifestyle.stress'))).toBeTruthy();
  expect(screen.queryByText(t('lifestyle.caffeine'))).toBeNull();
  expect(screen.getByText('Go to Today for mood and energy.')).toBeTruthy();
  expect(screen.queryByText(t('lifestyle.mood'))).toBeNull();
});

it('copies yesterday’s amounts only on request, never sleep or ratings, and saves only on Save', async () => {
  await mount();
  fireEvent.press(await screen.findByText(t('lifestyle.reuseYesterday')));
  expect(await screen.findByText('Check the amounts before saving.')).toBeTruthy();
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText(t('common.save')));
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledTimes(1));
  const saved = jest.mocked(lifestyleRepo.upsert).mock.calls[0]![0];
  expect(saved).toEqual({
    localDate: today, screenTimeMin: 240, shortVideoMin: 60,
    updatedAtUtc: expect.any(String), isDemo: false,
  });
  expect(saved).not.toHaveProperty('sleepHours');
  expect(saved).not.toHaveProperty('mood');
  expect(saved).not.toHaveProperty('energy');
  expect(saved).not.toHaveProperty('legacyRatings');
});

it('saves an explicit zero without resubmitting ratings from Today or historical fields', async () => {
  const stored = {
    ...emptyLog(today, 'old'),
    mood: 7, energy: 6, focus: 9, activityMin: 45,
    legacyRatings: { ...emptyLog(today, 'old').legacyRatings, focus: 4 },
  };
  jest.mocked(lifestyleRepo.get).mockImplementation(async (date) => date === today ? stored : null);
  await mount();
  const zero = `${t('lifestyle.focus')}, ${t('rhythm.week.rating', { n: 0 })}`;
  await fireEvent.press(await screen.findByLabelText(zero));
  await fireEvent.press(screen.getByText(t('common.save')));
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledTimes(1));
  expect(lifestyleRepo.upsert).toHaveBeenCalledWith({
    localDate: today, updatedAtUtc: expect.any(String), isDemo: false, focus: 0,
  });
});

it('offers no copy when yesterday has nothing to reuse', async () => {
  yesterdayLog = null;
  await mount();
  expect(await screen.findByText(t('lifestyle.sleepHours'))).toBeTruthy();
  expect(screen.queryByText(t('lifestyle.reuseYesterday'))).toBeNull();
});


it('uses the shorter Turkish notes without revealing extra fields or saving automatically', async () => {
  setLanguage('tr');
  await mount();
  expect(await screen.findByText('Yaklaşık değerler yeterli. Kayıtların puanını değiştirmez.')).toBeTruthy();
  expect(screen.queryByText(t('lifestyle.moodOnToday'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.caffeine'))).toBeNull();
  await fireEvent.press(await screen.findByText(t('lifestyle.reuseYesterday')));
  expect(await screen.findByText('Kaydetmeden önce miktarları kontrol et.')).toBeTruthy();
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(t('lifestyle.more', { n: 4 })));
  expect(await screen.findByText("Ruh hâli ve enerji için Bugün'e git.")).toBeTruthy();
  expect(screen.queryByText(t('lifestyle.mood'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.energy'))).toBeNull();
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});
