import { useRef, type PropsWithChildren } from 'react';
import { Platform, View, type GestureResponderEvent, type ViewStyle } from 'react-native';

import { noteTouch } from '@/features/timing-diagnosis/probe';

/**
 * Timing-critical response target.
 *
 * Responds on the earliest input event JS receives: `touchstart` on iOS/Android, `pointerdown`
 * on web, and passes on when the system dated the touch, if it did. Pressable's onPressIn goes through the responder system (and on react-native-web does
 * not fire for real pointer input at all), adding latency or dropping responses.
 *
 * Screen readers: double-tap triggers `onAccessibilityTap`, so the task remains operable,
 * although RT from assistive input is not comparable (documented in KNOWN_ISSUES).
 */
export function ResponseSurface({
  onRespond,
  accessibilityLabel,
  style,
  children,
}: PropsWithChildren<{ onRespond: (touchedMs?: number) => void; accessibilityLabel: string; style?: ViewStyle | ((active: boolean) => ViewStyle) }>) {
  const lastFire = useRef(0);
  // Guard against duplicate delivery (e.g. multi-touch) within one frame.
  const fire = (touchedMs?: number) => {
    const now = globalThis.performance.now();
    if (now - lastFire.current < 30) return;
    lastFire.current = now;
    noteTouch(now, touchedMs ?? null);
    onRespond(touchedMs);
  };
  const handlers =
    Platform.OS === 'web'
      ? { onPointerDown: () => fire() }
      : { onTouchStart: (e: GestureResponderEvent) => fire(e.nativeEvent.timestamp) };
  const resolved = typeof style === 'function' ? style(false) : style;
  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onAccessibilityTap={() => fire()}
      {...handlers}
      style={[resolved, Platform.OS === 'web' ? ({ cursor: 'pointer', userSelect: 'none', touchAction: 'manipulation' } as ViewStyle) : null]}
    >
      {children}
    </View>
  );
}
