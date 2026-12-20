import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { migrate } from './migrations';
import { serializeWrite } from './writeQueue';

const DB_NAME = 'mindindex.db';
const KEY_NAME = 'mindindex.db.key.v1';

const KEY_OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

/** Verify the engine before sending it a key. Ordinary SQLite silently ignores PRAGMA key. */
async function unlock(db: SQLiteDatabase): Promise<void> {
  const engine = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
  if (!engine?.cipher_version?.trim()) throw new Error('SQLCipher unavailable');

  const existing = await SecureStore.getItemAsync(KEY_NAME, KEY_OPTIONS);
  const key = existing ?? Array.from(await Crypto.getRandomBytesAsync(32), (b) => b.toString(16).padStart(2, '0')).join('');
  if (!/^[\da-f]{64}$/i.test(key)) throw new Error('Invalid storage key');

  await db.execAsync(`PRAGMA key = "x'${key}'";`);
  // Setting a key alone cannot establish that it unlocks an existing file. Read the schema
  // before persisting a new key or allowing a migration. Never replace an unreadable database.
  const schema = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM sqlite_master');
  if (!schema || !Number.isSafeInteger(schema.n)) throw new Error('Unreadable storage');
  if (existing === null) await SecureStore.setItemAsync(KEY_NAME, key, KEY_OPTIONS);
}

let dbPromise: Promise<SQLiteDatabase> | null = null;

async function open(): Promise<SQLiteDatabase> {
  const native = Platform.OS !== 'web';
  let db: SQLiteDatabase | undefined;
  try {
    // Browser preview has no SecureStore. Keep that development path out of production.
    if (!native && !__DEV__) throw new Error('Local preview only');
    db = native ? await openDatabaseAsync(DB_NAME, { useNewConnection: true }) : await openDatabaseAsync(DB_NAME);
    if (native) await unlock(db);
    await db.execAsync('PRAGMA foreign_keys = ON;');
    if (native) await db.execAsync('PRAGMA journal_mode = WAL;');
    await migrate(db);
    return db;
  } catch {
    if (db) await db.closeAsync().catch(() => undefined);
    // The native exception may include SQL containing key material. Never forward or log it.
    throw new Error('Local storage unavailable');
  }
}

export function getDb(): Promise<SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = open().catch((e: unknown) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

/** The statements delete-all runs, in one transaction. Exported so tests run exactly this SQL. */
export const WIPE_ALL_SQL = `
        DELETE FROM assessment_trials;
        DELETE FROM assessment_sessions;
        DELETE FROM lifestyle_logs;
        DELETE FROM baseline_events;
        DELETE FROM experiment_days;
        DELETE FROM run_checks;
        DELETE FROM personal_experiments;
        DELETE FROM consent_records;
        DELETE FROM research_question;
        DELETE FROM user_profile;
        DELETE FROM migration_events;
        DELETE FROM integrity_notices;
      `;

/** Permanently removes every row of user data (keeps schema). Caller must confirm with the user. */
export async function wipeAllUserData(): Promise<void> {
  await serializeWrite(async () => {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      await db.execAsync(WIPE_ALL_SQL);
    });
    await db.execAsync('VACUUM;');
  });
}
