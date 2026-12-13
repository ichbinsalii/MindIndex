/** Self-reported daily lifestyle log. Every field is optional: null = not recorded (≠ 0). */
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
  updatedAtUtc: string;
  isDemo: boolean;
}

export type LifestyleVariable = Exclude<keyof LifestyleLog, 'localDate' | 'updatedAtUtc' | 'isDemo'>;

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
