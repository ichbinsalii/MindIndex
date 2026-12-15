import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { LanguagePreference } from '@/i18n';

/**
 * Non-sensitive app preferences. Persisted in expo-sqlite/kv-store (a separate,
 * unencrypted key-value DB) — never put assessment results or lifestyle data here.
 */
export type ThemePreference = 'system' | 'light' | 'dark';

export interface ReminderPrefs {
  enabled: boolean;
  /** Local time "HH:MM". */
  time: string;
}

interface PreferencesState {
  hydrated: boolean;
  onboardingCompleted: boolean;
  theme: ThemePreference;
  language: LanguagePreference;
  /** Daily test reminder. */
  reminders: ReminderPrefs;
  /** Evening log reminder (CHANGE_LOOP_PLAN §9.2). Opt-in. */
  eveningReminder: ReminderPrefs;
  /** Monday morning completed-week review when activity exists. Opt-in. */
  weeklyReminder: boolean;
  /** Usual wake-up time "HH:MM", used only to suggest a test time. Null until given. */
  wakeTime: string | null;
  /** Product analytics opt-in. Off by default (privacy-first). */
  analyticsOptIn: boolean;
  /** Show the clearly labelled demo dataset instead of real data. */
  demoMode: boolean;
  setTheme: (t: ThemePreference) => void;
  setLanguage: (l: LanguagePreference) => void;
  setOnboardingCompleted: (v: boolean) => void;
  setReminders: (r: ReminderPrefs) => void;
  setEveningReminder: (r: ReminderPrefs) => void;
  setWeeklyReminder: (v: boolean) => void;
  setWakeTime: (v: string | null) => void;
  setAnalyticsOptIn: (v: boolean) => void;
  setDemoMode: (v: boolean) => void;
  reset: () => void;
}

const defaults = {
  onboardingCompleted: false,
  theme: 'system' as ThemePreference,
  language: 'system' as LanguagePreference,
  reminders: { enabled: false, time: '09:00' },
  eveningReminder: { enabled: false, time: '21:30' },
  weeklyReminder: false,
  wakeTime: null as string | null,
  analyticsOptIn: false,
  demoMode: false,
};

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      ...defaults,
      hydrated: false,
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setOnboardingCompleted: (onboardingCompleted) => set({ onboardingCompleted }),
      setReminders: (reminders) => set({ reminders }),
      setEveningReminder: (eveningReminder) => set({ eveningReminder }),
      setWeeklyReminder: (weeklyReminder) => set({ weeklyReminder }),
      setWakeTime: (wakeTime) => set({ wakeTime }),
      setAnalyticsOptIn: (analyticsOptIn) => set({ analyticsOptIn }),
      setDemoMode: (demoMode) => set({ demoMode }),
      reset: () => set({ ...defaults }),
    }),
    {
      name: 'mindindex.preferences.v1',
      storage: createJSONStorage(() => Storage),
      partialize: ({ hydrated: _h, ...rest }) => rest,
      onRehydrateStorage: () => () => {
        usePreferences.setState({ hydrated: true });
      },
    },
  ),
);
