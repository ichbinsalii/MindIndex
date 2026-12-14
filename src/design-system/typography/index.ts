import { Platform, type TextStyle } from 'react-native';

/**
 * Type system.
 * - `display` family: Instrument Serif (SIL OFL 1.1) — only for large figures and screen titles.
 * - UI text: platform system font (SF Pro / Roboto) for native feel and Dynamic Type support.
 * Numbers that change or are compared use tabular figures.
 */
export const fontFamily = {
  display: 'InstrumentSerif_400Regular',
  displayItalic: 'InstrumentSerif_400Regular_Italic',
  ui: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }) as string,
  uiMedium: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' }) as string,
};

const tabular: TextStyle['fontVariant'] = ['tabular-nums'];

export const textVariants = {
  /** Hero figure (MindIndex value). */
  figure: { fontFamily: fontFamily.display, fontSize: 88, lineHeight: 92, letterSpacing: -1.5 },
  /** Secondary large figure. */
  figureSm: { fontFamily: fontFamily.display, fontSize: 44, lineHeight: 48, letterSpacing: -0.5 },
  /** Screen title. */
  // Line height ≥ 1.2× keeps accents above capitals (Turkish İ, Ö, Ü) from being clipped on iOS.
  title: { fontFamily: fontFamily.display, fontSize: 36, lineHeight: 44, letterSpacing: -0.4 },
  cover: { fontFamily: fontFamily.display, fontSize: 42, lineHeight: 50, letterSpacing: -0.5 },
  /** Onboarding statement. */
  statement: { fontFamily: fontFamily.display, fontSize: 32, lineHeight: 38, letterSpacing: -0.3 },
  heading: { fontFamily: fontFamily.uiMedium, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  subheading: { fontFamily: fontFamily.uiMedium, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  body: { fontFamily: fontFamily.ui, fontSize: 16, lineHeight: 23 },
  bodySm: { fontFamily: fontFamily.ui, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fontFamily.uiMedium, fontSize: 13, lineHeight: 17, fontWeight: '500' },
  caption: { fontFamily: fontFamily.ui, fontSize: 12, lineHeight: 16 },
  /** Tabular metric value in lists. */
  metric: { fontFamily: fontFamily.uiMedium, fontSize: 17, lineHeight: 22, fontWeight: '600', fontVariant: tabular },
  metricSm: { fontFamily: fontFamily.ui, fontSize: 13, lineHeight: 17, fontVariant: tabular },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof textVariants;
