import { measureConsistencyImpact, parseImpactSummary, type ImpactSummary, type RecordCounts } from '@/features/analytics/consistencyImpact';
import { getDb } from '@/services/database/db';
import { datasetFingerprint, MAX_SUMMARY_ATTEMPTS, writeNoticeSummary } from '@/services/database/integrity';
import { baselineEventsRepo, integrityNoticesRepo, lifestyleRepo, sessionsRepo, type IntegrityNotice } from '@/services/database/repositories';
import { serializeWrite } from '@/services/database/writeQueue';
import { toLocalDate } from '@/utils/time';

/**
 * Computes the impact summary of every notice that does not have one yet (D-060, spec R1.2).
 * Runs as ONE queued write task: every session, log, restore and delete-all write goes through the
 * same queue, so none can interleave with the reads below and the snapshot is coherent. Attempts
 * are counted before computing, so a crash or an error is retried at most MAX_SUMMARY_ATTEMPTS
 * times in total and then recorded as `failed`.
 */
export async function computePendingNotices(
  nowUtc: string = new Date().toISOString(),
  measure: typeof measureConsistencyImpact = measureConsistencyImpact,
): Promise<void> {
  await serializeWrite(async () => {
    const db = await getDb();
    const pending = await db.getAllAsync<{
      id: number;
      occurred_at_utc: string;
      attribution: 'established' | 'unknown';
      event_fingerprint: string | null;
      event_counts_json: string | null;
      attempts: number;
    }>('SELECT id, occurred_at_utc, attribution, event_fingerprint, event_counts_json, attempts FROM integrity_notices WHERE summary_json IS NULL ORDER BY id');
    for (const n of pending) {
      const eventDate = toLocalDate(new Date(n.occurred_at_utc));
      if (n.attempts >= MAX_SUMMARY_ATTEMPTS) {
        await writeNoticeSummary(db, n.id, { v: 1, status: 'undetermined', reason: 'failed', eventDate } satisfies ImpactSummary, nowUtc);
        continue;
      }
      await db.runAsync('UPDATE integrity_notices SET attempts = attempts + 1 WHERE id = ? AND summary_json IS NULL', n.id);
      try {
        let summary: ImpactSummary;
        if (n.attribution === 'unknown' || n.event_fingerprint === null || n.event_counts_json === null) {
          summary = { v: 1, status: 'undetermined', reason: 'attribution', eventDate };
        } else {
          const event = JSON.parse(n.event_counts_json) as RecordCounts;
          if ((await datasetFingerprint(db)) === n.event_fingerprint) {
            const [sessions, logs, events] = await Promise.all([
              sessionsRepo.list({ isDemo: false }),
              lifestyleRepo.list({ isDemo: false }),
              baselineEventsRepo.list(),
            ]);
            summary = measure({ sessions, logs, recalibrations: events.map((e) => e.atUtc), eventDate });
          } else if (event.excluded === 0) {
            // Nothing was excluded at the event, so the filter changed nothing then (spec R1.2).
            summary = {
              v: 1, status: 'determined', basis: 'no_excluded_at_event', eventDate, event: { ...event, otherwiseEligible: 0 },
              referenceChanged: [],
              task: { engineChanged: 0, displayedChanged: 0, lost: 0, gained: 0 },
              composite: { engineChanged: 0, displayedChanged: 0, lost: 0, gained: 0 },
              comparisons: { lost: 0, gained: 0 },
            };
          } else {
            summary = { v: 1, status: 'undetermined', reason: 'changed_since_event', eventDate, event };
          }
        }
        await writeNoticeSummary(db, n.id, summary, nowUtc);
      } catch {
        // Left uncomputed; retried at the next start until MAX_SUMMARY_ATTEMPTS.
      }
    }
  });
}

export type DisplayNotice = Omit<IntegrityNotice, 'summary'> & { summary: ImpactSummary | null };

/**
 * Notices for display, newest first, after computing pending summaries. Demo mode reads and
 * computes nothing: notices concern personal data only (D-060 A12).
 */
export async function loadIntegrityNotices(demo: boolean, nowUtc = new Date().toISOString()): Promise<DisplayNotice[]> {
  if (demo) return [];
  await computePendingNotices(nowUtc);
  return (await integrityNoticesRepo.list()).map((n) => ({ ...n, summary: parseImpactSummary(n.summary) }));
}
