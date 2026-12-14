// Run with: npm run test:bridge  (node --test, no extra dependencies)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { childEnv, resolveClaudeBin } from './resolve-claude-bin.mjs';

const HOME = '/home/tester';
const LOCAL = '/home/tester/.local/bin/claude';
const only = (...files) => (f) => files.includes(f);

test('CLAUDE_BIN (absolute, executable) wins over PATH and fallbacks', () => {
  const r = resolveClaudeBin({
    env: { CLAUDE_BIN: '/opt/custom/claude', PATH: '/usr/bin' },
    home: HOME,
    isExecutable: only('/opt/custom/claude', '/usr/bin/claude', LOCAL),
  });
  assert.equal(r.bin, '/opt/custom/claude');
  assert.equal(r.source, 'CLAUDE_BIN');
});

test('CLAUDE_BIN with ~/ is expanded against the home directory', () => {
  const r = resolveClaudeBin({ env: { CLAUDE_BIN: '~/.local/bin/claude' }, home: HOME, isExecutable: only(LOCAL) });
  assert.equal(r.bin, LOCAL);
  assert.equal(r.source, 'CLAUDE_BIN');
});

test('a bare-name CLAUDE_BIN is looked up on PATH', () => {
  const r = resolveClaudeBin({
    env: { CLAUDE_BIN: 'claude-dev', PATH: '/a:/b' },
    home: HOME,
    isExecutable: only('/b/claude-dev'),
  });
  assert.equal(r.bin, '/b/claude-dev');
  assert.equal(r.source, 'CLAUDE_BIN');
});

test('claude on PATH is used before the per-user fallback', () => {
  const r = resolveClaudeBin({ env: { PATH: '/usr/bin:/opt/bin' }, home: HOME, isExecutable: only('/opt/bin/claude', LOCAL) });
  assert.equal(r.bin, '/opt/bin/claude');
  assert.equal(r.source, 'PATH');
});

test('minimal PATH without claude falls back to ~/.local/bin/claude (the "spawn claude ENOENT" case)', () => {
  const r = resolveClaudeBin({ env: { PATH: '/usr/bin:/bin' }, home: HOME, isExecutable: only(LOCAL) });
  assert.equal(r.bin, LOCAL);
  assert.equal(r.source, 'fallback');
});

test('a broken CLAUDE_BIN warns and still finds the CLI', () => {
  const r = resolveClaudeBin({ env: { CLAUDE_BIN: '/gone/claude', PATH: '/bin' }, home: HOME, isExecutable: only(LOCAL) });
  assert.equal(r.bin, LOCAL);
  assert.match(r.warning ?? '', /CLAUDE_BIN="\/gone\/claude"/);
});

test('nothing found: unresolved, lists every place tried', () => {
  const r = resolveClaudeBin({ env: { PATH: '/bin' }, home: HOME, isExecutable: () => false });
  assert.equal(r.bin, 'claude');
  assert.equal(r.source, 'unresolved');
  assert.ok(r.tried.includes(LOCAL));
});

test('childEnv fills USER/LOGNAME from the OS account when missing (Keychain login lookup)', () => {
  const env = childEnv({ PATH: '/bin' }, () => ({ username: 'tester' }));
  assert.equal(env.USER, 'tester');
  assert.equal(env.LOGNAME, 'tester');
  assert.equal(env.MINDEX_CALLED_BY, 'codex');
});

test('childEnv keeps USER/LOGNAME that are already set', () => {
  const env = childEnv({ USER: 'a', LOGNAME: 'b' }, () => ({ username: 'tester' }));
  assert.equal(env.USER, 'a');
  assert.equal(env.LOGNAME, 'b');
});

test('childEnv opts out of optional traffic without changing the parent environment', () => {
  const base = Object.freeze({ USER: 'a', LOGNAME: 'a', DISABLE_TELEMETRY: '' });
  const env = childEnv(base);
  assert.equal(env.DISABLE_TELEMETRY, '1');
  assert.equal(env.DISABLE_ERROR_REPORTING, '1');
  assert.equal(env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC, '1');
  assert.deepEqual(base, { USER: 'a', LOGNAME: 'a', DISABLE_TELEMETRY: '' });
});

/** Starts the bridge with a minimal PATH, no CLAUDE_BIN and a fake CLI in ~/.local/bin. */
async function callBridgeWithFakeCli(fakeJson) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-bridge-test-'));
  try {
    const bin = path.join(home, '.local', 'bin');
    fs.mkdirSync(bin, { recursive: true });
    const fake = path.join(bin, 'claude');
    fs.writeFileSync(fake, `#!/bin/sh
test "$DISABLE_TELEMETRY" = 1 || exit 71
test "$DISABLE_ERROR_REPORTING" = 1 || exit 72
test "$CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC" = 1 || exit 73
echo '${JSON.stringify(fakeJson)}'\n`);
    fs.chmodSync(fake, 0o755);

    const bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), 'claude-bridge-mcp.mjs');
    const child = spawn(process.execPath, [bridge], { env: { PATH: '/usr/bin:/bin', HOME: home }, stdio: ['pipe', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d) => (stderr += d));
    let timer;
    const reply = new Promise((resolve, reject) => {
      let buf = '';
      child.stdout.on('data', (d) => {
        buf += d;
        for (const line of buf.split('\n')) {
          if (!line.trim()) continue;
          try {
            const msg = JSON.parse(line);
            if (msg.id === 2) resolve(msg);
          } catch {
            /* partial line */
          }
        }
      });
      child.on('error', reject);
      timer = setTimeout(() => reject(new Error(`no reply; stderr: ${stderr}`)), 10_000);
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n');
    child.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'ask_claude', arguments: { prompt: 'ping' } } }) + '\n',
    );
    const msg = await reply.finally(() => clearTimeout(timer));
    child.kill();
    return { result: msg.result, stderr };
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

test('bridge end to end: minimal PATH, no CLAUDE_BIN, fake CLI in ~/.local/bin', async () => {
  const { result, stderr } = await callBridgeWithFakeCli({ result: 'pong', session_id: 'fake-1', is_error: false });
  assert.equal(result.isError, false);
  assert.match(result.content[0].text, /^pong/);
  assert.match(result.content[0].text, /fake-1/);
  assert.match(stderr, /using .*\.local\/bin\/claude \(fallback\)/);
});

test('bridge explains a signed-out CLI without touching credentials', async () => {
  const { result } = await callBridgeWithFakeCli({ result: 'Not logged in · Please run /login', is_error: true });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /not signed in/);
  assert.match(result.content[0].text, /\/login/);
});
