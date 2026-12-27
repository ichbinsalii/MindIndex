import { shareJson } from '@/services/files/shareJson';
import { exportFileName } from '@/services/files/tempFiles';
import { todayLocal } from '@/utils/time';

import { exportAll } from './repositories';

/** Opens the system share sheet with the user's full export. */
export async function shareExport(): Promise<void> {
  const data = await exportAll();
  const json = JSON.stringify({ exportedAtUtc: new Date().toISOString(), ...data }, null, 2);
  // Local date, like the PDF report: just after midnight the UTC date would still be yesterday.
  await shareJson(exportFileName(todayLocal()), json);
}
