import { Stack } from 'expo-router';

import { useTheme } from '@/design-system';

/** Experiments live in their own stack, presented as one modal from the root. */
export default function ExperimentsLayout() {
  const { color } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }} />;
}
