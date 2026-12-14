import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import { Animated, Text } from 'react-native';

import { LaunchReveal } from '@/components/LaunchReveal';
import { CalibrationTally } from '@/features/dashboard/IndexScale';
import { StorageGate } from '@/features/data/StorageGate';
import { setLanguage, t, tPlural } from '@/i18n';
import { getDb } from '@/services/database/db';

let mockReduced = false;
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => mockReduced }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-splash-screen', () => ({ hide: jest.fn() }));
jest.mock('@/services/database/db', () => ({ getDb: jest.fn() }));
jest.mock('@/stores/preferences', () => ({ usePreferences: () => 'dark' }));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockReduced = false;
  setLanguage('tr');
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function ready() {
  await fireEvent(screen.getByTestId('launch-reveal', { includeHiddenElements: true }), 'layout', { nativeEvent: { layout: { width: 390, height: 844 } } });
  expect(SplashScreen.hide).not.toHaveBeenCalled();
  await fireEvent(screen.getByTestId('brand-monogram', { includeHiddenElements: true }), 'loadEnd');
}

it('hands off once after the mark and layout are ready and does not replay on rerender', async () => {
  const app = await render(<LaunchReveal />);
  await ready();
  expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
  await act(async () => { jest.advanceTimersByTime(1200); });
  expect(screen.queryByTestId('launch-reveal', { includeHiddenElements: true })).toBeNull();
  await app.rerender(<LaunchReveal />);
  expect(screen.queryByTestId('launch-reveal', { includeHiddenElements: true })).toBeNull();
  expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
});

it('skips all animated frames for reduced motion and storage failure', async () => {
  const timing = jest.spyOn(Animated, 'timing');
  mockReduced = true;
  const root = await render(<LaunchReveal />);
  expect(screen.queryByTestId('launch-reveal', { includeHiddenElements: true })).toBeNull();
  expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
  await root.unmount();
  mockReduced = false;
  await render(<LaunchReveal skip />);
  expect(screen.queryByTestId('launch-reveal', { includeHiddenElements: true })).toBeNull();
  expect(timing).not.toHaveBeenCalled();
  expect(SplashScreen.hide).toHaveBeenCalledTimes(2);
});

it('releases the splash when the image event is missing', async () => {
  await render(<LaunchReveal />);
  await act(async () => { jest.advanceTimersByTime(501); });
  expect(screen.queryByTestId('launch-reveal', { includeHiddenElements: true })).toBeNull();
  expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
});

it('never opens the personal screen on launch timeout or a failed storage check', async () => {
  let fail!: () => void;
  const onFailure = jest.fn();
  jest.mocked(getDb).mockReturnValueOnce(new Promise((_, reject) => { fail = () => reject(new Error('fixture')); }));
  await render(<><StorageGate onFailure={onFailure}><Text>protected</Text></StorageGate><LaunchReveal /></>);
  await act(async () => { jest.advanceTimersByTime(1600); });
  expect(screen.queryByText('protected')).toBeNull();
  await act(async () => fail());
  expect(onFailure).toHaveBeenCalledTimes(1);
  expect(screen.getByText(t('common.retry'))).toBeTruthy();
  expect(screen.queryByText('protected')).toBeNull();
});

it.each([0, 1, 7])('preserves the spoken calibration count for %i completed days', async (done) => {
  await render(<CalibrationTally done={done} required={8} />);
  expect(screen.getByLabelText(tPlural('spoken.calibrationTally', done, { b: 8 }))).toBeTruthy();
});
