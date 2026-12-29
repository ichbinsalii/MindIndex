import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

/**
 * Writes JSON to a temporary file and opens the system share sheet.
 * The temp file is deleted afterwards so no extra unencrypted copy lingers in the cache; its name must
 * be one that `removeStaleTempFiles` knows. Web (dev preview): triggers a browser download instead.
 */
export async function shareJson(name: string, json: string): Promise<void> {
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
