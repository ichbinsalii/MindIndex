import { Platform, type ViewProps } from 'react-native';

interface Adjustable {
  min: number;
  max: number;
  /** Null when nothing is recorded, or the recorded value lies outside the range. */
  now: number | null;
  /** Spoken value. */
  text: string;
  disabled: boolean;
  adjust: (direction: -1 | 1) => void;
}

type KeyEvent = { key: string; preventDefault: () => void };

/**
 * Props that make one view an adjustable control: its value and the increment and decrement
 * actions for screen readers, and on the web the same through ARIA values and the arrow keys.
 */
export function adjustableProps({ min, max, now, text, disabled, adjust }: Adjustable): ViewProps {
  // Web-only DOM props (react-native-web forwards them). Typed loosely because RN's
  // ViewProps describe native key events, which have no `key`.
  const web: object = Platform.OS === 'web'
    ? {
        tabIndex: disabled ? -1 : 0,
        'aria-valuemin': min,
        'aria-valuemax': max,
        'aria-valuenow': now ?? undefined,
        'aria-valuetext': text,
        onKeyDown: (event: KeyEvent) => {
          const up = event.key === 'ArrowRight' || event.key === 'ArrowUp';
          const down = event.key === 'ArrowLeft' || event.key === 'ArrowDown';
          if (disabled || (!up && !down)) return;
          event.preventDefault();
          adjust(up ? 1 : -1);
        },
      }
    : {};
  return {
    ...web,
    accessible: true,
    accessibilityRole: 'adjustable',
    accessibilityState: { disabled },
    accessibilityValue: { min, max, ...(now === null ? {} : { now }), text },
    accessibilityActions: disabled ? [] : [{ name: 'increment' }, { name: 'decrement' }],
    onAccessibilityAction: ({ nativeEvent }) => {
      if (nativeEvent.actionName === 'increment') adjust(1);
      if (nativeEvent.actionName === 'decrement') adjust(-1);
    },
  };
}
