import { Stack } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';

import { useTheme } from '@/design-system';

/** Experiments live in their own stack, presented as one modal from the root. */
export default function ExperimentsLayout() {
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
