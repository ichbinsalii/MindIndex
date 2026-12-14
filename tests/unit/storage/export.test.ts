import { shareExport } from '@/services/database/exportFile';

const mockFile = {
  exists: false, uri: 'cache://fixture.json', create: jest.fn(), write: jest.fn(), delete: jest.fn(),
};
const mockShare = jest.fn();
jest.mock('expo-file-system', () => ({
  File: class { constructor() { return mockFile; } },
  Paths: { cache: 'cache://' },
}));
jest.mock('expo-sharing', () => ({ shareAsync: (...args: unknown[]) => mockShare(...args) }));
jest.mock('@/services/database/repositories', () => ({ exportAll: async () => ({ format: 'mindindex-export' }) }));

beforeEach(() => {
  jest.resetAllMocks();
  mockFile.exists = false;
  mockFile.create.mockImplementation(() => { mockFile.exists = true; });
  mockFile.delete.mockImplementation(() => { mockFile.exists = false; });
});

it.each(['create', 'write', 'share', 'done'])('cleans up the unencrypted temporary export after %s', async (stage) => {
  if (stage === 'create') mockFile.create.mockImplementationOnce(() => {
    mockFile.exists = true;
    throw new Error('partial');
  });
  if (stage === 'write') mockFile.write.mockRejectedValueOnce(new Error('partial'));
  if (stage === 'share') mockShare.mockRejectedValueOnce(new Error('cancel'));
  if (stage === 'done') await shareExport();
  else await expect(shareExport()).rejects.toThrow();
  expect(mockFile.delete).toHaveBeenCalledTimes(1);
  expect(mockFile.exists).toBe(false);
  expect(mockShare).toHaveBeenCalledTimes(stage === 'create' || stage === 'write' ? 0 : 1);
});
