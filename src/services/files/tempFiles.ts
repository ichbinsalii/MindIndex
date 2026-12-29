import { Directory, File, Paths } from 'expo-file-system';

/**
 * Unencrypted files the app itself puts in its cache to hand to the share sheet (H-06, TMP-1).
 * Each share deletes its file in `finally`; if the process is killed while the share sheet is open,
 * the file stays until the OS clears the cache. `removeStaleTempFiles` removes those leftovers at
 * the next start. It only touches names this module produces, plus the PDFs expo-print writes to
 * `<cache>/Print/` (random names, used only by the report), never user files or picked backups.
 */
export const exportFileName = (localDate: string) => `mindindex-export-${localDate}.json`;
export const timingFileName = (localDate: string) => `mindindex-timing-${localDate}.json`;
export const reportFileName = (localDate: string) => `mindindex-report-${localDate}.pdf`;

const SHARED = /^mindindex-((?:export|timing)-\d{4}-\d{2}-\d{2}\.json|report-\d{4}-\d{2}-\d{2}\.pdf)$/;
const PRINTED = /^[^/]+\.pdf$/i;

/** Native only; call once per process start, before any share can run. Returns how many files went. */
export function removeStaleTempFiles(): number {
  let removed = 0;
  const sweep = (dir: Directory, matches: (name: string) => boolean) => {
    try {
      if (!dir.exists) return;
      for (const entry of dir.list()) {
        if (!(entry instanceof File) || !matches(entry.name)) continue;
        try {
          entry.delete();
          removed += 1;
        } catch {
          // A file that cannot be deleted now is retried at the next start.
        }
      }
    } catch {
      // Cleanup must never block the app from starting.
    }
  };
  sweep(new Directory(Paths.cache), (name) => SHARED.test(name));
  sweep(new Directory(Paths.cache, 'Print'), (name) => PRINTED.test(name));
  return removed;
}
