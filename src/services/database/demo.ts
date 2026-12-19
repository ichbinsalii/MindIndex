import type { TrialRecord } from '@/core/assessment-engine/types';
import type { Adherence, ExperimentRecord } from '@/core/experiments';
import type { LifestyleLog } from '@/types/lifestyle';

import { getDb } from './db';
import {
  DELETE_DEMO_SQL,
  writeExperiment,
  writeExperimentDay,
  writeLog,
  writeSession,
  type StoredSession,
} from './repositories';
import { serializeWrite } from './writeQueue';

export interface DemoRecords {
  sessions: readonly (StoredSession & { trials: TrialRecord[] })[];
  logs: readonly LifestyleLog[];
  experiments: readonly ExperimentRecord[];
  experimentDays: readonly { experimentId: string; date: string; adherence: Adherence; updatedAtUtc: string }[];
}

/** A record meant for the demo set is not flagged as demo, or an experiment day has no demo experiment. */
export class DemoIsolationError extends Error {}

function assertDemoOnly(data: DemoRecords): void {
  const experimentIds = new Set(data.experiments.map((e) => e.id));
  if (
    data.sessions.some((s) => s.isDemo !== true) ||
    data.logs.some((l) => l.isDemo !== true) ||
    data.experiments.some((e) => e.isDemo !== true) ||
    data.experimentDays.some((d) => !experimentIds.has(d.experimentId))
  ) {
    throw new DemoIsolationError('Demo records must all be flagged isDemo');
  }
}

/**
 * Replaces the demo dataset in one queued transaction (writeQueue.ts): either the old demo rows are gone and every new
 * one is written, or nothing changes. Personal rows are never written; only their ids are read,
 * to refuse a collision. Whole-record log
 * writes keep retired fields and historical ratings exactly as given (null in the demo).
 */
export async function replaceDemoData(data: DemoRecords): Promise<void> {
  assertDemoOnly(data);
  await serializeWrite(async () => {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      // INSERT OR REPLACE must never overwrite a personal row that happens to share a demo id.
      const ids = async (sql: string) => new Set((await db.getAllAsync<{ id: string }>(sql)).map((r) => r.id));
      const sessionIds = await ids('SELECT id FROM assessment_sessions WHERE is_demo = 0');
      const experimentIds = await ids('SELECT id FROM personal_experiments WHERE is_demo = 0');
      if (data.sessions.some((s) => sessionIds.has(s.id)) || data.experiments.some((e) => experimentIds.has(e.id))) {
        throw new DemoIsolationError('A demo id is already used by a personal record');
      }
      await db.execAsync(DELETE_DEMO_SQL);
      for (const s of data.sessions) await writeSession(db, s);
      for (const l of data.logs) await writeLog(db, l);
      for (const e of data.experiments) await writeExperiment(db, e);
      for (const d of data.experimentDays) await writeExperimentDay(db, d.experimentId, d.date, d.adherence, d.updatedAtUtc);
    });
  });
}
