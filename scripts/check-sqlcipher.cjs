// macOS integration probe. Runs exclusively in a fresh temporary directory.
const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync, readFileSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { randomBytes } = require('node:crypto');
const assert = require('node:assert/strict');
const { migrate, SCHEMA_VERSION } = require('../src/services/database/migrations.ts');

async function run() {
  if (process.platform !== 'darwin') throw new Error('This probe uses macOS CommonCrypto.');
  const vendor = resolve('node_modules/expo-sqlite/vendor/sqlcipher');
  const dir = mkdtempSync(join(tmpdir(), 'mindindex-fixture-'));
  try {
    execFileSync('clang', [
      '-DHAVE_USLEEP=1', '-DSQLITE_ENABLE_LOCKING_STYLE=0', '-DSQLITE_TEMP_STORE=2',
      '-DSQLITE_HAS_CODEC=1', '-DSQLCIPHER_CRYPTO_CC', '-DSQLITE_EXTRA_INIT=sqlcipher_extra_init',
      '-DSQLITE_EXTRA_SHUTDOWN=sqlcipher_extra_shutdown', '-DNDEBUG', '-I', vendor,
      join(vendor, 'sqlite3.c'), resolve('tests/native/cipher.c'), '-framework', 'Security',
      '-framework', 'CoreFoundation', '-o', join(dir, 'check'),
    ]);
    const sql = [];
    await migrate({
      getFirstAsync: async () => ({ user_version: 0 }),
      withTransactionAsync: async (fn) => fn(),
      execAsync: async (statement) => sql.push(statement),
    });
    assert.equal(SCHEMA_VERSION, 5, 'Update the upgrade fixture for the new schema');
    assert.equal(sql.length, 6);
    writeFileSync(join(dir, 'earlier.sql'), [sql[0], sql[1], 'PRAGMA user_version = 2;'].join('\n'));
    const upgrade = [];
    await migrate({
      getFirstAsync: async () => ({ user_version: 2 }),
      withTransactionAsync: async (fn) => { upgrade.push('BEGIN;'); await fn(); upgrade.push('COMMIT;'); },
      execAsync: async (statement) => upgrade.push(statement + ';'),
    });
    writeFileSync(join(dir, 'upgrade.sql'), upgrade.join('\n'));
    const out = execFileSync(join(dir, 'check'), [], {
      cwd: dir, input: randomBytes(32).toString('hex'), encoding: 'utf8',
    });
    const file = readFileSync(join(dir, 'fixture.db'));
    assert.ok(file.length > 512);
    assert.ok(!file.includes('SQLite format 3') && !file.includes('synthetic-record'));
    console.log(out.trim(), 'Header and fixture text checks passed.');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
run().catch(() => {
  // Never print child process arguments, SQL or key bytes.
  console.error('SQLCipher integration probe failed. Check the compiler output and fixture stage.');
  process.exitCode = 1;
});
