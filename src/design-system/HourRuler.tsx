import { useEffect, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { formatNumber, t } from '@/i18n';

import { FocusPressable } from './primitives/Focus';
import { Text } from './primitives/Text';
import { useTheme } from './themes/ThemeProvider';
import { radius, space } from './tokens';

export interface HourRulerProps {
  label: string;
  /** Minutes, or null when not recorded. */
  value: number | null;
  max: number;
  step: number;
  /** Where the strip rests while the field is empty. Resting there records nothing. */
  rest: number;
  format: (minutes: number) => string;
  onChange: (minutes: number) => void;
  disabled?: boolean;
}

const height = 64;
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
 */
export function HourRuler({ label, value, max, step, rest, format, onChange, disabled = false }: HourRulerProps) {
  const { color } = useTheme();
  const scroller = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const stepPx = rulerStepWidth(step);
  const count = Math.round(max / step) + 1;
  const perHour = Math.max(1, Math.round(60 / step));
  const snapped = (minutes: number) => Math.max(0, Math.min(count - 1, Math.round(minutes / step)));
  const shown = snapped(value ?? rest);
  // A programmatic scroll lands on `expected`; reaching it must not record a value.
  const expected = useRef<number | null>(shown);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollTo = (index: number, animated: boolean) => {
    expected.current = index;
    scroller.current?.scrollTo({ x: index * stepPx, y: 0, animated });
  };

  // Follow outside changes (clear, restore) once the strip has a size.
  useEffect(() => {
    if (width > 0) scrollTo(shown, false);
    // scrollTo is stable for a given step; re-run only when the target or size changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, width]);

  useEffect(() => () => {
    if (settle.current) clearTimeout(settle.current);
  }, []);

  const commit = (index: number) => {
    if (expected.current === index) {
      expected.current = null;
      return;
    }
    expected.current = null;
    if (disabled) return;
    const minutes = index * step;
    if (minutes !== value) onChange(minutes);
  };

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = rulerIndexAt(event.nativeEvent.contentOffset.x, step, max);
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => commit(index), SETTLE_MS);
  };

  // From an empty field the first step records the resting value itself.
  const adjust = (direction: -1 | 1) => {
    if (disabled) return;
    const index = value === null ? shown : Math.max(0, Math.min(count - 1, snapped(value) + direction));
    onChange(index * step);
  };

  const pick = (index: number) => {
    if (disabled) return;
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
      accessibilityValue={{ min: 0, max, ...(value === null ? {} : { now: value }), text: displayText }}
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
          onScrollBeginDrag={() => { expected.current = null; }}
          contentOffset={{ x: shown * stepPx, y: 0 }}
          contentContainerStyle={{ paddingHorizontal: side, alignItems: 'flex-start' }}
          testID={`hour-ruler-${label}`}
        >
          {Array.from({ length: count }, (_, index) => {
            const hour = index % perHour === 0;
            const current = value !== null && index === snapped(value);
            return (
              <View key={index} style={{ width: stepPx, height, alignItems: 'center', paddingTop: space.sm }}>
                {hour ? (
                  <FocusPressable
                    accessible={false}
                    importantForAccessibility="no"
                    disabled={disabled}
                    onPress={() => pick(index)}
                    hitSlop={{ top: 8, bottom: 16, left: 8, right: 8 }}
                    style={{ width: 40, alignItems: 'center' }}
                  >
                    <Text
                      variant={current ? 'metric' : 'body'}
                      tone={current ? 'primary' : 'tertiary'}
                      align="center"
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      {formatNumber(index / perHour)}
                    </Text>
                  </FocusPressable>
                ) : (
                  <View
                    style={{
                      marginTop: space.xs + 2,
                      width: 4,
                      height: 4,
                      borderRadius: radius.pill,
                      backgroundColor: disabled ? color.disabledOutline : color.controlDot,
                    }}
                  />
                )}
              </View>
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
