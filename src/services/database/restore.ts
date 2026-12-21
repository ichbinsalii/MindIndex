import { restoreDataProblem, type RestoreData } from '@/features/backup/parseExport';

import { getDb } from './db';
import { recordRestoreNotice } from './integrity';
import {
  consistencyLabel,
  writeBaselineEvent,
  writeExperiment,
  writeExperimentDay,
  writeLog,
  writeProfile,
  writeQuestion,
  writeRunCheck,
  writeSession,
} from './repositories';
import { serializeWrite } from './writeQueue';

/** An imported id is already used by a demo record. Nothing was changed. */
export class RestoreConflictError extends Error {}

/**
 * A session to restore is structurally invalid or its stored outcome does not follow from its
 * trials (P0-4 §4). Checked again here, before the replacing transaction, whatever produced the
 * data. Nothing was changed.
 */
export class RestoreRejectedError extends Error {}

export interface CurrentDataSummary {
  sessions: number;
  logDays: number;
  experiments: number;
}

/** What a restore would replace: personal rows only. */
export async function currentDataSummary(): Promise<CurrentDataSummary> {
  const db = await getDb();
  const count = async (sql: string) => (await db.getFirstAsync<{ n: number }>(sql))?.n ?? 0;
  return {
    sessions: await count('SELECT COUNT(*) AS n FROM assessment_sessions WHERE is_demo = 0'),
    logDays: await count('SELECT COUNT(*) AS n FROM lifestyle_logs WHERE is_demo = 0'),
    experiments: await count('SELECT COUNT(*) AS n FROM personal_experiments WHERE is_demo = 0'),
  };
}

async function demoIds(table: 'assessment_sessions' | 'personal_experiments' | 'run_checks', column: 'id' | 'battery_id') {
  const db = await getDb();
  const rows = await db.getAllAsync<{ v: string }>(`SELECT ${column} AS v FROM ${table} WHERE is_demo = 1`);
  return new Set(rows.map((r) => r.v));
}

/**
 * Replace-all restore of validated export data (docs/SYNC_DESIGN.md). One transaction: either
 * every personal record is replaced or nothing changes. Demo records and consent records are left
 * as they are. Scores are not stored; they are recomputed from the restored sessions.
 * The demo-id check and the replacement run as one queued write (writeQueue.ts), so a demo
 * reseed or any other write cannot slip in between them or into the transaction.
 */
export async function restoreFromExport(data: RestoreData, nowUtc: string = new Date().toISOString()): Promise<void> {
  await serializeWrite(async () => {
    const [demoSessions, demoExperiments, demoChecks] = await Promise.all([
      demoIds('assessment_sessions', 'id'),
      demoIds('personal_experiments', 'id'),
      demoIds('run_checks', 'battery_id'),
    ]);
    if (
      data.sessions.some((s) => demoSessions.has(s.id)) ||
      data.experiments.some((e) => demoExperiments.has(e.id)) ||
      data.runChecks.some((c) => demoChecks.has(c.batteryId))
    ) {
      throw new RestoreConflictError();
    }

    // Demo isolation (protocol §1): a restore never writes a demo record. parseExport already
    // refuses them; a caller that reaches restore directly with `isDemo` other than false is
    // refused too, so no record can obtain the demo exemption from consistency.
    const records: readonly { isDemo: boolean }[] = [...data.sessions, ...data.lifestyleLogs, ...data.experiments, ...data.runChecks];
    if (records.some((r) => r.isDemo !== false)) throw new RestoreRejectedError();
    // The fields consistency does not cover (question id, timestamps, local hour, offset, device;
    // F-05, F-06) are re-checked with the same rules parseExport applies.
    if (restoreDataProblem(data) !== null) throw new RestoreRejectedError();

    // Labels are decided here, never taken from the data (protocol §4): every restored session is
    // `restored`, with its consistency recomputed on this device. Any inconsistent or malformed
    // session rejects the whole restore before the transaction, so existing records are untouched.
    const sessions = data.sessions.map((s) => ({ ...s, provenance: 'restored' as const, ...consistencyLabel(s) }));
    if (sessions.some((s) => s.consistency === 'inconsistent' || s.consistencyReason === 'malformed')) {
      throw new RestoreRejectedError();
    }

    const db = await getDb();
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        DELETE FROM assessment_trials WHERE session_id IN (SELECT id FROM assessment_sessions WHERE is_demo = 0);
        DELETE FROM assessment_sessions WHERE is_demo = 0;
        DELETE FROM lifestyle_logs WHERE is_demo = 0;
        DELETE FROM baseline_events;
        DELETE FROM experiment_days WHERE experiment_id IN (SELECT id FROM personal_experiments WHERE is_demo = 0);
        DELETE FROM personal_experiments WHERE is_demo = 0;
        DELETE FROM run_checks WHERE is_demo = 0;
        DELETE FROM research_question;
        DELETE FROM user_profile;
      `);
      for (const s of sessions) await writeSession(db, s);
      // Parsed v1 and v2 records already have separate current and historical ratings.
      // Restore every field, including retired values, inside the replacement transaction.
      for (const l of data.lifestyleLogs) await writeLog(db, l);
      for (const e of data.baselineEvents) await writeBaselineEvent(db, e);
      for (const e of data.experiments) await writeExperiment(db, e);
      for (const d of data.experimentDays) await writeExperimentDay(db, d.experimentId, d.date, d.adherence, d.updatedAtUtc);
      for (const c of data.runChecks) await writeRunCheck(db, c);
      await writeQuestion(db, data.researchQuestion);
      if (data.profile) await writeProfile(db, data.profile);
      // Integrity notice for the disclosure (D-060, spec R1.1): replaces the notices of the data
      // just replaced, with this dataset's fingerprint and counts, in the same transaction.
      await recordRestoreNotice(db, nowUtc);
    });
  });
}
