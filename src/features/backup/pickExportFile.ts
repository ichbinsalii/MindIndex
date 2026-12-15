import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { MAX_IMPORT_BYTES } from './parseExport';

export class FileTooLargeError extends Error {}

/** Opens the system file picker and reads the chosen file as text. null when cancelled. */
export async function pickExportFile(): Promise<{ name: string; text: string } | null> {
  if (Platform.OS === 'web') return pickOnWeb();
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
  if (picked.canceled) return null;
  const file = picked.result;
  // Check the size before reading, so a huge file never lands in memory.
  if ((file.size ?? 0) > MAX_IMPORT_BYTES) throw new FileTooLargeError();
  return { name: file.name, text: await file.text() };
}

function pickOnWeb(): Promise<{ name: string; text: string } | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      if (f.size > MAX_IMPORT_BYTES) return reject(new FileTooLargeError());
      f.text().then((text) => resolve({ name: f.name, text }), reject);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}
