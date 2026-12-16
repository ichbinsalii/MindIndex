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
}

const thumbSize = space.md;
const dotSize = 6;
// The fill surrounds the contrasting dot cutouts, including at the first mark.
const fillHeight = dotSize + 2;
/** More grid points than this would crowd the track: mark whole hours (60 units) instead. */
const maxDots = 25;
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

/** Values marked with a dot: every step, or every whole hour on dense minute grids. */
export function scrubberDots(min: number, max: number, step: number): number[] {
  const every = (max - min) / step + 1 <= maxDots ? step : 60;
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
    width: position.value,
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
    <View style={{ paddingTop: space.xxs, paddingBottom: space.md }}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          columnGap: space.xs,
          minHeight: minTarget,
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
              style={({ pressed }) => ({
                minWidth: minTarget,
                minHeight: minTarget,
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
              justifyContent: 'center',
              borderRadius: radius.sm,
              backgroundColor: disabled ? color.disabledBg : 'transparent',
            },
            !disabled && focus.focusStyle,
          ]}
        >
          <View
            pointerEvents="none"
            style={{
              marginHorizontal: inset,
              height: space.hair,
              borderRadius: radius.pill,
              backgroundColor: disabled ? color.disabledOutline : color.controlTrack,
              justifyContent: 'center',
            }}
          >
            {recorded ? (
              <Animated.View
                style={[
                  {
                    height: fillHeight,
                    backgroundColor: disabled ? color.disabledOutline : color.controlFill,
                  },
                  fillStyle,
                ]}
              />
            ) : null}
          </View>
          {available > 0
            ? dots.map((dot) => {
                const filled = displayed !== null && dot <= displayed;
                return (
                  <View
                    key={dot}
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      left: inset + ((dot - min) / (max - min)) * available - dotSize / 2,
                      width: dotSize,
                      height: dotSize,
                      borderRadius: radius.pill,
                      backgroundColor: disabled
                        ? filled ? color.disabledBg : color.disabledOutline
                        : filled ? color.controlDotFilled : color.controlDot,
                      // The outer half of the first dot sits before the fill.
                      // Give it its own backing so the cutout stays visible.
                      borderWidth: filled && dot === min ? 1 : 0,
                      borderColor: disabled ? color.disabledOutline : color.controlFill,
                    }}
                  />
                );
              })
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
                  backgroundColor: disabled ? color.disabledOutline : color.controlThumb,
                  borderWidth: 2,
                  borderColor: disabled ? color.disabledBg : color.controlThumbEdge,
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
