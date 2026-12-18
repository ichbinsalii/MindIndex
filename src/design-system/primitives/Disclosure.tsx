import { ChevronDown } from 'lucide-react-native';
import { useState, type PropsWithChildren } from 'react';
import { Animated, View } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import { minTarget, space } from '../tokens/space';
import { motion } from '../tokens';
import { Reveal, useTransitionValue } from './Motion';
import { FocusPressable } from './Focus';
import { Text } from './Text';

interface DisclosureProps {
  title: string;
  accessibilityLabel?: string;
}

/** Announce the new state immediately, including during fast repeated presses. */
export function Disclosure({
  title,
  accessibilityLabel,
  children,
}: PropsWithChildren<DisclosureProps>) {
  const [expanded, setExpanded] = useState(false);
  const { color } = useTheme();
  const turn = useTransitionValue(expanded ? 1 : 0, motion.settle);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });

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
        <Animated.View aria-hidden style={{ transform: [{ rotate }] }}>
          <ChevronDown size={18} color={color.textSecondary} />
        </Animated.View>
      </FocusPressable>
      {expanded ? <Reveal style={{ gap: space.sm, paddingBottom: space.sm }}>{children}</Reveal> : null}
    </View>
  );
}
