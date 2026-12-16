// Negative tests for the Codex → Claude bridge (scripts/agents/claude-bridge-mcp.mjs).
// Run with: npm run test:security   (node --test, no dependencies)
//
// A fake `claude` executable records the argv it receives. The real CLI is never started, no
// credentials are read and nothing leaves the machine. Tests marked `todo` describe the secure
// behaviour for a confirmed finding (docs/SECURITY_AUDIT.md F-01, F-02): node:test reports them
// as TODO and does not fail the run. Remove `todo` once production code is fixed.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const BRIDGE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'agents', 'claude-bridge-mcp.mjs');

/** Calls ask_claude once with `args` and returns the argv the (fake) CLI received. */
async function argvFor(args) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'mindex-bridge-sec-'));
  try {
    const bin = path.join(home, 'bin');
    fs.mkdirSync(bin);
    const record = path.join(home, 'argv.json');
    const fake = path.join(bin, 'claude');
    // The fake CLI is a Node script so argv is captured exactly, one element per argument.
    fs.writeFileSync(
      fake,
      `#!${process.execPath}\n` +
        `require('fs').writeFileSync(${JSON.stringify(record)}, JSON.stringify(process.argv.slice(2)));\n` +
        `process.stdout.write(JSON.stringify({ result: 'ok', session_id: 'fake', is_error: false }));\n`,
    );
    fs.chmodSync(fake, 0o755);
    const child = spawn(process.execPath, [BRIDGE], {
      env: { PATH: '/usr/bin:/bin', HOME: home, CLAUDE_BIN: fake },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', (d) => (stderr += d));
    let timer;
    const reply = new Promise((resolve, reject) => {
      let buf = '';
      child.stdout.on('data', (d) => {
        buf += d;
        for (const line of buf.split('\n')) {
          try {
            const msg = JSON.parse(line);
            if (msg.id === 2) resolve(msg);
          } catch {
            /* partial line */
          }
        }
      });
      timer = setTimeout(() => reject(new Error(`no reply; stderr: ${stderr}`)), 10_000);
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'ask_claude', arguments: args } }) + '\n');
    const msg = await reply.finally(() => clearTimeout(timer));
    child.kill();
    const argv = fs.existsSync(record) ? JSON.parse(fs.readFileSync(record, 'utf8')) : null;
    return { msg, argv };
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

const valueAfter = (argv, flag) => argv[argv.indexOf(flag) + 1];

test('no shell is involved: metacharacters in the prompt stay one literal argument', async () => {
  const prompt = 'review $(touch /tmp/pwned) `id`; rm -rf ~ && echo';
  const { argv } = await argvFor({ prompt });
  assert.equal(valueAfter(argv, '-p'), prompt);
});

test('read-only by default: no permission mode and no write or unrestricted shell tools', async () => {
  const { argv } = await argvFor({ prompt: 'hi' });
  assert.ok(!argv.includes('--permission-mode'));
  assert.ok(!argv.includes('--dangerously-skip-permissions'));
  const tools = argv.slice(argv.indexOf('--allowedTools') + 1);
  for (const forbidden of ['Write', 'Edit', 'Bash', 'Bash(*)', 'NotebookEdit', 'WebFetch']) {
    assert.ok(!tools.includes(forbidden), `${forbidden} must not be allowed`);
  }
});

test('rejects a call without a prompt and never starts the CLI', async () => {
  const { msg, argv } = await argvFor({ prompt: '   ' });
  assert.equal(msg.result.isError, true);
  assert.equal(argv, null);
});

// F-01. The CLI declares `-r, --resume [value]` (optional value, `claude --help`). A session_id
// that starts with "-" is therefore not consumed as the value and can be parsed as a new flag.
test('F-01: rejects a session_id that is not a session UUID', { todo: 'F-01 open: session_id is passed unvalidated' }, async () => {
  const { msg, argv } = await argvFor({ prompt: 'hi', session_id: '--permission-mode=bypassPermissions' });
  assert.equal(msg.result.isError, true);
  assert.equal(argv, null);
});

test('F-01: rejects a model value that looks like a flag', { todo: 'F-01 open: model is passed unvalidated' }, async () => {
  const { msg, argv } = await argvFor({ prompt: 'hi', model: '--dangerously-skip-permissions' });
  assert.equal(msg.result.isError, true);
  assert.equal(argv, null);
});

test('F-01: a prompt that starts with "--" is not parsed as a CLI flag', { todo: 'F-01 open: prompt is a positional argv element' }, async () => {
  const { argv } = await argvFor({ prompt: '--dangerously-skip-permissions' });
  // Secure forms: the prompt is sent on stdin, or it follows an explicit "--" end-of-options marker.
  const i = argv.indexOf('--dangerously-skip-permissions');
  assert.ok(i === -1 || argv.slice(0, i).includes('--'));
});

// F-02. With allow_edits the CLI may write files (acceptEdits) and still run `npm test` /
// `npm run check`, which execute repository code: write + execute is arbitrary code execution.
test('F-02: allow_edits does not combine file writes with commands that execute repo code', { todo: 'F-02 open' }, async () => {
  const { argv } = await argvFor({ prompt: 'hi', allow_edits: true });
  const tools = argv.slice(argv.indexOf('--allowedTools') + 1);
  const executes = tools.filter((t) => /^Bash\(npm (test|run )/.test(t));
  assert.ok(!(argv.includes('acceptEdits') && executes.length > 0), `acceptEdits together with ${executes.join(', ')}`);
});

test('evidence for F-01/F-02 (records current behaviour, always passes)', async (t) => {
  const injected = await argvFor({ prompt: 'hi', session_id: '--permission-mode=bypassPermissions', model: '-x' });
  t.diagnostic(`session_id reaches argv as: ${JSON.stringify(injected.argv.slice(injected.argv.indexOf('--resume')))}`);
  const edits = await argvFor({ prompt: 'hi', allow_edits: true });
  t.diagnostic(`allow_edits argv tail: ${JSON.stringify(edits.argv.slice(edits.argv.indexOf('--allowedTools')))}`);
  assert.ok(Array.isArray(injected.argv));
});
