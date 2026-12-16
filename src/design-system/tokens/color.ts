/**
 * Semantic colours for paper and night. See docs/COLOR_PLAN.md and D-039.
 * Hairlines are decorative. Essential boundaries use outline or a control token.
 * Stimulus colours are independent of the application palette.
 */
export const lightColors = {
  // Foundation
  bg: '#F6F4EF',
  surface: '#FDFCFA',
  surfaceAlt: '#ECE9E2',
  hairline: '#DCDAD3',
  outline: '#777E85',
  text: '#12161D',
  textSecondary: '#4A5261',
  textTertiary: '#5C6474',
  overlay: '#12161D73',
  printPaper: '#FFFFFF',

  // Interaction
  accent: '#00675F',
  accentPressed: '#004E49',
  accentSoft: '#DCEDE8',
  onAccent: '#FFFFFF',
  focusRing: '#00675F',
  focusGap: '#F6F4EF',
  disabledBg: '#ECE9E2',
  disabledFg: '#5C6474',
  disabledOutline: '#777E85',

  // Status. Warning is reserved for technical issues.
  info: '#4A5261',
  infoSoft: '#ECE9E2',
  demo: '#3E566B',
  demoSoft: '#E3EAF0',
  warning: '#805207',
  warningSoft: '#F9ECD4',
  destructive: '#913D30',
  destructiveSoft: '#F8E5DF',

  // Charts. Series colours identify tasks, never performance levels.
  chartComposite: '#12161D',
  chartReaction: '#225C94',
  chartAttention: '#915509',
  chartMemory: '#5E6A1E',
  chartSymbol: '#98435C',
  chartLifestyle: '#4A5261',
  band: '#E1E6E9',
  bandEdge: '#777E85',
  chartReference: '#4A5261',
  chartCursor: '#12161D',
  chartCursorFill: '#F6F4EF',
  chartEvent: '#4A5261',
  chartGrid: '#DCDAD3',

  // Progress and controls
  progressComplete: '#00675F',
  progressCurrent: '#00675F',
  progressPending: '#777E85',
  progressEmpty: '#F6F4EF',
  controlTrack: '#777E85',
  controlFill: '#00675F',
  controlThumb: '#00675F',
  controlThumbEdge: '#FFFFFF',
  controlDot: '#777E85',
  controlDotFilled: '#FFFFFF',
  switchThumbOn: '#FFFFFF',
  switchThumbOff: '#FFFFFF',
  controlClear: '#4A5261',

  // Fixed assessment environment. Do not derive these from UI colours.
  stimulusGo: '#2D5BA8',
  stimulusLit: '#1C7362',
  onStimulus: '#FBFAF7',
  stimulusInk: '#12161D',
  stimulusSecondary: '#4A5261',
  stimulusTertiary: '#5C6474',
  stimulusSurface: '#FDFCFA',
  stimulusBackground: '#F6F4EF',
  stimulusHairline: 'rgba(18, 22, 29, 0.10)',
  stimulusOutline: 'rgba(18, 22, 29, 0.22)',
} as const;

export type ColorTokens = {
  readonly [K in keyof typeof lightColors]: string;
};

export const darkColors = {
  // Foundation
  bg: '#0A1220',
  surface: '#111B2E',
  surfaceAlt: '#18243A',
  hairline: '#29374B',
  outline: '#77869D',
  text: '#EEF2F8',
  textSecondary: '#A3AEC2',
  textTertiary: '#8592A8',
  overlay: '#040810B8',
  printPaper: '#FFFFFF',

  // Interaction
  accent: '#85D7C8',
  accentPressed: '#A7EADD',
  accentSoft: '#173A39',
  onAccent: '#0A1220',
  focusRing: '#85D7C8',
  focusGap: '#0A1220',
  disabledBg: '#18243A',
  disabledFg: '#8592A8',
  disabledOutline: '#77869D',

  // Status
  info: '#A3AEC2',
  infoSoft: '#18243A',
  demo: '#BBD1E5',
  demoSoft: '#243649',
  warning: '#FFCB83',
  warningSoft: '#402E18',
  destructive: '#FFB4A6',
  destructiveSoft: '#442721',

  // Charts
  chartComposite: '#EEF2F8',
  chartReaction: '#91C7FF',
  chartAttention: '#F2B66E',
  chartMemory: '#C9D489',
  chartSymbol: '#EFAABF',
  chartLifestyle: '#A3AEC2',
  band: '#223349',
  bandEdge: '#77869D',
  chartReference: '#A3AEC2',
  chartCursor: '#EEF2F8',
  chartCursorFill: '#0A1220',
  chartEvent: '#A3AEC2',
  chartGrid: '#29374B',

  // Progress and controls
  progressComplete: '#85D7C8',
  progressCurrent: '#85D7C8',
  progressPending: '#77869D',
  progressEmpty: '#0A1220',
  controlTrack: '#77869D',
  controlFill: '#85D7C8',
  controlThumb: '#85D7C8',
  controlThumbEdge: '#0A1220',
  controlDot: '#77869D',
  controlDotFilled: '#0A1220',
  switchThumbOn: '#0A1220',
  switchThumbOff: '#0A1220',
  controlClear: '#A3AEC2',

  // Fixed assessment environment
  stimulusGo: '#8CB7FF',
  stimulusLit: '#80D6C3',
  onStimulus: '#0B1018',
  stimulusInk: '#EEF2F8',
  stimulusSecondary: '#A3AEC2',
  stimulusTertiary: '#8592A8',
  stimulusSurface: '#111B2E',
  stimulusBackground: '#0A1220',
  stimulusHairline: 'rgba(163, 174, 194, 0.14)',
  stimulusOutline: 'rgba(163, 174, 194, 0.28)',
} as const satisfies ColorTokens;

export const palettes = {
  light: lightColors,
  dark: darkColors,
} as const satisfies Record<'light' | 'dark', ColorTokens>;

export type ThemeScheme = keyof typeof palettes;
