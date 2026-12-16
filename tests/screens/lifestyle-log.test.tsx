import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import LifestyleScreen from '@/app/lifestyle';
import { ThemeProvider } from '@/design-system/themes/ThemeProvider';
import { setLanguage, t } from '@/i18n';
import { lifestyleRepo } from '@/services/database/repositories';
import { emptyLog } from '@/types/lifestyle';
import { todayLocal } from '@/utils/time';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('react-native-gesture-handler');
jest.mock('react-native-reanimated', () => jest.requireActual('../helpers/scrubberReanimated'));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: false }),
}));
jest.mock('@/services/database/repositories', () => ({
  lifestyleRepo: { get: jest.fn(), upsert: jest.fn() },
}));
jest.mock('@/services/notifications/reviewActivity', () => ({
  reviewActivityChanged: jest.fn(),
}));

const today = todayLocal();
const metadata = { localDate: today, updatedAtUtc: expect.any(String), isDemo: false };

beforeEach(() => {
  setLanguage('en');
  jest.clearAllMocks();
  jest.mocked(lifestyleRepo.get).mockResolvedValue(null);
  jest.mocked(lifestyleRepo.upsert).mockResolvedValue(undefined);
});

async function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <LifestyleScreen />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

const field = (label: string) => screen.getByRole('adjustable', { name: label });

async function tap(label: string, x: number) {
  await fireEvent(field(label), 'layout', {
    nativeEvent: { layout: { width: 216, height: 44, x: 0, y: 0 } },
  });
  await fireEvent(field(label), 'scrubberTap', x);
}

it('shows exactly the eight ordered fields, one date query and no steppers or disclosures', async () => {
  await mount();
  await screen.findByRole('adjustable', { name: 'Sleep quality' });
  const controls = screen.getAllByRole('adjustable');
  expect(controls.map((control) => control.props.accessibilityLabel)).toEqual([
    'Sleep quality',
    'Stress',
    'Mental fatigue',
    'How well you could focus',
    'Sleep last night',
    'Total screen time',
    'Short-form video',
    'Study or work',
  ]);
  expect(controls.map((control) => control.props.accessibilityValue.max)).toEqual([
    10, 10, 10, 10, 840, 1200, 720, 960,
  ]);
  expect(screen.getAllByText('Not recorded')).toHaveLength(8);
  expect(screen.queryAllByRole('radio')).toHaveLength(0);
  expect(screen.queryByText('+')).toBeNull();
  expect(screen.queryByText('−')).toBeNull();
  expect(screen.queryByText(/More details/)).toBeNull();
  expect(screen.queryByText(/yesterday/i)).toBeNull();
  expect(screen.queryByText(t('lifestyle.energy'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.mood'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.activity'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.caffeine'))).toBeNull();
  expect(screen.getByText('Very poor', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText('Excellent', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText('Not at all', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText('Very well', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getAllByText('None', { includeHiddenElements: true })).toHaveLength(2);
  expect(screen.getAllByText('Very high', { includeHiddenElements: true })).toHaveLength(2);
  expect(lifestyleRepo.get).toHaveBeenCalledTimes(1);
  expect(lifestyleRepo.get).toHaveBeenCalledWith(today);
  expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState.disabled).toBe(true);
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});

it('saves a real zero and an explicit clear without copying untouched fields', async () => {
  jest.mocked(lifestyleRepo.get).mockResolvedValue({
    ...emptyLog(today, 'old'),
    stress: 7,
    energy: 8,
    mood: 3,
    sleepHours: 7.25,
    shortVideoMin: 47,
    activityMin: 45,
    legacyRatings: { ...emptyLog(today, 'old').legacyRatings, focus: 4 },
  });
  await mount();
  await screen.findByRole('adjustable', { name: 'Stress' });
  expect(screen.getByText('7 h 15 min')).toBeTruthy();
  expect(screen.getByText('47 min')).toBeTruthy();
  await tap('How well you could focus', 0);
  expect(screen.getByText('0/10')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Clear Stress' }));
  expect(field('Stress').props.accessibilityValue.now).toBeUndefined();
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledTimes(1));
  expect(lifestyleRepo.upsert).toHaveBeenCalledWith({
    ...metadata,
    focus: 0,
    stress: null,
  });
  await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
});

it('converts duration grids to the correct storage units only on Save', async () => {
  await mount();
  await screen.findByRole('adjustable', { name: 'Sleep last night' });
  await tap('Sleep last night', 115);
  await tap('Total screen time', 53);
  await tap('Short-form video', 20.5);
  await tap('Study or work', 83);

  expect(screen.getByText('7 h 30 min')).toBeTruthy();
  expect(screen.getByText('4 h 30 min')).toBeTruthy();
  expect(screen.getByText('45 min')).toBeTruthy();
  expect(screen.getByText('6 h')).toBeTruthy();
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledWith({
    ...metadata,
    sleepHours: 7.5,
    screenTimeMin: 270,
    shortVideoMin: 45,
    workHours: 6,
  }));
});

it('preserves an above-range restored duration when editing a different field', async () => {
  jest.mocked(lifestyleRepo.get).mockResolvedValue({
    ...emptyLog(today, 'old'),
    screenTimeMin: 1265,
  });
  await mount();
  expect(await screen.findByText('21 h 5 min')).toBeTruthy();
  await tap('Sleep quality', 148);
  expect(screen.getByText('7/10')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledWith({
    ...metadata,
    sleepQuality: 7,
  }));
});

it('removes reverted edits and keeps a new zero distinct from an empty field', async () => {
  await mount();
  await screen.findByRole('adjustable', { name: 'Stress' });
  await tap('Stress', 0);
  expect(field('Stress').props.accessibilityValue.now).toBe(0);
  await fireEvent.press(screen.getByRole('button', { name: 'Clear Stress' }));
  expect(field('Stress').props.accessibilityValue.now).toBeUndefined();
  expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState.disabled).toBe(true);
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});

it('retains the draft after a failed save and retries the same fields', async () => {
  jest.mocked(lifestyleRepo.upsert).mockRejectedValueOnce(new Error('write failed'));
  await mount();
  await screen.findByRole('adjustable', { name: 'Stress' });
  await tap('Stress', 68);
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText(t('common.errorBody'))).toBeTruthy();
  expect(screen.getByText('3/10')).toBeTruthy();
  expect(router.back).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: t('common.retry') }));
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledTimes(2));
  expect(lifestyleRepo.upsert).toHaveBeenNthCalledWith(1, { ...metadata, stress: 3 });
  expect(lifestyleRepo.upsert).toHaveBeenNthCalledWith(2, { ...metadata, stress: 3 });
  await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
});

it('retries a failed load before allowing edits', async () => {
  jest.mocked(lifestyleRepo.get).mockRejectedValueOnce(new Error('read failed'));
  await mount();
  expect(await screen.findByText(t('common.errorBody'))).toBeTruthy();
  expect(screen.queryAllByRole('adjustable')).toHaveLength(0);
  await fireEvent.press(screen.getByRole('button', { name: t('common.retry') }));
  expect(await screen.findByRole('adjustable', { name: 'Sleep quality' })).toBeTruthy();
  expect(lifestyleRepo.get).toHaveBeenCalledTimes(2);
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});

it('localizes Turkish endpoints, duration text and field-specific clear labels', async () => {
  setLanguage('tr');
  jest.mocked(lifestyleRepo.get).mockResolvedValue({
    ...emptyLog(today, 'old'),
    sleepHours: 7.5,
  });
  await mount();
  expect(await screen.findByText('7 sa 30 dk')).toBeTruthy();
  expect(screen.getByText('Çok kötü', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText('Mükemmel', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Dün geceki uyku değerini temizle' })).toBeTruthy();
  expect(screen.getAllByText('Kaydedilmedi')).toHaveLength(7);
  expect(screen.getAllByRole('adjustable')).toHaveLength(8);
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});

it('closes without writing a draft', async () => {
  await mount();
  await screen.findByRole('adjustable', { name: 'Stress' });
  await tap('Stress', 108);
  await fireEvent.press(screen.getByRole('button', { name: t('common.close') }));
  expect(router.back).toHaveBeenCalledTimes(1);
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});
