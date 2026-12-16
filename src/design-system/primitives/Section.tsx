import type { PropsWithChildren, ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { space } from '../tokens/space';
import { Divider } from './Divider';
import { Text } from './Text';

/**
 * A titled block. Sections are separated by whitespace alone — not boxed in cards and not ruled
 * off; pass `divider` only where two blocks would otherwise read as one.
 */
export function Section({
  title,
  accessory,
  children,
  divider = false,
  style,
}: PropsWithChildren<{ title?: string; accessory?: ReactNode; divider?: boolean; style?: ViewStyle }>) {
  return (
    <View style={[{ marginTop: space.xl }, style]}>
      {divider ? <Divider /> : null}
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
