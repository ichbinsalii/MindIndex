import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold } from '@expo-google-fonts/geist';
import {
  InstrumentSerif_400Regular,
  InstrumentSerif_400Regular_Italic,
  useFonts,
} from '@expo-google-fonts/instrument-serif';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LaunchReveal } from '@/components/LaunchReveal';
import { ThemeProvider, useTheme } from '@/design-system';
import { StorageGate } from '@/features/data/StorageGate';
import { setLanguage } from '@/i18n';
import {
  applyReminders,
  refreshWeeklyReminder,
  remindersSupported,
  routeFromResponse,
} from '@/services/notifications/reminders';
import { removeStaleTempFiles } from '@/services/files/tempFiles';
import { loadReviewActivity } from '@/services/notifications/reviewActivity';
import { usePreferences } from '@/stores/preferences';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
// Share files left behind by a process killed while the share sheet was open (TMP-1). Runs once
// per process start, before any share can begin.
if (Platform.OS !== 'web') removeStaleTempFiles();

const queryClient = new QueryClient({
  defaultOptions: {
    // Local SQLite is the source of truth; refetch only on explicit invalidation.
    queries: { staleTime: Infinity, retry: 1, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
});

function Navigator() {
  const { color, scheme } = useTheme();
  // With Reduce Motion on, screens and modals appear without fades or slides.
  const reduceMotion = useReducedMotion();
  const [storageFailed, setStorageFailed] = useState(false);
  const skipLaunch = useCallback(() => setStorageFailed(true), []);
  const fade = reduceMotion ? 'none' : 'fade';
  const slide = reduceMotion ? 'none' : 'slide_from_bottom';
  // Strings are read at render time; applying the language before render and keying the
  // navigator on it re-renders every screen in the new language.
  const languagePref = usePreferences((s) => s.language);
  const language = setLanguage(languagePref);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <StorageGate onFailure={skipLaunch}>
        <ReminderCoordinator />
        <Stack
          key={language}
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: color.bg },
            animation: fade,
            // iOS uses view-controller-based status bar appearance, so the native stack sets the
            // style per screen. Follow the app theme, not the OS theme.
            statusBarStyle: scheme === 'dark' ? 'light' : 'dark',
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="assessment/[mode]" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: slide }} />
          <Stack.Screen name="result/[batteryId]" options={{ animation: fade }} />
          <Stack.Screen name="lifestyle" options={{ presentation: "modal", animation: slide }} />
          <Stack.Screen name="about" options={{ presentation: "modal", animation: slide }} />
          <Stack.Screen name="experiments" options={{ presentation: 'modal', animation: slide }} />
          <Stack.Screen name="task/[id]" />
          <Stack.Screen name="guide" options={{ presentation: 'modal', animation: slide }} />
          <Stack.Screen name="week" options={{ presentation: 'modal', animation: slide }} />
          <Stack.Screen name="restore" options={{ presentation: 'modal', animation: slide }} />
          <Stack.Screen name="data-checks" options={{ presentation: 'modal', animation: slide }} />
        </Stack>
      </StorageGate>
      <LaunchReveal skip={storageFailed} />
    </>
  );
}

/** Mount only after protected storage and the navigator are available. */
function ReminderCoordinator() {
  const reminders = usePreferences((s) => s.reminders);
  const evening = usePreferences((s) => s.eveningReminder);
  const weekly = usePreferences((s) => s.weeklyReminder);
  const language = usePreferences((s) => s.language);

  useEffect(() => {
    void applyReminders(
      { test: reminders, evening, weekly },
      loadReviewActivity,
    ).catch(() => undefined);
  }, [reminders, evening, weekly, language]);

  useEffect(() => {
    if (!remindersSupported) return;

    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;

      void refreshWeeklyReminder(
        usePreferences.getState().weeklyReminder,
        loadReviewActivity,
      ).catch(() => undefined);
    });

    return () => subscription.remove();
  }, []);

  useReminderTaps();
  return null;
}
/** A tapped reminder opens its screen: Today, the evening log or the weekly summary. */
function useReminderTaps() {
  useEffect(() => {
    if (!remindersSupported) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const route = routeFromResponse(response);
      if (!route) return;
      Notifications.clearLastNotificationResponse();
      // Let the navigator mount before pushing (cold start from a notification).
      setTimeout(() => router.push(route), 0);
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
  });
  const hydrated = usePreferences((s) => s.hydrated);
  const ready = (fontsLoaded || !!fontError) && hydrated;

  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <Navigator />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
