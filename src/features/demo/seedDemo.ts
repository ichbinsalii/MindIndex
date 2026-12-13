import { lifestyleRepo, sessionsRepo } from '@/services/database/repositories';
import { todayLocal } from '@/utils/time';

import { generateDemo } from './generateDemo';

/** (Re)builds the demo dataset anchored at today. Real data is never touched. */
export async function seedDemo(): Promise<void> {
  await sessionsRepo.deleteDemo();
  const { sessions, logs } = generateDemo(todayLocal());
  for (const s of sessions) await sessionsRepo.save(s);
  for (const l of logs) await lifestyleRepo.upsert(l);
}
