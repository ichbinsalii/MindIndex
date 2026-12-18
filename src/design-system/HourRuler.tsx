import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { useReducedMotion } from 'react-native-reanimated';

import { formatNumber, t } from '@/i18n';

import { FocusPressable } from './primitives/Focus';
import { Text } from './primitives/Text';
import { useTheme } from './themes/ThemeProvider';
import { radius, space } from './tokens';

export interface HourRulerProps {
  label: string;
  /** Minutes, or null when not recorded. */
  value: number | null;
  /** End of the strip: the largest value that can be chosen now. */
  max: number;
  /** Smallest value that can be chosen now; the strip springs back to it. Defaults to 0. */
  min?: number;
  step: number;
  /** Where the strip rests while the field is empty. Resting there records nothing. */
  rest: number;
  format: (minutes: number) => string;
  onChange: (minutes: number) => void;
  disabled?: boolean;
}

const baseHeight = 64;
/** Scroll pauses this long before the value under the marker is taken. */
const SETTLE_MS = 140;

/** Pixels per grid step: half hours get more room than quarter hours. */
export function rulerStepWidth(step: number) {
  return step >= 30 ? 28 : 18;
}

/** The grid index under the centre marker for a scroll offset. */
export function rulerIndexAt(offset: number, step: number, max: number) {
  const index = Math.round(offset / rulerStepWidth(step));
  return Math.max(0, Math.min(Math.round(max / step), index));
}

type ArrowEvent = { key: string; preventDefault: () => void };

/**
 * A strip of hour numerals that slides under a fixed petrol marker.
 * Values snap to the grid; an empty field shows the strip at `rest` without recording it.
 * Tapping a numeral or a point between them picks that step.
 */
export function HourRuler({ label, value, max, min = 0, step, rest, format, onChange, disabled = false }: HourRulerProps) {
  const { color } = useTheme();
  const reduced = useReducedMotion();
  const { fontScale } = useWindowDimensions();
  const scroller = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const stepPx = rulerStepWidth(step);
  const count = Math.round(max / step) + 1;
  const perHour = Math.max(1, Math.round(60 / step));
  // Larger text needs a taller strip so numerals never run into the marker.
  const height = Math.round(baseHeight + Math.max(0, fontScale - 1) * 28);
  const minIndex = Math.min(count - 1, Math.max(0, Math.ceil(min / step - 1e-9)));
  const allowed = (index: number) => Math.max(minIndex, Math.min(count - 1, index));
  const snapped = (minutes: number) => Math.max(0, Math.min(count - 1, Math.round(minutes / step)));
  // Stored values outside today's limits keep their text; the strip rests at the nearest limit.
  const inRange = value !== null && value >= min && value <= max;
  const shown = allowed(snapped(value ?? rest));

  // Timers read the latest props, never the ones from the render that started them.
  const latest = useRef({ value, disabled, onChange, minIndex });
  useLayoutEffect(() => {
    latest.current = { value, disabled, onChange, minIndex };
  });
  // A programmatic scroll lands on `expected`; reaching it must not record a value.
  const expected = useRef<number | null>(shown);
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; index: number } | null>(null);
  const dragging = useRef(false);
  // Where the strip is now, in steps and pixels, as the last scroll event reported it.
  const lastIndex = useRef<number | null>(null);
  const lastOffset = useRef<number | null>(null);

  const cancelPending = () => {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
  };

  const scrollTo = (index: number, animated: boolean) => {
    expected.current = index;
    scroller.current?.scrollTo({ x: index * stepPx, y: 0, animated: animated && !reduced });
  };

  const commit = (landed: number) => {
    pending.current = null;
    const programmatic = expected.current === landed;
    const index = allowed(landed);
    expected.current = null;
    // Web ignores snapToInterval, so settle exactly on the step when the strip stopped between two.
    if (index !== landed || (lastOffset.current !== null && Math.abs(lastOffset.current - index * stepPx) > 0.5)) {
      scrollTo(index, true);
    }
    const now = latest.current;
    if (programmatic || now.disabled) return;
    const minutes = index * step;
    if (minutes !== now.value) now.onChange(minutes);
  };

  const schedule = (index: number) => {
    cancelPending();
    pending.current = { index, timer: setTimeout(() => commit(index), SETTLE_MS) };
  };

  // Follow outside changes (clear, restore, another device) once the strip has a size.
  // Any unfinished slide is dropped, so it cannot bring back a value that was just cleared.
  useEffect(() => {
    if (width === 0) return;
    if (pending.current && pending.current.index * step === value) return;
    cancelPending();
    scrollTo(shown, false);
    // scrollTo and cancelPending only touch refs; re-run when the value or size changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, shown, width]);

  // Closing the field mid-slide keeps what was under the marker instead of losing it.
  useEffect(() => () => {
    const left = pending.current?.index ?? (dragging.current ? lastIndex.current : null);
    cancelPending();
    if (left === null) return;
    const now = latest.current;
    if (expected.current === left || now.disabled) return;
    const kept = Math.max(now.minIndex, left) * step;
    if (kept !== now.value) now.onChange(kept);
    // Unmount only; step is fixed for a mounted field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = event.nativeEvent.contentOffset.x;
    const index = rulerIndexAt(offset, step, max);
    lastOffset.current = offset;
    lastIndex.current = index;
    // While the finger is down nothing is taken; the value settles after it lifts.
    if (!dragging.current) schedule(index);
  };

  // From an empty field the first step records the resting value itself.
  const adjust = (direction: -1 | 1) => {
    if (disabled) return;
    const index = value === null ? shown : allowed(snapped(value) + direction);
    onChange(index * step);
  };

  const pick = (tapped: number) => {
    if (disabled) return;
    const index = allowed(tapped);
    cancelPending();
    scrollTo(index, true);
    onChange(index * step);
  };

  const webProps: object = Platform.OS === 'web'
    ? {
        tabIndex: disabled ? -1 : 0,
        onKeyDown: (event: ArrowEvent) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
            event.preventDefault();
            adjust(1);
          } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
            event.preventDefault();
            adjust(-1);
          }
        },
      }
    : {};

  const displayText = value === null ? t('common.notRecorded') : format(value);
  const side = Math.max(0, width / 2 - stepPx / 2);

  return (
    <View
      {...webProps}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityHint={t('lifestyle.rulerHint')}
      accessibilityState={{ disabled }}
      accessibilityValue={{ min, max, ...(inRange ? { now: value } : {}), text: displayText }}
      accessibilityActions={disabled ? [] : [{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'increment') adjust(1);
        if (nativeEvent.actionName === 'decrement') adjust(-1);
      }}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={{
        height,
        borderRadius: radius.lg,
        backgroundColor: disabled ? color.disabledBg : color.surfaceAlt,
        overflow: 'hidden',
      }}
    >
      {width > 0 ? (
        <ScrollView
          ref={scroller}
          horizontal
          scrollEnabled={!disabled}
          showsHorizontalScrollIndicator={false}
          snapToInterval={stepPx}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={onScroll}
          // A drag is the person's own choice, even when it ends where the strip started.
          onScrollBeginDrag={() => {
            dragging.current = true;
            expected.current = null;
            cancelPending();
          }}
          onScrollEndDrag={(event) => {
            dragging.current = false;
            lastOffset.current = event.nativeEvent.contentOffset.x;
            schedule(rulerIndexAt(event.nativeEvent.contentOffset.x, step, max));
          }}
          contentOffset={{ x: shown * stepPx, y: 0 }}
          contentContainerStyle={{ paddingHorizontal: side }}
          testID={`hour-ruler-${label}`}
        >
          {Array.from({ length: count }, (_, index) => {
            const hour = index % perHour === 0;
            const current = inRange && index === snapped(value);
            const below = index < minIndex;
            return (
              // Every step is a full-height tap target; numerals mark the hours.
              <FocusPressable
                key={index}
                accessible={false}
                importantForAccessibility="no"
                disabled={disabled}
                onPress={() => pick(index)}
                style={{ width: stepPx, height, alignItems: 'center', paddingTop: space.sm }}
              >
                {hour ? (
                  <Text
                    numberOfLines={1}
                    variant={current ? 'metric' : 'body'}
                    tone={current ? 'primary' : below || disabled ? 'disabled' : 'tertiary'}
                    align="center"
                    style={{ width: 44, fontVariant: ['tabular-nums'] }}
                  >
                    {formatNumber(index / perHour)}
                  </Text>
                ) : (
                  <View
                    style={{
                      marginTop: (space.xs + 2) * fontScale,
                      width: 4,
                      height: 4,
                      borderRadius: radius.pill,
                      backgroundColor: disabled ? color.disabledOutline : color.controlDot,
                    }}
                  />
                )}
              </FocusPressable>
            );
          })}
        </ScrollView>
      ) : null}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: space.sm,
          left: width / 2 - 2,
          width: 4,
          height: 14,
          borderRadius: radius.pill,
          backgroundColor: disabled ? color.disabledOutline : color.controlFill,
        }}
      />
    </View>
  );
}
