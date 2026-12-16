import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  Easing,
  withTiming,
} from 'react-native-reanimated';

import { t } from '@/i18n';

import { FocusPressable, useFocusRing } from './primitives/Focus';
import { Text } from './primitives/Text';
import { useTheme } from './themes/ThemeProvider';
import { minTarget, radius, space } from './tokens';

export interface ScrubberProps {
  label: string;
  value: number | null;
  min: number;
  max: number;
  step: number;
  startLabel: string;
  endLabel: string;
  format: (value: number) => string;
  onChange: (value: number | null) => void;
  disabled?: boolean;
  /** False inside a list row that already shows the label, value and clear action. */
  showHeader?: boolean;
}

/** A soft capsule with a white thumb: a solid control rather than a thin ruled line. */
const thumbSize = 24;
const trackHeight = 10;
const dotSize = 4;
const clearSize = 32;
const clearSlop = (minTarget - clearSize) / 2;
/** More grid points than this would crowd the track: mark whole hours (60 units) instead. */
const maxDots = 25;
/** Hour marks on long duration ranges are thinned to at most this many. */
const maxHourDots = 12;
/** Settle glide after a tap or release. Built lazily so module load never touches Easing. */
const SETTLE_MS = 180;
const inset = thumbSize / 2;
const intent = space.xs;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

/** Snap only deliberate input. Stored values never pass through this function on load. */
export function snapScrubberValue(value: number, min: number, max: number, step: number) {
  return clamp(min + Math.round((value - min) / step) * step, min, max);
}

export function scrubberValueAt(
  x: number,
  width: number,
  min: number,
  max: number,
  step: number,
) {
  const fraction = clamp((x - inset) / Math.max(1, width - 2 * inset), 0, 1);
  return snapScrubberValue(min + fraction * (max - min), min, max, step);
}

/** An off-grid adjustment moves to the next grid point in the requested direction. */
export function adjustScrubberValue(
  value: number | null,
  direction: -1 | 1,
  min: number,
  max: number,
  step: number,
) {
  if (value === null) return min;
  const position = (value - min) / step;
  const next = direction === 1 ? Math.floor(position) + 1 : Math.ceil(position) - 1;
  return clamp(min + next * step, min, max);
}

/** Values marked with a dot: every step, or whole hours (every 2 h, 3 h … on long ranges). */
function scrubberDots(min: number, max: number, step: number): number[] {
  let every = step;
  if ((max - min) / step + 1 > maxDots) {
    every = 60;
    while ((max - min) / every + 1 > maxHourDots) every += 60;
  }
  const dots: number[] = [];
  for (let v = Math.ceil(min / every) * every; v <= max + 1e-9; v += every) dots.push(v);
  return dots;
}

type ArrowEvent = {
  key: string;
  preventDefault: () => void;
};

export function Scrubber({
  label,
  value,
  min,
  max,
  step,
  startLabel,
  endLabel,
  format,
  onChange,
  disabled = false,
  showHeader = true,
}: ScrubberProps) {
  const { color } = useTheme();
  const focus = useFocusRing();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [preview, setPreview] = useState<number | null>(null);
  const displayed = preview ?? value;
  const recorded = displayed !== null;
  const displayText = displayed === null ? t('common.notRecorded') : format(displayed);
  const available = Math.max(0, width - 2 * inset);
  const fraction = displayed === null ? 0 : clamp((displayed - min) / (max - min), 0, 1);
  const target = fraction * available;
  const position = useSharedValue(0);
  const dragging = useRef(false);

  useEffect(() => {
    // While a finger is down the gesture drives the thumb directly (no snapping, no lag).
    // Otherwise glide to the settled value; Reduce Motion jumps.
    if (dragging.current) return;
    position.set(reduceMotion || displayed === null ? target : withTiming(target, { duration: SETTLE_MS, easing: Easing.out(Easing.cubic) }));
  }, [displayed, position, reduceMotion, target]);

  const fillStyle = useAnimatedStyle(() => ({
    width: position.value + inset,
  }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value }],
  }));

  const enabled = !disabled && width > 2 * inset;
  const at = (x: number) => scrubberValueAt(x, width, min, max, step);
  /** Unsnapped thumb position under the finger, clamped to the track. */
  const follow = (x: number) => clamp(x - inset, 0, available);
  const dots = scrubberDots(min, max, step);

  const pan = usePanGesture({
    enabled,
    runOnJS: true,
    activeOffsetX: [-intent, intent],
    failOffsetY: [-intent, intent],
    maxPointers: 1,
    onActivate: (event) => {
      dragging.current = true;
      position.set(follow(event.x));
      setPreview(at(event.x));
    },
    onUpdate: (event) => {
      position.set(follow(event.x));
      // Re-render only when the snapped number changes, not on every pixel.
      const next = at(event.x);
      setPreview((current) => (current === next ? current : next));
    },
    onDeactivate: (event) => {
      dragging.current = false;
      setPreview(null);
      if (!event.canceled && enabled) onChange(at(event.x));
    },
    onFinalize: () => {
      dragging.current = false;
      setPreview(null);
    },
  });

  const tap = useTapGesture({
    enabled,
    runOnJS: true,
    maxDistance: intent,
    onDeactivate: (event) => {
      if (!event.canceled && enabled) onChange(at(event.x));
    },
  });

  const gesture = useCompetingGestures(pan, tap);

  const adjust = (direction: -1 | 1) => {
    if (disabled) return;
    const next = adjustScrubberValue(value, direction, min, max, step);
    if (next !== value) onChange(next);
  };

  // Web-only DOM props (react-native-web forwards them). Typed loosely because RN's
  // ViewProps describe native key events, which have no `key`.
  const webProps: object = Platform.OS === 'web'
    ? {
        tabIndex: disabled ? -1 as const : 0 as const,
        'aria-valuemin': min,
        'aria-valuemax': max,
        'aria-valuenow': displayed ?? undefined,
        'aria-valuetext': displayText,
        onKeyDown: (event: ArrowEvent) => {
          if (disabled) return;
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

  return (
    <View style={{ paddingTop: space.xxs, paddingBottom: showHeader ? space.lg : space.xs }}>
      {showHeader ? (
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          columnGap: space.xs,
          // Constant height whether or not the clear button shows, so the track never jumps.
          minHeight: clearSize,
        }}
      >
        <Text variant="body" style={{ flexShrink: 1 }}>{label}</Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginLeft: 'auto',
            maxWidth: '100%',
          }}
        >
          <Text
            variant="label"
            tone={disabled ? 'disabled' : recorded ? 'primary' : 'tertiary'}
            align="right"
            style={{ flexShrink: 1, fontVariant: ['tabular-nums'] }}
          >
            {displayText}
          </Text>
          {value !== null ? (
            <FocusPressable
              accessibilityRole="button"
              accessibilityLabel={t('lifestyle.clearField', { field: label })}
              accessibilityState={{ disabled }}
              disabled={disabled}
              onPress={() => {
                setPreview(null);
                onChange(null);
              }}
              // 32 pt visible, 44 pt to the finger.
              hitSlop={clearSlop}
              style={({ pressed }) => ({
                minWidth: clearSize,
                minHeight: clearSize,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radius.pill,
                backgroundColor: disabled ? 'transparent' : pressed ? color.accentSoft : 'transparent',
              })}
            >
              {({ pressed }) => (
                <Text
                  variant="body"
                  style={{ color: disabled ? color.disabledFg : pressed ? color.accent : color.controlClear }}
                >
                  ×
                </Text>
              )}
            </FocusPressable>
          ) : null}
        </View>
      </View>
      ) : null}

      <GestureDetector gesture={gesture} touchAction="pan-y">
        <View
          {...webProps}
          collapsable={false}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityHint={`${startLabel} – ${endLabel}. ${t('lifestyle.adjustHint')}`}
          accessibilityState={{ disabled }}
          accessibilityValue={{
            min,
            max,
            ...(displayed === null ? {} : { now: displayed }),
            text: displayText,
          }}
          accessibilityActions={
            disabled ? [] : [{ name: 'increment' }, { name: 'decrement' }]
          }
          onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === 'increment') adjust(1);
            if (nativeEvent.actionName === 'decrement') adjust(-1);
          }}
          onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
          onFocus={focus.onFocus}
          onBlur={focus.onBlur}
          style={[
            {
              minHeight: minTarget,
              minWidth: minTarget,
              // The 44 pt touch band overlaps the space around it, so the capsule sits
              // close to its label and endpoints while the target stays full size.
              marginVertical: -space.xs,
              justifyContent: 'center',
              borderRadius: radius.sm,
              backgroundColor: disabled ? color.disabledBg : 'transparent',
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[
              {
                height: trackHeight,
                borderRadius: radius.pill,
                backgroundColor: disabled ? color.disabledBg : color.surfaceAlt,
                overflow: 'hidden',
              },
              // The ring hugs the capsule, not the larger touch band that overlaps the labels.
              !disabled && focus.focusStyle,
            ]}
          >
            {recorded ? (
              <Animated.View
                style={[
                  {
                    height: trackHeight,
                    borderRadius: radius.pill,
                    backgroundColor: disabled ? color.disabledOutline : color.controlFill,
                  },
                  fillStyle,
                ]}
              />
            ) : null}
          </View>
          {available > 0
            ? dots
                // The fill already marks chosen values; pips only show what is left to pick.
                .filter((dot) => displayed === null || dot > displayed)
                .map((dot) => (
                  <View
                    key={dot}
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      left: inset + ((dot - min) / (max - min)) * available - dotSize / 2,
                      width: dotSize,
                      height: dotSize,
                      borderRadius: radius.pill,
                      backgroundColor: disabled ? color.disabledOutline : color.controlDot,
                    }}
                  />
                ))
            : null}
          {recorded ? (
            <Animated.View
              pointerEvents="none"
              testID={`scrubber-thumb-${label}`}
              style={[
                {
                  position: 'absolute',
                  left: 0,
                  width: thumbSize,
                  height: thumbSize,
                  borderRadius: radius.pill,
                  backgroundColor: disabled ? color.disabledBg : color.bg,
                  borderWidth: 2,
                  borderColor: disabled ? color.disabledOutline : color.controlFill,
                },
                thumbStyle,
              ]}
            />
          ) : null}
        </View>
      </GestureDetector>

      <View
        aria-hidden
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          columnGap: space.sm,
        }}
      >
        <Text variant="caption" tone="secondary" style={{ flexShrink: 1 }}>
          {startLabel}
        </Text>
        <Text variant="caption" tone="secondary" align="right" style={{ flexShrink: 1 }}>
          {endLabel}
        </Text>
      </View>
    </View>
  );
}
