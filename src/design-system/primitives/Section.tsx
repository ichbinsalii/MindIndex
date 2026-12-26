import type { PropsWithChildren, ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { space } from '../tokens/space';
import { Text } from './Text';

/** A titled block. Sections are separated by whitespace alone: not boxed in cards, not ruled off. */
export function Section({
  title,
  accessory,
  children,
  style,
}: PropsWithChildren<{ title?: string; accessory?: ReactNode; style?: ViewStyle }>) {
  return (
    <View style={[{ marginTop: space.xl }, style]}>
      {title ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            columnGap: space.xs,
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: space.md,
            paddingBottom: space.xs,
          }}
        >
          <Text variant="subheading" tone="secondary" accessibilityRole="header">
            {title}
          </Text>
          {accessory}
        </View>
      ) : null}
      {children}
    </View>
  );
}
