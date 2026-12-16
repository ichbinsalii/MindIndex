import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ThemeProvider } from '@/design-system/themes/ThemeProvider';
import { DailyCheckIn } from '@/features/rhythm/DailyCheckIn';
import { setLanguage, t } from '@/i18n';
import { lifestyleRepo } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

jest.mock('react-native-gesture-handler');
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: false }),
}));
jest.mock('react-native-reanimated', () => jest.requireActual('../helpers/scrubberReanimated'));
jest.mock('@/services/database/repositories', () => ({
  lifestyleRepo: { upsert: jest.fn() },
}));
jest.mock('@/services/notifications/reviewActivity', () => ({
  reviewActivityChanged: jest.fn(),
}));

const today = '2026-12-16';
const yesterday = '2026-12-15';
const metadata = { localDate: today, updatedAtUtc: expect.any(String), isDemo: false };

beforeEach(() => {
  setLanguage('en');
  jest.clearAllMocks();
  jest.mocked(lifestyleRepo.upsert).mockResolvedValue(undefined);
});

async function mount(todayLog: LifestyleLog | null, yesterdayLog: LifestyleLog | null = null) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <DailyCheckIn today={today} todayLog={todayLog} yesterdayLog={yesterdayLog} />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

it('offers energy and mood as unset 0–10 controls with their own endpoints', async () => {
  await mount(null);
  const controls = screen.getAllByRole('adjustable');
  expect(controls.map((control) => control.props.accessibilityLabel)).toEqual(['Energy', 'Mood']);
  for (const control of controls) {
    expect(control.props.accessibilityValue).toEqual({
      min: 0,
      max: 10,
      text: 'Not recorded',
    });
  }
  expect(screen.getByText('None', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText('Very high', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText('Very low', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText('Very good', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryAllByRole('radio')).toHaveLength(0);
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});

it('immediately saves a first adjustment as zero for energy alone', async () => {
  await mount({ ...emptyLog(today, 'old'), mood: 8, focus: 9, sleepHours: 7.25 });
  await fireEvent(screen.getByRole('adjustable', { name: 'Energy' }), 'accessibilityAction', {
    nativeEvent: { actionName: 'increment' },
  });
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledTimes(1));
  expect(lifestyleRepo.upsert).toHaveBeenCalledWith({ ...metadata, energy: 0 });
});

it('saves a mood drag once on release and never saves its intermediate previews', async () => {
  await mount({ ...emptyLog(today, 'old'), energy: 4, mood: 3 });
  const mood = () => screen.getByRole('adjustable', { name: 'Mood' });
  await fireEvent(mood(), 'layout', {
    nativeEvent: { layout: { width: 216, height: 44, x: 0, y: 0 } },
  });
  await fireEvent(mood(), 'scrubberStart', 108);
  await fireEvent(mood(), 'scrubberMove', 148);
  expect(screen.getByText('7/10')).toBeTruthy();
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
  await fireEvent(mood(), 'scrubberEnd', 168);
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledTimes(1));
  expect(lifestyleRepo.upsert).toHaveBeenCalledWith({ ...metadata, mood: 8 });
});

it('immediately clears only mood, including a recorded zero', async () => {
  await mount({ ...emptyLog(today, 'old'), energy: 5, mood: 0, stress: 2 });
  await fireEvent.press(screen.getByRole('button', { name: 'Clear Mood' }));
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledWith({
    ...metadata,
    mood: null,
  }));
  expect(lifestyleRepo.upsert).toHaveBeenCalledTimes(1);
});

it('keeps the comparison with yesterday for completed check-ins', async () => {
  await mount(
    { ...emptyLog(today, 'old'), energy: 7, mood: 2 },
    { ...emptyLog(yesterday, 'old'), energy: 4, mood: 6 },
  );
  expect(screen.getByText(
    `${t('rhythm.compare.energy.higher')} ${t('rhythm.compare.mood.lower')}`,
  )).toBeTruthy();
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});

it('restores the stored rating after a failed immediate write', async () => {
  jest.mocked(lifestyleRepo.upsert).mockRejectedValueOnce(new Error('write failed'));
  await mount({ ...emptyLog(today, 'old'), energy: 5 });
  await fireEvent(screen.getByRole('adjustable', { name: 'Energy' }), 'accessibilityAction', {
    nativeEvent: { actionName: 'increment' },
  });
  expect(await screen.findByText(t('common.errorBody'))).toBeTruthy();
  expect(screen.getByText('5/10')).toBeTruthy();
  expect(screen.getByRole('adjustable', { name: 'Energy' }).props.accessibilityState.disabled).toBe(false);
});
