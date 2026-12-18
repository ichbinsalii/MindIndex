import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import LifestyleScreen from '@/app/lifestyle';
import { ThemeProvider } from '@/design-system/themes/ThemeProvider';
import { setLanguage, t } from '@/i18n';
import { lifestyleRepo } from '@/services/database/repositories';
import { emptyLog } from '@/types/lifestyle';
import { todayLocal } from '@/utils/time';

let mockField: string | undefined;
jest.mock('expo-router', () => ({ usePreventRemove: () => jest.fn(), useLocalSearchParams: () => ({ field: mockField }), router: { back: jest.fn(), canGoBack: () => true, push: jest.fn() } }));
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
  mockField = undefined;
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

const LABELS = [
  'Sleep last night',
  'Sleep quality',
  'Energy',
  'Mood',
  'Stress',
  'Mental fatigue',
  'How well you could focus',
  'Total screen time',
  'Short-form video',
  'Study or work',
];

const field = (label: string) => screen.getByRole('adjustable', { name: label });
const rows = () => screen.getAllByRole('button').filter((b) => b.props.accessibilityState?.expanded !== undefined);
const row = (label: string) => {
  const match = rows().find((b) => String(b.props.accessibilityLabel).startsWith(`${label}. `));
  if (!match) throw new Error(`No row ${label}`);
  return match;
};

async function open(label: string) {
  if (!row(label).props.accessibilityState.expanded) await fireEvent.press(row(label));
}

async function tap(label: string, x: number) {
  await open(label);
  await fireEvent(field(label), 'layout', {
    nativeEvent: { layout: { width: 216, height: 44, x: 0, y: 0 } },
  });
  await fireEvent(field(label), 'scrubberTap', x);
}

/** Lays out the ruler, then drags it so `offset` pixels sit under the marker and lets it settle. */
async function slide(label: string, offset: number) {
  await open(label);
  await fireEvent(field(label), 'layout', {
    nativeEvent: { layout: { width: 320, height: 64, x: 0, y: 0 } },
  });
  const strip = screen.getByTestId(`hour-ruler-${label}`);
  const at = { nativeEvent: { contentOffset: { x: offset, y: 0 } } };
  await fireEvent(strip, 'scrollBeginDrag');
  await fireEvent.scroll(strip, at);
  await fireEvent(strip, 'scrollEndDrag', at);
  await settle();
}

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 200)));

it('shows ten fields in three groups with only the first empty field open', async () => {
  await mount();
  await screen.findByText('Sleep');
  expect(screen.getByText('How you feel')).toBeTruthy();
  expect(screen.getByText('During the day')).toBeTruthy();
  expect(rows().map((b) => b.props.accessibilityLabel)).toEqual(LABELS.map((l) => `${l}. Not recorded`));
  expect(rows().map((b) => b.props.accessibilityState.expanded)).toEqual([true, ...Array(9).fill(false)]);
  expect(screen.getAllByText('Add')).toHaveLength(10);
  expect(screen.getAllByRole('adjustable').map((c) => c.props.accessibilityLabel)).toEqual(['Sleep last night']);
  expect(field('Sleep last night').props.accessibilityValue).toMatchObject({ min: 0, max: 840, text: 'Not recorded' });
  expect(screen.queryByText('+')).toBeNull();
  expect(screen.queryByText(t('lifestyle.activity'))).toBeNull();
  expect(screen.queryByText(t('lifestyle.caffeine'))).toBeNull();
  expect(lifestyleRepo.get).toHaveBeenCalledTimes(1);
  expect(lifestyleRepo.get).toHaveBeenCalledWith(today);
  expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState.disabled).toBe(true);
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});

it('opens one field at a time and closes it again', async () => {
  await mount();
  await screen.findByText('Sleep');
  await open('Stress');
  expect(screen.getAllByRole('adjustable').map((c) => c.props.accessibilityLabel)).toEqual(['Stress']);
  expect(screen.getByText('None', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText('Very high', { includeHiddenElements: true })).toBeTruthy();
  await fireEvent.press(row('Stress'));
  expect(screen.queryAllByRole('adjustable')).toHaveLength(0);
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
  expect(await screen.findByText('7 h 15 min')).toBeTruthy();
  expect(screen.getByText('47 min')).toBeTruthy();
  await tap('How well you could focus', 0);
  expect(screen.getByText('0/10')).toBeTruthy();
  await open('Stress');
  await fireEvent.press(screen.getByRole('button', { name: 'Clear Stress' }));
  expect(row('Stress').props.accessibilityLabel).toBe('Stress. Not recorded');
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledTimes(1));
  expect(lifestyleRepo.upsert).toHaveBeenCalledWith({ ...metadata, focus: 0, stress: null });
  await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
});

it('records energy and mood from the log', async () => {
  await mount();
  await screen.findByText('Sleep');
  await tap('Energy', 148);
  await tap('Mood', 0);
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledWith({ ...metadata, energy: 7, mood: 0 }));
});

it('converts slid and tapped durations to the correct storage units only on Save', async () => {
  await mount();
  await screen.findByText('Sleep');
  await slide('Sleep last night', 15 * 28);
  await slide('Total screen time', 9 * 28);
  await slide('Short-form video', 3 * 18);
  await open('Study or work');
  await fireEvent(field('Study or work'), 'layout', {
    nativeEvent: { layout: { width: 320, height: 64, x: 0, y: 0 } },
  });
  await fireEvent.press(within(screen.getByTestId('hour-ruler-Study or work')).getByText('6'));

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

it('records nothing while an empty ruler rests, and starts from the rest on an accessibility step', async () => {
  await mount();
  await screen.findByText('Sleep');
  await fireEvent(field('Sleep last night'), 'layout', {
    nativeEvent: { layout: { width: 320, height: 64, x: 0, y: 0 } },
  });
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
  expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState.disabled).toBe(true);
  await fireEvent(field('Sleep last night'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  expect(screen.getByText('7 h')).toBeTruthy();
  await fireEvent(field('Sleep last night'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  expect(screen.getByText('7 h 30 min')).toBeTruthy();
  await fireEvent(field('Sleep last night'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  expect(screen.getByText('7 h')).toBeTruthy();
});

it('keeps a slide that is still settling when another field opens', async () => {
  await mount();
  await screen.findByText('Sleep');
  await fireEvent(field('Sleep last night'), 'layout', {
    nativeEvent: { layout: { width: 320, height: 64, x: 0, y: 0 } },
  });
  const strip = screen.getByTestId('hour-ruler-Sleep last night');
  await fireEvent(strip, 'scrollBeginDrag');
  await fireEvent.scroll(strip, { nativeEvent: { contentOffset: { x: 16 * 28, y: 0 } } });
  await open('Stress');
  await settle();
  expect(row('Sleep last night').props.accessibilityLabel).toBe('Sleep last night. 8 h');
});

it('does not bring back a cleared value from a slide that was still settling', async () => {
  jest.mocked(lifestyleRepo.get).mockResolvedValue({ ...emptyLog(today, 'old'), sleepHours: 7 });
  await mount();
  await screen.findByText('7 h');
  await open('Sleep last night');
  await fireEvent(field('Sleep last night'), 'layout', {
    nativeEvent: { layout: { width: 320, height: 64, x: 0, y: 0 } },
  });
  // Momentum after a flick: scroll events without a finger down.
  await fireEvent.scroll(screen.getByTestId('hour-ruler-Sleep last night'), {
    nativeEvent: { contentOffset: { x: 18 * 28, y: 0 } },
  });
  await fireEvent.press(screen.getByRole('button', { name: 'Clear Sleep last night' }));
  await settle();
  expect(row('Sleep last night').props.accessibilityLabel).toBe('Sleep last night. Not recorded');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledWith({ ...metadata, sleepHours: null }));
});

it('stops waking-hour durations at 24 hours minus sleep and says why', async () => {
  jest.mocked(lifestyleRepo.get).mockResolvedValue({ ...emptyLog(today, 'old'), sleepHours: 10 });
  await mount();
  await screen.findByText('10 h');
  await open('Total screen time');
  expect(field('Total screen time').props.accessibilityValue).toMatchObject({ min: 0, max: 14 * 60 });
  expect(screen.getByText('Up to 14 h: with last night’s sleep the day has 24 hours.')).toBeTruthy();
  await slide('Total screen time', 40 * 28);
  expect(row('Total screen time').props.accessibilityLabel).toBe('Total screen time. 14 h');
});

it('keeps short-form video within screen time in both directions', async () => {
  jest.mocked(lifestyleRepo.get).mockResolvedValue({ ...emptyLog(today, 'old'), screenTimeMin: 90, shortVideoMin: 60 });
  await mount();
  await screen.findByText('1 h 30 min');
  await open('Short-form video');
  expect(field('Short-form video').props.accessibilityValue.max).toBe(90);
  expect(screen.getByText('Up to 1 h 30 min: short-form video is part of your screen time.')).toBeTruthy();
  await open('Total screen time');
  expect(screen.getByText('At least 1 h: your short-form video is part of it.')).toBeTruthy();
  // Sliding below the short-form video springs back to it.
  await slide('Total screen time', 0);
  expect(row('Total screen time').props.accessibilityLabel).toBe('Total screen time. 1 h');
  await fireEvent(field('Total screen time'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  expect(row('Total screen time').props.accessibilityLabel).toBe('Total screen time. 1 h');
});

it('keeps a stored duration outside today’s limits as it is', async () => {
  jest.mocked(lifestyleRepo.get).mockResolvedValue({ ...emptyLog(today, 'old'), screenTimeMin: 30, shortVideoMin: 60 });
  await mount();
  await screen.findByText('30 min');
  await open('Total screen time');
  const value = field('Total screen time').props.accessibilityValue;
  expect(value).toMatchObject({ min: 60, text: '30 min' });
  expect(value.now).toBeUndefined();
  expect(row('Total screen time').props.accessibilityLabel).toBe('Total screen time. 30 min');
  expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState.disabled).toBe(true);
});

it('limits sleep by the longest waking-hour duration', async () => {
  jest.mocked(lifestyleRepo.get).mockResolvedValue({ ...emptyLog(today, 'old'), screenTimeMin: 13 * 60 });
  await mount();
  await screen.findByText('13 h');
  expect(field('Sleep last night').props.accessibilityValue.max).toBe(11 * 60);
  expect(screen.getByText('Up to 11 h: with the times you logged for the day, it has 24 hours.')).toBeTruthy();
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
  await waitFor(() => expect(lifestyleRepo.upsert).toHaveBeenCalledWith({ ...metadata, sleepQuality: 7 }));
});

it('removes reverted edits and keeps a new zero distinct from an empty field', async () => {
  await mount();
  await screen.findByText('Sleep');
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
  await screen.findByText('Sleep');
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
  expect(await screen.findByRole('adjustable', { name: 'Sleep last night' })).toBeTruthy();
  expect(lifestyleRepo.get).toHaveBeenCalledTimes(2);
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});

it('localizes Turkish groups, duration text and field-specific clear labels', async () => {
  setLanguage('tr');
  jest.mocked(lifestyleRepo.get).mockResolvedValue({
    ...emptyLog(today, 'old'),
    sleepHours: 7.5,
  });
  await mount();
  expect(await screen.findByText('7 sa 30 dk')).toBeTruthy();
  expect(screen.getByText('Uyku')).toBeTruthy();
  expect(screen.getByText('Nasıl hissediyorsun')).toBeTruthy();
  expect(screen.getByText('Gün içinde')).toBeTruthy();
  expect(screen.getAllByText('Ekle')).toHaveLength(9);
  // The first empty field, sleep quality, opens with its endpoints.
  expect(screen.getByText('Çok kötü', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText('Mükemmel', { includeHiddenElements: true })).toBeTruthy();
  await open('Dün geceki uyku');
  expect(screen.getByRole('button', { name: 'Dün geceki uyku değerini temizle' })).toBeTruthy();
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});

it('opens only the requested question field without pre-filling it', async () => {
  mockField = 'shortVideoMin';
  await mount();
  await screen.findByText('Sleep');
  expect(field('Short-form video')).toBeTruthy();
  expect(screen.getAllByRole('adjustable')).toHaveLength(1);
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});

it('keeps edits until discard is explicitly chosen', async () => {
  await mount();
  await screen.findByText('Sleep');
  await tap('Stress', 108);
  await fireEvent.press(screen.getByRole('button', { name: t('common.close') }));
  expect(router.back).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(t('lifestyle.keepEditing')));
  expect(field('Stress').props.accessibilityValue.now).toBe(5);
  await fireEvent.press(screen.getByRole('button', { name: t('common.close') }));
  await fireEvent.press(screen.getByText(t('lifestyle.discard')));
  expect(router.back).toHaveBeenCalledTimes(1);
  expect(lifestyleRepo.upsert).not.toHaveBeenCalled();
});
