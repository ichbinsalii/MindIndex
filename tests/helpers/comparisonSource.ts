import type { DomainId } from '@/core/assessment-engine/types';
import { addDays } from '@/core/scoring-engine';
import type { ComparisonSource } from '@/features/analytics/dayComparisons';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

/** Builds a ComparisonSource directly, for screen tests. Test-only. */
export function sourceOf({
  today,
  z = {},
  logs = [],
  setups = {},
}: {
  today: string;
  z?: Partial<Record<DomainId, readonly (readonly [string, number])[]>>;
  logs?: readonly LifestyleLog[];
  /** Set-ups per day; days without an entry have none to report. */
  setups?: Partial<Record<DomainId, readonly (readonly [string, readonly string[]])[]>>;
}): ComparisonSource {
  const domainZ = new Map<DomainId, Map<string, number>>();
  for (const domain of ['processing_speed', 'attention', 'working_memory', 'reaction'] as DomainId[]) {
    domainZ.set(domain, new Map(z[domain] ?? []));
  }
  const setupMap = new Map((Object.keys(setups) as DomainId[]).map((domain) => [domain, new Map(setups[domain] ?? [])] as const));
  return { today, domainZ, setups: setupMap, logs: new Map(logs.map((log) => [log.localDate, log])) };
}

/** `n` consecutive dates ending `daysBack` days before `today`. */
export function datesBefore(today: string, n: number, daysBack = 1): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, -(daysBack + i)) as string);
}

export function logOn(date: string, values: Partial<LifestyleLog>): LifestyleLog {
  return { ...emptyLog(date, `${date}T20:00:00Z`), ...values };
}
