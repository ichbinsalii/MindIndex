import { createContext, useContext, useEffect, useMemo, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

import * as SystemUI from 'expo-system-ui';

import { usePreferences } from '@/stores/preferences';

import { palettes, type ColorTokens, type ThemeScheme } from '../tokens/color';

export interface Theme {
  readonly scheme: ThemeScheme;
  readonly color: ColorTokens;
}

const ThemeContext = createContext<Theme>({ scheme: 'dark', color: palettes.dark });

export function ThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme();
  const pref = usePreferences((s) => s.theme);
  const scheme: ThemeScheme = pref === 'system' ? (system === 'light' ? 'light' : 'dark') : pref;
  const value = useMemo<Theme>(
    // Any unexpected stored value falls back to the light palette, never to undefined.
    () => ({ scheme, color: scheme === 'dark' ? palettes.dark : palettes.light }),
    [scheme],
  );
  // The native root view shows behind modals and during transitions; keep it on the theme's paper.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(value.color.bg).catch(() => undefined);
  }, [value]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
