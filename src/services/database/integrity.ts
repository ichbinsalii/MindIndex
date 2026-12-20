import type { SQLiteDatabase } from 'expo-sqlite';

import { SCORING_VERSION } from '@/core/scoring-engine';

import { PROVENANCE_MIGRATION_KIND } from './provenance';

/**
 * Integrity notices (schema 9, D-060, docs/PHASE5_MIGRATION_DISCLOSURE.md revision 1): one row per
 * event that can exclude records from scoring (the schema-8 integrity migration, a successful
 * restore). These helpers take the database directly, so the migration and the restore can call
 * them inside their own transactions. They store counts and a dataset fingerprint only, never a
 * measurement.
 */

type Db = Pick<SQLiteDatabase, 'getAllAsync' | 'getFirstAsync' | 'runAsync'>;

/** Fixed identity of the schema-8 migration's notice; makes its insertion idempotent. */
export const MIGRATION_NOTICE_KEY = 'migration-v8';
/** Summary computations per notice before it is given up as `failed` (spec R1.2). */
export const MAX_SUMMARY_ATTEMPTS = 3;

/** Personal-record counts at the event, by consistency state (spec R1.1). */
export interface EventCounts {
  total: number;
  qualified: number;
  excluded: number;
  version: number;
  malformed: number;
  mismatch: number;
}

/**
 * Two 32-bit string hashes (FNV-1a and a multiplicative mix), 64 bits in all. A non-cryptographic
 * identity check: different inputs can collide, so equal hashes are strong evidence of the same
 * dataset, not a proof of equality, and the hash offers no protection against deliberate
 * tampering (D-060 review R1). A collision would describe a changed dataset as unchanged; the
 * row counts in the fingerprint make an accidental one rarer still.
 */
export function hashText(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x9747b28c;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995);
    b ^= b >>> 15;
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

/**
 * Identity of the personal data the analytics read: every personal session row, every personal
 * lifestyle-log row and every baseline event, serialised in a fixed order. Equal fingerprints are
 * taken to mean the same dataset generation (spec R1.1; collision-possible, see `hashText`);
 * trials are not analytics inputs.
 */
export async function datasetFingerprint(db: Db): Promise<string> {
  const sessions = await db.getAllAsync('SELECT * FROM assessment_sessions WHERE is_demo = 0 ORDER BY id');
  const logs = await db.getAllAsync('SELECT * FROM lifestyle_logs WHERE is_demo = 0 ORDER BY local_date');
  const events = await db.getAllAsync('SELECT * FROM baseline_events ORDER BY id');
  return `${sessions.length}.${logs.length}.${events.length}.${hashText(JSON.stringify([sessions, logs, events]))}`;
}

export async function eventCounts(db: Db): Promise<EventCounts> {
  const rows = await db.getAllAsync<{ consistency: string | null; consistency_reason: string | null; n: number }>(
    'SELECT consistency, consistency_reason, count(*) AS n FROM assessment_sessions WHERE is_demo = 0 GROUP BY consistency, consistency_reason',
  );
  const counts: EventCounts = { total: 0, qualified: 0, excluded: 0, version: 0, malformed: 0, mismatch: 0 };
  for (const r of rows) {
    counts.total += r.n;
    if (r.consistency === 'consistent') counts.qualified += r.n;
    else {
      counts.excluded += r.n;
      if (r.consistency_reason === 'version' || r.consistency_reason === 'malformed' || r.consistency_reason === 'mismatch') {
        counts[r.consistency_reason] += r.n;
      }
    }
  }
  return counts;
}

/**
 * Inside the restore transaction, after the restored rows are written: earlier notices described
 * the replaced personal data and are removed; the restore gets a new notice with a fresh id, its
 * dataset fingerprint and its counts. `migration_events` (technical history) is not touched.
 */
export async function recordRestoreNotice(db: Db, nowUtc: string): Promise<void> {
  await db.runAsync('DELETE FROM integrity_notices');
  await db.runAsync(
    `INSERT INTO integrity_notices (event_key, kind, occurred_at_utc, scoring_version, attribution, event_fingerprint, event_counts_json)
     VALUES (NULL, 'restore', ?, ?, 'established', ?, ?)`,
    nowUtc,
    SCORING_VERSION,
    await datasetFingerprint(db),
    JSON.stringify(await eventCounts(db)),
  );
}

/**
 * Schema 9 data step (spec R1.1, M2). The schema-8 migration is attributed to the current data
 * only when it ran in this same `migrate` call (`fromVersion` < 8): the whole migration is one
 * transaction, so the data here is exactly the data it labelled. An installation that was already
 * at schema 8 may have added, restored or replaced data since, so its notice has attribution
 * `unknown`. No notice when the migration labelled nothing or its event was wiped.
 */
export async function recordMigrationNotice(db: Db, fromVersion: number): Promise<void> {
  const event = await db.getFirstAsync<{ occurred_at_utc: string; scoring_version: string; counts_json: string }>(
    'SELECT occurred_at_utc, scoring_version, counts_json FROM migration_events WHERE kind = ?',
    PROVENANCE_MIGRATION_KIND,
  );
  if (!event) return;
  let labelled = 0;
  try {
    const counts = JSON.parse(event.counts_json) as { unknown?: unknown };
    labelled = typeof counts.unknown === 'number' ? counts.unknown : 0;
  } catch {
    labelled = 0;
  }
  if (labelled <= 0) return;
  const established = fromVersion < 8;
  await db.runAsync(
    `INSERT OR IGNORE INTO integrity_notices (event_key, kind, occurred_at_utc, scoring_version, attribution, event_fingerprint, event_counts_json)
     VALUES (?, 'migration', ?, ?, ?, ?, ?)`,
    MIGRATION_NOTICE_KEY,
    event.occurred_at_utc,
    event.scoring_version,
    established ? 'established' : 'unknown',
    established ? await datasetFingerprint(db) : null,
    established ? JSON.stringify(await eventCounts(db)) : null,
  );
}

/**
 * Writes a computed summary to exactly the notice it was computed for (spec R1.2). An UPDATE keyed
 * by an id that is never reused: a notice removed by delete-all or a restore is never resurrected,
 * and a stale computation never touches a newer notice. Returns the number of rows changed.
 */
export async function writeNoticeSummary(db: Db, id: number, summary: unknown, nowUtc: string): Promise<number> {
  const r = await db.runAsync(
    'UPDATE integrity_notices SET summary_json = ?, computed_at_utc = ? WHERE id = ? AND summary_json IS NULL',
    JSON.stringify(summary),
    nowUtc,
    id,
  );
  return r.changes;
}
