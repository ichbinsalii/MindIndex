import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { comparisonSource } from '@/features/analytics/dayComparisons';
import {
  baselineEventsRepo,
  experimentsRepo,
  lifestyleRepo,
  consistencyCheckDates,
  migrationEventsRepo,
  sessionsRepo,
} from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';
import { todayLocal } from '@/utils/time';

/** Refresh calendar-based screens at local midnight and on foreground. */
export function useLocalToday(): string {
  const [today, setToday] = useState(() => todayLocal());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refresh = () => {
      if (timer !== undefined) clearTimeout(timer);

      const now = new Date();
      setToday(todayLocal());

      const tomorrow = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
        0,
      );

      timer = setTimeout(
        refresh,
        Math.max(1000, tomorrow.getTime() - now.getTime()),
      );
    };

    refresh();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });

    return () => {
      if (timer !== undefined) clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return today;
}
export const qk = {
  sessions: (demo: boolean) => ['sessions', demo] as const,
  lifestyle: (demo: boolean) => ['lifestyle', demo] as const,
  baselineEvents: (demo: boolean) => ['baselineEvents', demo] as const,
  migrationEvents: (demo: boolean) => ['migrationEvents', demo] as const,
  experiments: (demo: boolean) => ['experiments', demo] as const,
  experimentDays: (id: string, demo: boolean) => ['experimentDays', demo, id] as const,
};

export function useExperiments() {
  const demo = usePreferences((s) => s.demoMode);
  return useQuery({ queryKey: qk.experiments(demo), queryFn: () => experimentsRepo.list({ isDemo: demo }) });
}

export function useExperimentDays(id: string | undefined) {
  const demo = usePreferences((s) => s.demoMode);
  return useQuery({
    queryKey: qk.experimentDays(id ?? '', demo),
    queryFn: () => experimentsRepo.days(id ?? '', demo),
    enabled: !!id,
  });
}

export function useSessions() {
  const demo = usePreferences((s) => s.demoMode);
  return useQuery({ queryKey: qk.sessions(demo), queryFn: () => sessionsRepo.list({ isDemo: demo }) });
}

export function useLifestyleLogs() {
  const demo = usePreferences((s) => s.demoMode);
  return useQuery({ queryKey: qk.lifestyle(demo), queryFn: () => lifestyleRepo.list({ isDemo: demo }) });
}

/** Local dates of the provenance migration on this device (P0-4 §4). Never shown in demo mode. */
export function useConsistencyCheckDates() {
  const demo = usePreferences((s) => s.demoMode);
  return useQuery({
    queryKey: qk.migrationEvents(demo),
    queryFn: async () => (demo ? [] : consistencyCheckDates(await migrationEventsRepo.list())),
  });
}

export function useBaselineEvents() {
  const demo = usePreferences((s) => s.demoMode);
  return useQuery({
    queryKey: qk.baselineEvents(demo),
    queryFn: async () => demo ? [] : baselineEventsRepo.list(),
  });
}

/**
 * Everything the dashboards need, computed by the deterministic scoring engine.
 * `today` is the demo dataset's anchor date in demo mode so the sample always looks current.
 */
export function useAnalytics() {
  const sessions = useSessions();
  const events = useBaselineEvents();
  const checks = useConsistencyCheckDates();
  const demo = usePreferences((s) => s.demoMode);
  const today = useLocalToday();
  const data = useMemo(() => {
    if (!sessions.data || !events.data || !checks.data) return undefined;
    const recal = demo ? [] : events.data.map((e) => e.atUtc);
    return buildAnalytics(sessions.data, today, recal, demo ? [] : checks.data);
  }, [sessions.data, events.data, checks.data, today, demo]);
  return {
    data,
    isLoading: sessions.isLoading || events.isLoading || checks.isLoading,
    isError: sessions.isError || events.isError || checks.isError,
    refetch: () => {
      void sessions.refetch();
      void events.refetch();
      void checks.refetch();
    },
  };
}

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

/** Inputs for the descriptive day comparisons on Insights (SCORING_SPEC §9.10). */
export function useComparisonSource() {
  const { data: analytics, isError, isLoading, refetch } = useAnalytics();
  const logs = useLifestyleLogs();
  const data = useMemo(
    () => (analytics && logs.data ? comparisonSource(analytics, logs.data) : undefined),
    [analytics, logs.data],
  );
  return {
    data,
    isLoading: isLoading || logs.isLoading,
    isError: isError || logs.isError,
    refetch: () => { refetch(); void logs.refetch(); },
  };
}



/**
 * Reconstruct calibration using only records available through the
 * selected week's Sunday. Reuse the existing scoring engine and its
 * eligibility, familiarization and recalibration rules.
 */
export function useWeekCalibration(weekEnd: string) {
  const sessions = useSessions();
  const events = useBaselineEvents();
  const demo = usePreferences((s) => s.demoMode);

  return useMemo(() => {
    if (!sessions.data || !events.data) return null;

    const throughSunday = sessions.data.filter(
      (session) => session.localDate <= weekEnd,
    );

    const recalibrations = demo
      ? []
      : events.data
          .filter((event) => {
            const date = new Date(event.atUtc);
            if (!Number.isFinite(date.getTime())) return false;

            const localDate = [
              String(date.getFullYear()).padStart(4, '0'),
              String(date.getMonth() + 1).padStart(2, '0'),
              String(date.getDate()).padStart(2, '0'),
            ].join('-');

            return localDate <= weekEnd;
          })
          .map((event) => event.atUtc);

    const snapshot = buildAnalytics(
      throughSunday,
      weekEnd,
      recalibrations,
    );

    return {
      calibrating: snapshot.overallBaselineStatus === 'calibrating',
      done: snapshot.calibrationDone,
      total: snapshot.calibrationRequired,
    };
  }, [sessions.data, events.data, demo, weekEnd]);
}
