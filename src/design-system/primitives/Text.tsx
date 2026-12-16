import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '../themes/ThemeProvider';
import type { ColorTokens } from '../tokens/color';
import { fontScaleCap, textVariants, type TextVariant } from '../typography';

type Tone =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'accent'
  | 'onAccent'
  | 'info'
  | 'demo'
  | 'warning'
  | 'destructive'
  | 'disabled';

const toneToToken: Record<Tone, keyof ColorTokens> = {
  primary: 'text',
  secondary: 'textSecondary',
  tertiary: 'textTertiary',
  accent: 'accent',
  info: 'info',
  demo: 'demo',
  destructive: 'destructive',
  disabled: 'disabledFg',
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
      // Body copy scales without a cap; display figures and titles are capped (see fontScaleCap).
      maxFontSizeMultiplier={fontScaleCap(variant)}
      style={[textVariants[variant], { color: color[toneToToken[tone]], textAlign: align }, style]}
      {...rest}
    />
  );
}
