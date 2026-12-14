import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { migrate } from './migrations';

const DB_NAME = 'mindindex.db';
const KEY_NAME = 'mindindex.db.key.v1';

/**
 * Local encrypted database.
 *
 * Native: SQLCipher (enabled via the expo-sqlite config plugin) with a random 256-bit key
 * kept in the iOS Keychain / Android Keystore through expo-secure-store
 * (WHEN_UNLOCKED_THIS_DEVICE_ONLY → not included in backups, not migrated to other devices).
 *
 * Web: SecureStore is unavailable, so the web build (development preview only) is NOT
 * encrypted. See docs/KNOWN_ISSUES.md.
 */
async function getOrCreateKey(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const opts = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
  const existing = await SecureStore.getItemAsync(KEY_NAME, opts);
  if (existing) return existing;
  const bytes = await Crypto.getRandomBytesAsync(32);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY_NAME, hex, opts);
  return hex;
}

let dbPromise: Promise<SQLiteDatabase> | null = null;

async function open(): Promise<SQLiteDatabase> {
  const key = await getOrCreateKey();
  const db = await openDatabaseAsync(DB_NAME);
  if (key) {
    // Must be the first statement on the connection. Key is hex → raw key syntax, no quoting issues.
    await db.execAsync(`PRAGMA key = "x'${key}'";`);
  }
  await db.execAsync('PRAGMA foreign_keys = ON;');
  if (Platform.OS !== 'web') await db.execAsync('PRAGMA journal_mode = WAL;');
  await migrate(db);
  return db;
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

/** Permanently removes every row of user data (keeps schema). Caller must confirm with the user. */
export async function wipeAllUserData(): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM assessment_trials;
      DELETE FROM assessment_sessions;
      DELETE FROM lifestyle_logs;
      DELETE FROM baseline_events;
      DELETE FROM experiment_days;
      DELETE FROM run_checks;
      DELETE FROM personal_experiments;
      DELETE FROM consent_records;
      DELETE FROM user_profile;
    `);
  });
  await db.execAsync('VACUUM;');
}
