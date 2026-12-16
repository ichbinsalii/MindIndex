import { useState } from 'react';
import { Pressable, type PressableProps, type ViewStyle } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';

/**
 * Two points of separation and a two-point outer ring.
 * Shadows reserve no layout space and follow the control's corner radius.
 */
export function useFocusRing() {
  const { color } = useTheme();
  const [focused, setFocused] = useState(false);

  const focusStyle: ViewStyle | undefined = focused
    ? {
        outlineWidth: 0,
        boxShadow: [
          { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 2, color: color.focusGap },
          { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 4, color: color.focusRing },
        ],
        zIndex: 1,
      }
    : undefined;

  return {
    focusStyle,
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
  };
}

/** Shared keyboard focus treatment for custom pressable controls. */
export function FocusPressable({
  style,
  onFocus,
  onBlur,
  ...props
}: PressableProps) {
  const focus = useFocusRing();

  return (
    <Pressable
      {...props}
      onFocus={(event) => {
        focus.onFocus();
        onFocus?.(event);
      }}
      onBlur={(event) => {
        focus.onBlur();
        onBlur?.(event);
      }}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        !props.disabled && focus.focusStyle,
      ]}
    />
  );
}
