import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState, type PropsWithChildren } from 'react';
import { View } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { minTarget, space } from '../tokens/space';
import { FocusPressable } from './Focus';
import { Text } from './Text';

interface DisclosureProps {
  title: string;
  accessibilityLabel?: string;
}

/** Instant expansion keeps the interaction safe with Reduce Motion enabled. */
export function Disclosure({
  title,
  accessibilityLabel,
  children,
}: PropsWithChildren<DisclosureProps>) {
  const [expanded, setExpanded] = useState(false);
  const { color } = useTheme();
  const Icon = expanded ? ChevronUp : ChevronDown;

  if (children == null || children === false) {
    return <Text variant="body">{title}</Text>;
  }

  return (
    <View>
      <FocusPressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={({ pressed }) => ({
          minHeight: minTarget,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          paddingVertical: space.xs,
          backgroundColor: pressed ? color.surfaceAlt : 'transparent',
        })}
      >
        <Text variant="body" style={{ flex: 1 }}>
          {title}
        </Text>
        <Icon size={18} color={color.textSecondary} />
      </FocusPressable>
      {expanded ? <View style={{ gap: space.sm, paddingBottom: space.sm }}>{children}</View> : null}
    </View>
  );
}
