export const RATING_KEYS = ['sleepQuality', 'stress', 'fatigue', 'focus', 'energy', 'mood'] as const;
export type RatingKey = (typeof RATING_KEYS)[number];

/** Historical self-reports, 1–5. Preserve fractional values accepted by older backups. */
export type LegacyRatings = Record<RatingKey, number | null>;

export const DAILY_LOG_KEYS = [
  'sleepQuality', 'stress', 'fatigue', 'focus',
  'sleepHours', 'screenTimeMin', 'shortVideoMin', 'workHours',
] as const;
export type DailyLogKey = (typeof DAILY_LOG_KEYS)[number];

export const ACTIVE_ANALYSIS_KEYS = [...DAILY_LOG_KEYS, 'energy', 'mood'] as const;
export type ActiveLifestyleVariable = (typeof ACTIVE_ANALYSIS_KEYS)[number];

/** Retired fields: kept in storage and exports, never collected or analysed. */
type RetiredKey = 'activityMin' | 'caffeineCups' | 'longVideoMin';

/** Backup metadata is independent of the SQLite schema version. */
export const RATING_SCALES = {
  current: '0-10',
  legacy: '1-5',
} as const;

export function emptyLegacyRatings(): LegacyRatings {
  return {
    sleepQuality: null,
    stress: null,
    fatigue: null,
    focus: null,
    energy: null,
    mood: null,
  };
}

/**
 * Self-reported daily lifestyle log. Null means unrecorded. Zero is a valid observation.
 * Top-level ratings are integers on the current 0–10 scale.
 * Historical ratings remain separate even when the date has current ratings too.
 */
export interface LifestyleLog {
  localDate: string;
  sleepHours: number | null;
  sleepQuality: number | null;
  stress: number | null;
  shortVideoMin: number | null;
  longVideoMin: number | null;
  screenTimeMin: number | null;
  workHours: number | null;
  activityMin: number | null;
  caffeineCups: number | null;
  fatigue: number | null;
  /** Daily check-in ratings, 0–10, higher = better. */
  mood: number | null;
  energy: number | null;
  focus: number | null;
  legacyRatings: LegacyRatings;
  updatedAtUtc: string;
  isDemo: boolean;
}

/** All numeric log fields retained for export and history, including retired fields. */
export type LifestyleVariable = ActiveLifestyleVariable | RetiredKey;

export type LifestylePatch = Partial<Pick<LifestyleLog, ActiveLifestyleVariable>>;

export const LIFESTYLE_VARIABLES: readonly LifestyleVariable[] = [
  'sleepHours',
  'sleepQuality',
  'stress',
  'shortVideoMin',
  'longVideoMin',
  'screenTimeMin',
  'workHours',
  'activityMin',
  'caffeineCups',
  'fatigue',
  'mood',
  'energy',
  'focus',
];

export function emptyLog(localDate: string, nowUtc: string): LifestyleLog {
  return {
    localDate,
    sleepHours: null,
    sleepQuality: null,
    stress: null,
    shortVideoMin: null,
    longVideoMin: null,
    screenTimeMin: null,
    workHours: null,
    activityMin: null,
    caffeineCups: null,
    fatigue: null,
    mood: null,
    energy: null,
    focus: null,
    legacyRatings: emptyLegacyRatings(),
    updatedAtUtc: nowUtc,
    isDemo: false,
  };
}

export interface UserProfile {
  goals: string[];
  habits: {
    sleepHours?: number | null;
    shortVideoMin?: number | null;
    screenTimeMin?: number | null;
    routine?: string | null;
  };
  createdAtUtc: string;
}
