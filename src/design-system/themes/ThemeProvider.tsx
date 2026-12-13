import { createContext, useContext, useMemo, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

import { usePreferences } from '@/stores/preferences';

import { darkColors, lightColors, type ColorTokens } from '../tokens/color';

export interface Theme {
  scheme: 'light' | 'dark';
  color: ColorTokens;
}

const ThemeContext = createContext<Theme>({ scheme: 'dark', color: darkColors });

export function ThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme();
  const pref = usePreferences((s) => s.theme);
  const scheme: 'light' | 'dark' = pref === 'system' ? (system === 'light' ? 'light' : 'dark') : pref;
  const value = useMemo<Theme>(
    () => ({ scheme, color: scheme === 'dark' ? darkColors : lightColors }),
    [scheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
