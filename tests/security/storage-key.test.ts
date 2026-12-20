/**
 * Negative tests for the local encryption key path (src/services/database/db.ts).
 * Complements tests/unit/storage/open.test.ts. No real database or Keychain is touched.
 * `it.failing` marks a confirmed gap (docs/SECURITY_AUDIT.md F-08).
 */
const mockDb = {
  getFirstAsync: jest.fn(),
  execAsync: jest.fn(),
  closeAsync: jest.fn(),
  withTransactionAsync: jest.fn(async (fn: () => Promise<void>) => fn()),
};
const mockOpen = jest.fn();
const mockRead = jest.fn();
const mockWrite = jest.fn();
const mockDelete = jest.fn();
const mockRandom = jest.fn();
const mockMigrate = jest.fn();
const mockPlatform = { OS: 'ios' };

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: mockOpen }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: mockRead,
  setItemAsync: mockWrite,
  deleteItemAsync: mockDelete,
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
}));
jest.mock('expo-crypto', () => ({ getRandomBytesAsync: mockRandom }));
jest.mock('@/services/database/migrations', () => ({ migrate: mockMigrate }));
jest.mock('react-native', () => ({ Platform: mockPlatform }));

type DbModule = typeof import('@/services/database/db');
let mod: DbModule;
const devGlobal = globalThis as { __DEV__?: boolean };
const originalDev = devGlobal.__DEV__;

beforeEach(() => {
  jest.resetModules();
  jest.resetAllMocks();
  mockPlatform.OS = 'ios';
  devGlobal.__DEV__ = originalDev;
  mockOpen.mockResolvedValue(mockDb);
  mockDb.closeAsync.mockResolvedValue(undefined);
  mockDb.withTransactionAsync.mockImplementation(async (fn: () => Promise<void>) => fn());
  mockDb.getFirstAsync.mockImplementation(async (sql: string) =>
    sql === 'PRAGMA cipher_version' ? { cipher_version: '4.x' } : { n: 0 },
  );
  mockRead.mockResolvedValue(null);
  mockRandom.mockResolvedValue(new Uint8Array(32).fill(7));
  mod = jest.requireActual<DbModule>('@/services/database/db');
});
afterAll(() => {
  devGlobal.__DEV__ = originalDev;
});

describe('key material from SecureStore is never trusted blindly', () => {
  it.each([
    ['SQL injection after a valid key', `${'ab'.repeat(32)}'"; ATTACH DATABASE '/tmp/x' AS x; --`],
    ['quote breaking the PRAGMA', `${'ab'.repeat(31)}a"`],
    ['65 hex chars', 'a'.repeat(65)],
    ['63 hex chars', 'a'.repeat(63)],
    ['passphrase instead of raw key', 'correct horse battery staple'],
    ['newline-terminated key', `${'ab'.repeat(32)}\n`],
  ])('refuses %s and never sends it to SQLCipher', async (_label, bad) => {
    mockRead.mockResolvedValue(bad);
    await expect(mod.getDb()).rejects.toEqual(new Error('Local storage unavailable'));
    expect(mockDb.execAsync).not.toHaveBeenCalled();
    expect(mockWrite).not.toHaveBeenCalled();
    expect(mockMigrate).not.toHaveBeenCalled();
  });

  it('stores a newly generated key only as this-device, when-unlocked Keychain data', async () => {
    await mod.getDb();
    expect(mockRead).toHaveBeenCalledWith('mindindex.db.key.v1', { keychainAccessible: 6 });
    expect(mockWrite).toHaveBeenCalledWith('mindindex.db.key.v1', expect.stringMatching(/^[\da-f]{64}$/), { keychainAccessible: 6 });
  });

  it('uses 32 bytes from the platform CSPRNG (no Math.random)', async () => {
    const spy = jest.spyOn(Math, 'random');
    await mod.getDb();
    expect(mockRandom).toHaveBeenCalledWith(32);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('never includes key material in the thrown error, whatever the native layer says', async () => {
    const key = 'cd'.repeat(32);
    mockRead.mockResolvedValue(key);
    mockDb.getFirstAsync
      .mockResolvedValueOnce({ cipher_version: '4.x' })
      .mockRejectedValueOnce(new Error(`file is not a database (key ${key})`));
    const err = await mod.getDb().catch((e: unknown) => e as Error);
    expect(String(err)).not.toContain(key);
    expect(JSON.stringify(err)).not.toContain(key);
    expect((err as Error & { cause?: unknown }).cause).toBeUndefined();
  });
});

describe('platform gates', () => {
  it('refuses to open storage in a production web build', async () => {
    mockPlatform.OS = 'web';
    devGlobal.__DEV__ = false;
    await expect(mod.getDb()).rejects.toEqual(new Error('Local storage unavailable'));
    expect(mockOpen).not.toHaveBeenCalled();
  });

  it('does not open the web preview database with a Keychain key', async () => {
    mockPlatform.OS = 'web';
    devGlobal.__DEV__ = true;
    await mod.getDb();
    expect(mockRead).not.toHaveBeenCalled();
    expect(mockWrite).not.toHaveBeenCalled();
  });
});

describe('delete-all (F-08)', () => {
  it('clears every user table and vacuums', async () => {
    await mod.wipeAllUserData();
    const statements = mockDb.execAsync.mock.calls.map((c) => String(c[0])).join('\n');
    for (const table of [
      'assessment_trials', 'assessment_sessions', 'lifestyle_logs', 'baseline_events', 'experiment_days',
      'run_checks', 'personal_experiments', 'consent_records', 'research_question', 'user_profile',
      'migration_events',
    ]) {
      expect(statements).toContain(`DELETE FROM ${table};`);
    }
    expect(statements).toContain('VACUUM;');
  });

  it('covers every table any schema migration creates (no table can be added and missed)', async () => {
    const { MIGRATIONS } = jest.requireActual<{ MIGRATIONS: readonly string[] }>('@/services/database/migrations');
    const created = MIGRATIONS.flatMap((m) => [...m.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/g)].map((x) => x[1]!));
    expect(created).toContain('migration_events');
    await mod.wipeAllUserData();
    const statements = mockDb.execAsync.mock.calls.map((c) => String(c[0])).join('\n');
    for (const table of created) expect(statements).toContain(`DELETE FROM ${table};`);
  });

  // F-08 resolved by correcting the documents (Phase 5, P0-3 (a)): delete-all keeps the key and
  // the encrypted file. Removing or rotating the key is a separate reviewed design (audit P1-7).
  // If this behaviour changes, docs/PRIVACY.md §6 and the release privacy policies change with it.
  it('F-08: keeps the existing database key; it is neither deleted, replaced nor rotated', async () => {
    const existing = 'ab'.repeat(32);
    mockRead.mockResolvedValue(existing);
    await mod.wipeAllUserData();
    expect(mockDelete).not.toHaveBeenCalled();
    expect(mockWrite).not.toHaveBeenCalled();
    const statements = mockDb.execAsync.mock.calls.map((c) => String(c[0])).join('\n');
    expect(statements).toContain(`PRAGMA key = "x'${existing}'";`);
    expect(statements).not.toMatch(/PRAGMA\s+rekey/i);
    expect(mockDb.closeAsync).not.toHaveBeenCalled();
  });
});
