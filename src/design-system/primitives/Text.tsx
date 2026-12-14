import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import type { ColorTokens } from '../tokens/color';
import { textVariants, type TextVariant } from '../typography';

type Tone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'signal' | 'warning' | 'onAccent';

const toneToToken: Record<Tone, keyof ColorTokens> = {
  primary: 'text',
  secondary: 'textSecondary',
  tertiary: 'textTertiary',
  accent: 'accent',
  signal: 'signal',
  warning: 'warning',
  onAccent: 'onAccent',
};

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  tone?: Tone;
  align?: 'left' | 'center' | 'right';
}

export function Text({ variant = 'body', tone = 'primary', align, style, ...rest }: TextProps) {
  const { color } = useTheme();
  return (
    <RNText
      // Body copy scales without a cap (0 = no limit). Large display figures keep 1.3× so they
      // stay on screen; they are already 2–4× body size.
      maxFontSizeMultiplier={variant.startsWith('figure') ? 1.3 : 0}
      style={[textVariants[variant], { color: color[toneToToken[tone]], textAlign: align }, style]}
      {...rest}
    />
  );
}
