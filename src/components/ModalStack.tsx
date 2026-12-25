import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';

import { useTheme } from '@/design-system';

/** A group of screens (plans, guide) with its own stack, presented as one modal from the root. */
export function ModalStack() {
  const { color } = useTheme();
  const reduceMotion = useReducedMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: color.bg },
        animation: reduceMotion ? 'none' : 'default',
      }}
    />
  );
}
