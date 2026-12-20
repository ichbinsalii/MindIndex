import type { IntegrityNotice } from '@/services/database/repositories';
import { toLocalDate } from '@/utils/time';

/** Local dates of current restore notices: chart and report context only (D-060 R1.4). */
export function restoreDatesOf(notices: readonly Pick<IntegrityNotice, 'kind' | 'occurredAtUtc'>[]): string[] {
  return notices
    .filter((n) => n.kind === 'restore')
    .map((n) => new Date(n.occurredAtUtc))
    .filter((d) => Number.isFinite(d.getTime()))
    .map(toLocalDate);
}
