/**
 * Semantic colour tokens. Components never use raw hex — they read `theme.color.*`.
 *
 * "Trust blue" palette (docs/DECISIONS.md D-030): a deep blue for actions and the brand, a sea
 * green for status and the usual-range band, on warm paper (light) or blue-black night (dark).
 * It keeps the directive's hues and deepens them; every text colour passes WCAG AA on bg,
 * surface and surfaceAlt (D-006).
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
  /**
   * Task stimuli. Fixed so that a palette change never alters what a timed task shows, which
   * would break comparison with the user's baseline (see docs/DECISIONS.md D-030).
   */
  stimulusGo: string;
  stimulusLit: string;
  onStimulus: string;
}

export const darkColors: ColorTokens = {
  bg: '#0A1220',
  surface: '#111B2E',
  surfaceAlt: '#18243A',
  hairline: 'rgba(163, 174, 194, 0.14)',
  outline: 'rgba(163, 174, 194, 0.28)',
  text: '#EEF2F8',
  textSecondary: '#A3AEC2',
  textTertiary: '#8592A8',
  accent: '#82A8FF',
  onAccent: '#0A1220',
  accentSoft: 'rgba(130, 168, 255, 0.14)',
  signal: '#80D6C3',
  signalSoft: 'rgba(128, 214, 195, 0.14)',
  warning: '#E7B66D',
  warningSoft: 'rgba(231, 182, 109, 0.14)',
  band: 'rgba(128, 214, 195, 0.10)',
  overlay: 'rgba(4, 8, 16, 0.72)',
  stimulusGo: '#8CB7FF',
  stimulusLit: '#80D6C3',
  onStimulus: '#0B1018',
};

export const lightColors: ColorTokens = {
  bg: '#F6F4EF',
  surface: '#FDFCFA',
  surfaceAlt: '#ECE9E2',
  hairline: 'rgba(18, 22, 29, 0.10)',
  outline: 'rgba(18, 22, 29, 0.22)',
  text: '#12161D',
  textSecondary: '#4A5261',
  textTertiary: '#5C6474',
  accent: '#2450C8',
  onAccent: '#FFFFFF',
  accentSoft: 'rgba(36, 80, 200, 0.10)',
  signal: '#1C7362',
  signalSoft: 'rgba(30, 126, 106, 0.10)',
  warning: '#8E5D0E',
  warningSoft: 'rgba(142, 93, 14, 0.10)',
  band: 'rgba(28, 115, 98, 0.10)',
  overlay: 'rgba(18, 22, 29, 0.45)',
  stimulusGo: '#2D5BA8',
  stimulusLit: '#1C7362',
  onStimulus: '#FBFAF7',
};
