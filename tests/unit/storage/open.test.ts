/** Isolate the singleton for each simulated cold start. No user database is opened. */
const mockDb = {
  getFirstAsync: jest.fn(),
  execAsync: jest.fn(),
  closeAsync: jest.fn(),
};
const mockOpen = jest.fn();
const mockRead = jest.fn();
const mockWrite = jest.fn();
const mockRandom = jest.fn();
const mockMigrate = jest.fn();
const fixture = 'af'.repeat(32);

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: mockOpen }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: mockRead, setItemAsync: mockWrite, WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
}));
jest.mock('expo-crypto', () => ({ getRandomBytesAsync: mockRandom }));
jest.mock('@/services/database/migrations', () => ({ migrate: mockMigrate }));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

let getDb: typeof import('@/services/database/db').getDb;

beforeEach(() => {
  jest.resetModules();
  jest.resetAllMocks();
  mockOpen.mockResolvedValue(mockDb);
  mockDb.closeAsync.mockResolvedValue(undefined);
  mockDb.getFirstAsync.mockImplementation(async (sql: string) =>
    sql === 'PRAGMA cipher_version' ? { cipher_version: '4.x' } : { n: 0 },
  );
  mockRead.mockResolvedValue(null);
  mockRandom.mockResolvedValue(new Uint8Array(32).fill(175));
  ({ getDb } = jest.requireActual<typeof import('@/services/database/db')>('@/services/database/db'));
});

it('coalesces concurrent opens and commits a fresh key only after the schema read', async () => {
  await Promise.all([getDb(), getDb()]);
  expect(mockOpen).toHaveBeenCalledTimes(1);
  expect(mockOpen).toHaveBeenCalledWith('mindindex.db', { useNewConnection: true });
  expect(mockRandom).toHaveBeenCalledWith(32);
  expect(mockDb.execAsync).toHaveBeenNthCalledWith(1, `PRAGMA key = "x'${fixture}'";`);
  expect(mockDb.getFirstAsync).toHaveBeenNthCalledWith(2, 'SELECT count(*) AS n FROM sqlite_master');
  expect(mockWrite).toHaveBeenCalledWith('mindindex.db.key.v1', fixture, { keychainAccessible: 6 });
  expect(mockDb.getFirstAsync.mock.invocationCallOrder[1]!).toBeLessThan(mockWrite.mock.invocationCallOrder[0]!);
  expect(mockWrite.mock.invocationCallOrder[0]!).toBeLessThan(mockMigrate.mock.invocationCallOrder[0]!);
  expect(mockMigrate).toHaveBeenCalledTimes(1);
});

it('keeps an existing key and never rotates on open', async () => {
  mockRead.mockResolvedValue(fixture);
  await getDb();
  expect(mockRandom).not.toHaveBeenCalled();
  expect(mockWrite).not.toHaveBeenCalled();
  expect(mockMigrate).toHaveBeenCalled();
});

it.each([null, { cipher_version: '  ' }])('rejects missing SQLCipher before asking for secrets (%p)', async (version) => {
  mockDb.getFirstAsync.mockResolvedValueOnce(version);
  await expect(getDb()).rejects.toThrow('Local storage unavailable');
  expect(mockRead).not.toHaveBeenCalled();
  expect(mockDb.execAsync).not.toHaveBeenCalled();
  expect(mockMigrate).not.toHaveBeenCalled();
  expect(mockDb.closeAsync).toHaveBeenCalledTimes(1);
  await getDb();
  expect(mockOpen).toHaveBeenCalledTimes(2);
});

it.each(['', '00', 'gg'.repeat(32)])('stops on malformed SecureStore material (%p)', async (bad) => {
  mockRead.mockResolvedValue(bad);
  await expect(getDb()).rejects.toThrow('Local storage unavailable');
  expect(mockDb.execAsync).not.toHaveBeenCalled();
  expect(mockWrite).not.toHaveBeenCalled();
});

it.each([null, fixture])('leaves the key and schema untouched when an existing file cannot be read (%p)', async (stored) => {
  mockRead.mockResolvedValue(stored);
  mockDb.getFirstAsync.mockResolvedValueOnce({ cipher_version: '4.x' }).mockRejectedValueOnce(new Error('unreadable file'));
  await expect(getDb()).rejects.toThrow('Local storage unavailable');
  expect(mockWrite).not.toHaveBeenCalled();
  expect(mockDb.execAsync).toHaveBeenCalledTimes(1);
  expect(mockMigrate).not.toHaveBeenCalled();
  expect(mockDb.closeAsync).toHaveBeenCalledTimes(1);
});

it('does not migrate when storage of the generated key fails', async () => {
  mockWrite.mockRejectedValueOnce(new Error('unavailable'));
  await expect(getDb()).rejects.toThrow('Local storage unavailable');
  expect(mockMigrate).not.toHaveBeenCalled();
  expect(mockDb.closeAsync).toHaveBeenCalledTimes(1);
});

it('redacts a native error containing SQL, even if close fails', async () => {
  mockDb.execAsync.mockRejectedValueOnce(new Error('failed SQL ' + fixture));
  mockDb.closeAsync.mockRejectedValueOnce(new Error('close ' + fixture));
  await expect(getDb()).rejects.toEqual(new Error('Local storage unavailable'));
  expect(mockWrite).not.toHaveBeenCalled();
  expect(mockMigrate).not.toHaveBeenCalled();
});
