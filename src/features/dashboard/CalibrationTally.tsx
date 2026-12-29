import { Animated, View } from 'react-native';

import { motion, radius, space, useTheme } from '@/design-system';
import { useTransitionValue } from '@/design-system/primitives/Motion';
import { tPlural } from '@/i18n';

/** A single thin bar filled to the completed share of the required days. */
export function CalibrationTally({ done, required }: { done: number; required: number }) {
  const { color } = useTheme();
  const share = required > 0 ? Math.min(1, Math.max(0, done / required)) : 0;
  const scaleX = useTransitionValue(share, motion.reveal, 0);
  return (
    <View accessible accessibilityLabel={tPlural('spoken.calibrationTally', done, { b: required })}
      style={{ marginVertical: space.md, height: 4, borderRadius: radius.pill, backgroundColor: color.hairline, overflow: 'hidden' }}>
      <Animated.View style={{
        width: '100%', height: '100%', backgroundColor: color.progressComplete,
        transformOrigin: 'left center', transform: [{ scaleX }],
      }} />
    </View>
  );
}
