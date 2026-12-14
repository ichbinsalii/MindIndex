import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { buildAssociations } from '@/features/analytics/associations';
import {
  baselineEventsRepo,
  experimentsRepo,
  lifestyleRepo,
  sessionsRepo,
} from '@/services/database/repositories';
import { usePreferences } from '@/stores/preferences';
import { todayLocal } from '@/utils/time';

export const qk = {
  sessions: (demo: boolean) => ['sessions', demo] as const,
  lifestyle: (demo: boolean) => ['lifestyle', demo] as const,
  baselineEvents: (demo: boolean) => ['baselineEvents', demo] as const,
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
  const demo = usePreferences((s) => s.demoMode);
  const today = todayLocal();
  const data = useMemo(() => {
    if (!sessions.data || !events.data) return undefined;
    const recal = demo ? [] : events.data.map((e) => e.atUtc);
    return buildAnalytics(sessions.data, today, recal);
  }, [sessions.data, events.data, today, demo]);
  return {
    data,
    isLoading: sessions.isLoading || events.isLoading,
    isError: sessions.isError || events.isError,
    refetch: () => {
      void sessions.refetch();
      void events.refetch();
    },
  };
}

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useAssociationQuery() {
  const { data: analytics, isError, refetch } = useAnalytics();
  const logs = useLifestyleLogs();
  const data = useMemo(
    () => (analytics && logs.data ? buildAssociations(analytics, logs.data) : undefined),
    [analytics, logs.data],
  );
  return { data, isError: isError || logs.isError, refetch: () => { refetch(); void logs.refetch(); } };
}

export function useAssociations() {
  return useAssociationQuery().data;
}
