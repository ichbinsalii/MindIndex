import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import {
  Scrubber,
  adjustScrubberValue,
  scrubberValueAt,
  snapScrubberValue,
} from '@/design-system/Scrubber';
import { ThemeProvider } from '@/design-system/themes/ThemeProvider';
import { setLanguage, t } from '@/i18n';

jest.mock('react-native-gesture-handler');
jest.mock('@/stores/preferences', () => ({
  usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: false }),
}));
jest.mock('react-native-reanimated', () => jest.requireActual('../helpers/scrubberReanimated'));

beforeEach(() => {
  setLanguage('en');
});

async function mount(initial: number | null = null) {
  const changed = jest.fn();

  function Example() {
    const [value, setValue] = useState(initial);
    return (
      <Scrubber
        label="Sleep"
        value={value}
        min={0}
        max={600}
        step={30}
        startLabel="0 h"
        endLabel="10 h"
        format={(v) => `${v} min`}
        onChange={(next) => {
          changed(next);
          setValue(next);
        }}
      />
    );
  }

  await render(
    <ThemeProvider>
      <Example />
    </ThemeProvider>,
  );

  const control = () => screen.getByRole('adjustable', { name: 'Sleep' });
  await fireEvent(control(), 'layout', {
    nativeEvent: { layout: { width: 216, height: 44, x: 0, y: 0 } },
  });
  return { changed, control };
}

describe('scrubber input arithmetic', () => {
  it('snaps and clamps both ends, including half-hour and quarter-hour grids', () => {
    expect(snapScrubberValue(-100, 0, 840, 30)).toBe(0);
    expect(snapScrubberValue(44, 0, 840, 30)).toBe(30);
    expect(snapScrubberValue(45, 0, 840, 30)).toBe(60);
    expect(snapScrubberValue(53, 0, 720, 15)).toBe(60);
    expect(snapScrubberValue(9999, 0, 720, 15)).toBe(720);
    expect(snapScrubberValue(14, 5, 25, 5)).toBe(15);
  });

  it('maps the full horizontal target to the inclusive range', () => {
    expect(scrubberValueAt(-50, 216, 0, 10, 1)).toBe(0);
    expect(scrubberValueAt(8, 216, 0, 10, 1)).toBe(0);
    expect(scrubberValueAt(108, 216, 0, 10, 1)).toBe(5);
    expect(scrubberValueAt(208, 216, 0, 10, 1)).toBe(10);
    expect(scrubberValueAt(500, 216, 0, 10, 1)).toBe(10);
  });

  it('starts either adjustment at the minimum and moves off-grid values directionally', () => {
    expect(adjustScrubberValue(null, 1, 0, 10, 1)).toBe(0);
    expect(adjustScrubberValue(null, -1, 0, 10, 1)).toBe(0);
    expect(adjustScrubberValue(null, 1, 5, 25, 5)).toBe(5);
    expect(adjustScrubberValue(47, 1, 0, 600, 30)).toBe(60);
    expect(adjustScrubberValue(47, -1, 0, 600, 30)).toBe(30);
    expect(adjustScrubberValue(0, -1, 0, 600, 30)).toBe(0);
    expect(adjustScrubberValue(600, 1, 0, 600, 30)).toBe(600);
    expect(adjustScrubberValue(750, -1, 0, 600, 30)).toBe(600);
  });
});

it('does not imply a value or offer Clear when unset', async () => {
  const { changed, control } = await mount();
  expect(screen.getByText(t('common.notRecorded'))).toBeTruthy();
  expect(screen.queryByTestId('scrubber-thumb-Sleep')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Clear Sleep' })).toBeNull();
  expect(control().props.accessibilityValue).toEqual({
    min: 0,
    max: 600,
    text: 'Not recorded',
  });
  expect(changed).not.toHaveBeenCalled();
});

it('records a real zero by tapping the left edge, then clears it independently', async () => {
  const { changed, control } = await mount();
  await fireEvent(control(), 'scrubberTap', 0);
  expect(changed).toHaveBeenCalledWith(0);
  expect(screen.getByTestId('scrubber-thumb-Sleep')).toBeTruthy();
  expect(control().props.accessibilityValue).toEqual({
    min: 0,
    max: 600,
    now: 0,
    text: '0 min',
  });
  await fireEvent.press(screen.getByRole('button', { name: 'Clear Sleep' }));
  expect(changed.mock.calls).toEqual([[0], [null]]);
  expect(screen.getByText('Not recorded')).toBeTruthy();
  expect(screen.queryByTestId('scrubber-thumb-Sleep')).toBeNull();
});

it('previews during horizontal input and commits exactly once on release', async () => {
  const { changed, control } = await mount(30);
  await fireEvent(control(), 'scrubberStart', 108);
  expect(screen.getByText('300 min')).toBeTruthy();
  await fireEvent(control(), 'scrubberMove', 157);
  expect(screen.getByText('450 min')).toBeTruthy();
  expect(changed).not.toHaveBeenCalled();
  await fireEvent(control(), 'scrubberEnd', 500);
  expect(changed.mock.calls).toEqual([[600]]);
  expect(screen.getByText('600 min')).toBeTruthy();
});

it('cancellation restores the original off-grid value without a write', async () => {
  const { changed, control } = await mount(47);
  expect(screen.getByText('47 min')).toBeTruthy();
  expect(control().props.accessibilityValue.now).toBe(47);
  await fireEvent(control(), 'scrubberStart', 108);
  await fireEvent(control(), 'scrubberCancel', 108);
  expect(screen.getByText('47 min')).toBeTruthy();
  expect(changed).not.toHaveBeenCalled();
});

it('cancellation restores an unset control without inventing a zero', async () => {
  const { changed, control } = await mount();
  await fireEvent(control(), 'scrubberStart', 108);
  await fireEvent(control(), 'scrubberCancel', 108);
  expect(screen.getByText('Not recorded')).toBeTruthy();
  expect(screen.queryByTestId('scrubber-thumb-Sleep')).toBeNull();
  expect(changed).not.toHaveBeenCalled();
});

it('preserves above-range values until the field is deliberately edited', async () => {
  const { changed, control } = await mount(750);
  expect(screen.getByText('750 min')).toBeTruthy();
  expect(control().props.accessibilityValue.text).toBe('750 min');
  expect(changed).not.toHaveBeenCalled();
  await fireEvent(control(), 'scrubberTap', 108);
  expect(changed.mock.calls).toEqual([[300]]);
});

it('exposes increment and decrement, including a first decrement from null', async () => {
  const { changed, control } = await mount();
  const adjust = (actionName: string) =>
    fireEvent(control(), 'accessibilityAction', { nativeEvent: { actionName } });

  expect(control().props.accessibilityActions).toEqual([
    { name: 'increment' },
    { name: 'decrement' },
  ]);
  await adjust('decrement');
  await adjust('increment');
  await adjust('increment');
  await adjust('decrement');
  expect(changed.mock.calls).toEqual([[0], [30], [60], [30]]);
});
