import { View } from 'react-native';

import { COMPOSITE_MAX, COMPOSITE_MIN } from '@/core/scoring-engine';
import { Text, space, useTheme } from '@/design-system';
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
      <View style={{ height: 22, justifyContent: 'center' }}>
        <View style={{ height: 1, backgroundColor: color.outline }} />
        <View style={{ position: 'absolute', left: pos(90), width: '25%', height: 10, top: 6, backgroundColor: color.band }} />
        {[60, 80, 100, 120, 140].map((v) => (
          <View
            key={v}
            style={{ position: 'absolute', left: pos(v), width: 1, height: v === 100 ? 12 : 6, top: v === 100 ? 5 : 8, backgroundColor: color.textTertiary }}
          />
        ))}
        <View
          style={{
            position: 'absolute',
            left: pos(value),
            marginLeft: -1.5,
            width: 3,
            height: 22,
            borderRadius: 1.5,
            backgroundColor: color.text,
          }}
        />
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

/** Tally of calibration days: filled marks for done, hairline marks for to-go. */
export function CalibrationTally({ done, required }: { done: number; required: number }) {
  const { color } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={tPlural('spoken.calibrationTally', done, { b: required })}
      style={{ flexDirection: 'row', gap: 8, marginTop: space.md }}
    >
      {Array.from({ length: required }, (_, i) => (
        <View
          key={i}
          style={{ width: 4, height: 30, borderRadius: 2, backgroundColor: i < done ? color.accent : color.hairline }}
        />
      ))}
    </View>
  );
}
