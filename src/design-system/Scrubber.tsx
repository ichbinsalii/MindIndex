import { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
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
  withTiming,
} from 'react-native-reanimated';

import { t } from '@/i18n';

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

  useEffect(() => {
    // Tracking is immediate. Only a settled, recorded value may animate.
    position.value =
      reduceMotion || preview !== null || displayed === null
        ? target
        : withTiming(target, { duration: 120 });
  }, [displayed, position, preview, reduceMotion, target]);

  const fillStyle = useAnimatedStyle(() => ({
    width: position.value,
  }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value }],
  }));

  const enabled = !disabled && width > 2 * inset;
  const at = (x: number) => scrubberValueAt(x, width, min, max, step);

  const pan = usePanGesture({
    enabled,
    runOnJS: true,
    activeOffsetX: [-intent, intent],
    failOffsetY: [-intent, intent],
    maxPointers: 1,
    onActivate: (event) => {
      setPreview(at(event.x));
    },
    onUpdate: (event) => {
      setPreview(at(event.x));
    },
    onDeactivate: (event) => {
      setPreview(null);
      if (!event.canceled && enabled) onChange(at(event.x));
    },
    onFinalize: () => {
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
    <View style={{ paddingVertical: space.xxs }}>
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
            tone={recorded ? 'primary' : 'tertiary'}
            align="right"
            style={{ flexShrink: 1, fontVariant: ['tabular-nums'] }}
          >
            {displayText}
          </Text>
          {value !== null ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('lifestyle.clearField', { field: label })}
              accessibilityState={{ disabled }}
              disabled={disabled}
              onPress={() => {
                setPreview(null);
                onChange(null);
              }}
              style={{
                minWidth: minTarget,
                minHeight: minTarget,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text variant="body" tone="secondary">×</Text>
            </Pressable>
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
          style={{
            minHeight: minTarget,
            minWidth: minTarget,
            justifyContent: 'center',
            opacity: disabled ? 0.6 : 1,
          }}
        >
          <View
            pointerEvents="none"
            style={{
              marginHorizontal: inset,
              height: space.hair,
              borderRadius: radius.pill,
              backgroundColor: color.outline,
            }}
          >
            {recorded ? (
              <Animated.View
                style={[
                  {
                    height: space.hair,
                    borderRadius: radius.pill,
                    backgroundColor: color.accent,
                  },
                  fillStyle,
                ]}
              />
            ) : null}
          </View>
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
                  backgroundColor: color.accent,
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
