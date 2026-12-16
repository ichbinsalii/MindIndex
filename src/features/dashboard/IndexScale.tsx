import { View } from 'react-native';

import { COMPOSITE_MAX, COMPOSITE_MIN } from '@/core/scoring-engine';
import { Text, progressColor, space, useTheme } from '@/design-system';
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
        {Array.from({ length: 41 }, (_, i) => {
          const v = COMPOSITE_MIN + i * (COMPOSITE_MAX - COMPOSITE_MIN) / 40;
          const major = i % 5 === 0;
          return (
            <View key={i} style={{ position: 'absolute', left: pos(v), width: 1, height: major ? 20 : 9,
              backgroundColor: major ? color.textSecondary : color.outline }} />
          );
        })}
        <View style={{ position: 'absolute', alignItems: 'center', left: pos(value), marginLeft: -4 }}>
          <View testID="index-marker-dot" style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color.chartComposite }} />
          <View testID="index-marker-line" style={{ width: 2, height: 29, backgroundColor: color.chartComposite }} />
        </View>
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

/** One position per required day. Empty circles remain unfilled, including day one. */
export function CalibrationTally({ done, required }: { done: number; required: number }) {
  const { color } = useTheme();
  return (
    <View accessible accessibilityLabel={tPlural('spoken.calibrationTally', done, { b: required })}
      style={{ flexDirection: 'row', alignItems: 'center', marginVertical: space.md }}>
      {Array.from({ length: required }, (_, i) => (
        <View key={i} style={{ flex: i === required - 1 ? undefined : 1, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{
            width: 13, height: 13, borderRadius: 7,
            borderWidth: i === done ? 2.5 : 1.5,
            borderColor: progressColor(color, i, done),
            backgroundColor: i < done ? color.progressComplete : color.progressEmpty,
          }} />
          {i < required - 1 ? (
            <View style={{ height: 1, flex: 1, backgroundColor: i < done ? color.progressComplete : color.progressPending }} />
          ) : null}
        </View>
      ))}
    </View>
  );
}
