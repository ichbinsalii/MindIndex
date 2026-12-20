import type { DomainId } from '@/core/assessment-engine/types';
import { addDays } from '@/core/scoring-engine';
import type { ComparisonSource } from '@/features/analytics/dayComparisons';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

/** Builds a ComparisonSource directly, for screen tests. Test-only. */
export function sourceOf({
  today,
  z = {},
  logs = [],
}: {
  today: string;
  z?: Partial<Record<DomainId, readonly (readonly [string, number])[]>>;
  logs?: readonly LifestyleLog[];
}): ComparisonSource {
  const domainZ = new Map<DomainId, Map<string, number>>();
  for (const domain of ['processing_speed', 'attention', 'working_memory', 'reaction'] as DomainId[]) {
    domainZ.set(domain, new Map(z[domain] ?? []));
  }
  return { today, domainZ, logs: new Map(logs.map((log) => [log.localDate, log])) };
}

/** `n` consecutive dates ending `daysBack` days before `today`. */
export function datesBefore(today: string, n: number, daysBack = 1): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, -(daysBack + i)) as string);
}

export function logOn(date: string, values: Partial<LifestyleLog>): LifestyleLog {
  return { ...emptyLog(date, `${date}T20:00:00Z`), ...values };
}
