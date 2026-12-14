import { Stack } from 'expo-router';

import { useTheme } from '@/design-system';

/** The guide lives in its own stack, presented as one modal from the root. */
export default function GuideLayout() {
  const { color } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }} />;
}
