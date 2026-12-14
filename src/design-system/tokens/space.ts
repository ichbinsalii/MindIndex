/** 4pt spacing scale. Use names, not numbers, in components. */
export const space = {
  hair: 2,
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

/** Minimum touch target (Apple HIG 44pt, Material 48dp → we use 48). */
export const touchTarget = 48;

/** Hard floor for compact controls (chips, segments): Apple HIG 44 pt on both axes. */
export const minTarget = 44;

/** Horizontal page gutter. */
export const gutter = 20;

export const duration = {
  fast: 140,
  base: 220,
  slow: 380,
} as const;
