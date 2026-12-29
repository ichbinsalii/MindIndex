/**
 * Writes and reads records of the habit plans of earlier versions, which the app itself only lists
 * and carries through export and restore (D-073). Uses the database of the calling test.
 */
import type { Adherence, ExperimentRecord } from '@/core/experiments';
import { getDb } from '@/services/database/db';
import { experimentsRepo, writeExperiment, writeExperimentDay } from '@/services/database/repositories';
import { serializeWrite } from '@/services/database/writeQueue';

export const storedPlans = {
  create: (e: ExperimentRecord) => serializeWrite(async () => writeExperiment(await getDb(), e)),
  setDay: (id: string, date: string, adherence: Adherence, atUtc: string) =>
    serializeWrite(async () => writeExperimentDay(await getDb(), id, date, adherence, atUtc)),
  get: async (id: string, isDemo: boolean) =>
    (await experimentsRepo.list({ isDemo })).find((e) => e.id === id) ?? null,
  days: async (id: string, isDemo: boolean) => (await getDb()).getAllAsync<{ date: string; adherence: Adherence }>(
    `SELECT d.local_date AS date, d.adherence FROM experiment_days d JOIN personal_experiments e ON e.id = d.experiment_id
     WHERE d.experiment_id = ? AND e.is_demo = ? ORDER BY d.local_date`,
    id, isDemo ? 1 : 0,
  ),
};
