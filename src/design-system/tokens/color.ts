/**
 * Semantic colour tokens. Components never use raw hex — they read `theme.color.*`.
 *
 * Dark palette is specified by the product directive. The light palette is a warm
 * "paper" interpretation of the same hues, re-darkened so text and accents keep
 * WCAG AA contrast on light surfaces (see docs/DECISIONS.md D-006).
 */
export interface ColorTokens {
  bg: string;
  surface: string;
  surfaceAlt: string;
  /** 1px dividers. */
  hairline: string;
  /** Stronger divider / outline for controls. */
  outline: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  /** Text/icon colour on top of `accent`. */
  onAccent: string;
  accentSoft: string;
  signal: string;
  signalSoft: string;
  /** Technical warnings only — never used for ordinary performance changes. */
  warning: string;
  warningSoft: string;
  /** Personal "usual range" band in charts. */
  band: string;
  overlay: string;
}

export const darkColors: ColorTokens = {
  bg: '#0B1018',
  surface: '#141C28',
  surfaceAlt: '#1B2736',
  hairline: 'rgba(162, 173, 188, 0.14)',
  outline: 'rgba(162, 173, 188, 0.28)',
  text: '#F4F7FB',
  textSecondary: '#A2ADBC',
  textTertiary: '#6E7A8B',
  accent: '#8CB7FF',
  onAccent: '#0B1018',
  accentSoft: 'rgba(140, 183, 255, 0.14)',
  signal: '#80D6C3',
  signalSoft: 'rgba(128, 214, 195, 0.14)',
  warning: '#E7B66D',
  warningSoft: 'rgba(231, 182, 109, 0.14)',
  band: 'rgba(140, 183, 255, 0.10)',
  overlay: 'rgba(5, 8, 12, 0.72)',
};

export const lightColors: ColorTokens = {
  bg: '#F4F2ED',
  surface: '#FBFAF7',
  surfaceAlt: '#EAE7E0',
  hairline: 'rgba(14, 20, 28, 0.10)',
  outline: 'rgba(14, 20, 28, 0.22)',
  text: '#0E141C',
  textSecondary: '#4F5866',
  textTertiary: '#7D8593',
  accent: '#2D5BA8',
  onAccent: '#FBFAF7',
  accentSoft: 'rgba(45, 91, 168, 0.10)',
  signal: '#1E7E6A',
  signalSoft: 'rgba(30, 126, 106, 0.10)',
  warning: '#8E5D0E',
  warningSoft: 'rgba(142, 93, 14, 0.10)',
  band: 'rgba(45, 91, 168, 0.08)',
  overlay: 'rgba(14, 20, 28, 0.45)',
};
