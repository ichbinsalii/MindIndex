import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState, type PropsWithChildren } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { minTarget, space } from '../tokens/space';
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
      <Pressable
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
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text variant="body" style={{ flex: 1 }}>
          {title}
        </Text>
        <Icon size={18} color={color.textSecondary} />
      </Pressable>
      {expanded ? <View style={{ gap: space.sm, paddingBottom: space.sm }}>{children}</View> : null}
    </View>
  );
}
