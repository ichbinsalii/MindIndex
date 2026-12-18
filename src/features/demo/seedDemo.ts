import { replaceDemoData } from '@/services/database/demo';
import { toLocalDate, utcOffsetMinutes } from '@/utils/time';

import { DEMO_EXPERIMENT_ID, generateDemo } from './generateDemo';

/**
 * (Re)builds the demo dataset anchored at today, in one transaction. Real data is never touched.
 * Timestamps use the device's current offset and nothing later than now is written.
 */
export async function seedDemo(now: Date = new Date()): Promise<void> {
  const { sessions, logs, experiment, experimentDays } = generateDemo(toLocalDate(now), undefined, {
    nowUtc: now.toISOString(),
    utcOffsetMin: utcOffsetMinutes(now),
  });
  await replaceDemoData({
    sessions,
    logs,
    experiments: experiment ? [experiment] : [],
    experimentDays: experimentDays.map((d) => ({ experimentId: DEMO_EXPERIMENT_ID, ...d })),
  });
}
