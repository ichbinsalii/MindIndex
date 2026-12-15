import type { TextStyle } from 'react-native';

/**
 * Type system.
 * - `display` family: Instrument Serif (SIL OFL 1.1) — only for large figures and screen titles.
 * - UI text: Geist (SIL OFL 1.1), one face per weight so iOS, Android and web render the same
 *   weight. Sizes still scale with Dynamic Type (D-031).
 * Numbers that change or are compared use tabular figures.
 */
export const fontFamily = {
  display: 'InstrumentSerif_400Regular',
  displayItalic: 'InstrumentSerif_400Regular_Italic',
  ui: 'Geist_400Regular',
  uiMedium: 'Geist_500Medium',
  uiSemiBold: 'Geist_600SemiBold',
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
  heading: { fontFamily: fontFamily.uiSemiBold, fontSize: 17, lineHeight: 22 },
  subheading: { fontFamily: fontFamily.uiSemiBold, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fontFamily.ui, fontSize: 16, lineHeight: 23 },
  bodySm: { fontFamily: fontFamily.ui, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fontFamily.uiMedium, fontSize: 13, lineHeight: 17 },
  caption: { fontFamily: fontFamily.ui, fontSize: 12, lineHeight: 16 },
  /** Tabular metric value in lists. */
  metric: { fontFamily: fontFamily.uiSemiBold, fontSize: 17, lineHeight: 22, fontVariant: tabular },
  metricSm: { fontFamily: fontFamily.ui, fontSize: 13, lineHeight: 17, fontVariant: tabular },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof textVariants;

/**
 * Largest Dynamic Type multiplier per variant (0 = no limit). Body and UI text scale without a
 * cap. Display text is already 2–5× body size: uncapped at the largest accessibility size a screen
 * title grew to ~110 pt and broke words mid-way ("akşam / lar"), so figures keep 1.3× and display
 * titles 1.5×.
 */
export function fontScaleCap(variant: TextVariant): number {
  if (variant === 'figure' || variant === 'figureSm') return 1.3;
  if (variant === 'title' || variant === 'cover' || variant === 'statement') return 1.5;
  return 0;
}
