import { Animated, View } from 'react-native';

import { COMPOSITE_MAX, COMPOSITE_MIN } from '@/core/scoring-engine';
import { Text, motion, radius, space, useTheme } from '@/design-system';
import { Reveal, useTransitionValue } from '@/design-system/primitives/Motion';
import { tPlural } from '@/i18n';

/**
 * Horizontal ruler from 60 to 140 with the "usual" zone (90–110 = ±1 typical variation)
 * shaded and a single tick at today's value. Deliberately not a ring/gauge: rings read as
 * "percent full", which this index is not.
 */
export function IndexScale({ value }: { value: number }) {
  const { color } = useTheme();
  const pos = (v: number) => `${((v - COMPOSITE_MIN) / (COMPOSITE_MAX - COMPOSITE_MIN)) * 100}%` as const;
  return (
    <View aria-hidden style={{ marginTop: space.md }}>
      <View style={{ height: 36, justifyContent: 'center' }}>
        <View
          style={{
            position: 'absolute',
            left: pos(90),
            width: '25%',
            height: 30,
            backgroundColor: color.band,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderColor: color.bandEdge,
          }}
        />
        {/* One baseline and three labelled ticks: a calm ruler, not a dense comb. */}
        <View style={{ height: 1, backgroundColor: color.outline }} />
        {[COMPOSITE_MIN, 100, COMPOSITE_MAX].map((v) => (
          <View key={v} style={{ position: 'absolute', left: pos(v), marginLeft: v === COMPOSITE_MAX ? -1 : 0,
            width: 1, height: 12, backgroundColor: color.textSecondary }} />
        ))}
        <Reveal key={value} style={{ position: 'absolute', alignItems: 'center', left: pos(value), marginLeft: -4 }}>
          <View testID="index-marker-dot" style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color.chartComposite }} />
          <View testID="index-marker-line" style={{ width: 2, height: 29, backgroundColor: color.chartComposite }} />
        </Reveal>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        {[60, 100, 140].map((v) => (
          <Text key={v} variant="caption" tone="tertiary">
            {v}
          </Text>
        ))}
      </View>
    </View>
  );
}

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
