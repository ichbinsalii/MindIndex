import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { exportFileName } from '@/services/files/tempFiles';
import { todayLocal } from '@/utils/time';

import { exportAll } from './repositories';

/**
 * Writes the user's full export to a temporary file and opens the system share sheet.
 * The temp file is deleted afterwards so no extra unencrypted copy lingers in the cache.
 * Web (dev preview): triggers a browser download instead.
 */
export async function shareExport(): Promise<void> {
  const data = await exportAll();
  const json = JSON.stringify({ exportedAtUtc: new Date().toISOString(), ...data }, null, 2);
  // Local date, like the PDF report: just after midnight the UTC date would still be yesterday.
  const name = exportFileName(todayLocal());
  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
    } finally {
      URL.revokeObjectURL(url);
    }
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  try {
    file.create();
    await file.write(json);
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: name, UTI: 'public.json' });
  } finally {
    if (file.exists) file.delete();
  }
}
