// Negative tests for the Codex → Claude bridge (scripts/agents/claude-bridge-mcp.mjs).
// Run with: npm run test:security   (node --test, no dependencies)
//
// A fake `claude` executable records the argv it receives. The real CLI is never started, no
// credentials are read and nothing leaves the machine. Regression tests for the fixed findings
// F-01 and F-02 in docs/SECURITY_AUDIT.md.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { cliArgs, toolsFor, validateInput } from '../../scripts/agents/claude-bridge-mcp.mjs';

const BRIDGE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'agents', 'claude-bridge-mcp.mjs');

/** Calls ask_claude once with `args` and returns the argv and stdin the (fake) CLI received. */
async function argvFor(args) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'mindex-bridge-sec-'));
  try {
    const bin = path.join(home, 'bin');
    fs.mkdirSync(bin);
    const record = path.join(home, 'argv.json');
    const stdinRecord = path.join(home, 'stdin.txt');
    const fake = path.join(bin, 'claude');
    // The fake CLI is a Node script so argv is captured exactly, one element per argument.
    fs.writeFileSync(
      fake,
      `#!${process.execPath}\n` +
        `const fs = require('fs');\n` +
        `fs.writeFileSync(${JSON.stringify(record)}, JSON.stringify(process.argv.slice(2)));\n` +
        `fs.writeFileSync(${JSON.stringify(stdinRecord)}, fs.readFileSync(0));\n` +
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
    const stdin = fs.existsSync(stdinRecord) ? fs.readFileSync(stdinRecord, 'utf8') : null;
    return { msg, argv, stdin };
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

const UUID = '123e4567-e89b-12d3-a456-426614174000';
const toolsIn = (argv) => argv.slice(argv.indexOf('--allowedTools') + 1);

test('the prompt travels on stdin, so shell metacharacters and flag-like text stay data', async () => {
  for (const prompt of ['review $(touch /tmp/pwned) `id`; rm -rf ~ && echo', '--dangerously-skip-permissions', 'doctor']) {
    const { argv, stdin } = await argvFor({ prompt });
    assert.equal(stdin, prompt);
    assert.ok(!argv.includes(prompt), `prompt ${JSON.stringify(prompt)} must not be in argv`);
  }
});

test('read-only by default: no permission mode and no write or unrestricted shell tools', async () => {
  const { argv } = await argvFor({ prompt: 'hi' });
  assert.ok(!argv.includes('--permission-mode'));
  assert.ok(!argv.includes('--dangerously-skip-permissions'));
  const tools = toolsIn(argv);
  for (const forbidden of ['Write', 'Edit', 'Bash', 'Bash(*)', 'NotebookEdit', 'WebFetch']) {
    assert.ok(!tools.includes(forbidden), `${forbidden} must not be allowed`);
  }
});

test('check commands are exact rules, so no arguments can be appended', () => {
  for (const tool of toolsFor(false).filter((t) => t.startsWith('Bash(npm'))) {
    assert.ok(!tool.includes(':*') && !tool.includes('*'), `${tool} allows extra arguments`);
  }
});

test('rejects a call without a prompt and never starts the CLI', async () => {
  const { msg, argv } = await argvFor({ prompt: '   ' });
  assert.equal(msg.result.isError, true);
  assert.equal(argv, null);
});

// F-01. The CLI declares `-r, --resume [value]` (optional value). A dash-prefixed session_id would
// not be taken as the value and could be parsed as a new flag.
for (const [label, args] of [
  ['flag-like session_id', { prompt: 'hi', session_id: '--permission-mode=bypassPermissions' }],
  ['session_id that is not a UUID', { prompt: 'hi', session_id: 'abc' }],
  ['flag-like model', { prompt: 'hi', model: '--dangerously-skip-permissions' }],
  ['model with spaces', { prompt: 'hi', model: 'opus --verbose' }],
  ['unknown argument', { prompt: 'hi', permission_mode: 'bypassPermissions' }],
  ['allow_edits as a string', { prompt: 'hi', allow_edits: 'yes' }],
  ['oversized prompt', { prompt: 'x'.repeat(200_001) }],
]) {
  test(`F-01: rejects a ${label} and never starts the CLI`, async () => {
    const { msg, argv } = await argvFor(args);
    assert.equal(msg.result.isError, true);
    assert.equal(argv, null);
  });
}

test('F-01: accepts valid session ids and model names', async () => {
  const { msg, argv } = await argvFor({ prompt: 'hi', session_id: UUID, model: 'claude-opus-5-5' });
  assert.equal(msg.result.isError, false);
  assert.equal(argv[argv.indexOf('--resume') + 1], UUID);
  assert.equal(argv[argv.indexOf('--model') + 1], 'claude-opus-5-5');
  for (const model of ['sonnet', 'opus', 'haiku', 'fable', 'claude-sonnet-5-5[1m]']) {
    assert.equal(validateInput({ prompt: 'hi', model }), null, model);
  }
});

test('F-01: the variadic --allowedTools option comes last', () => {
  const args = cliArgs({ prompt: 'hi', session_id: UUID, model: 'opus', allow_edits: true });
  const i = args.indexOf('--allowedTools');
  assert.ok(args.slice(i + 1).every((t) => !t.startsWith('-')));
});

// F-02. Writing files and running repository code in one session is arbitrary code execution.
test('F-02: allow_edits does not combine file writes with commands that execute repo code', async () => {
  const { argv } = await argvFor({ prompt: 'hi', allow_edits: true });
  assert.ok(argv.includes('acceptEdits'));
  assert.deepEqual(toolsIn(argv).filter((t) => t.startsWith('Bash(npm')), []);
  assert.match(argv[argv.indexOf('--append-system-prompt') + 1], /cannot run npm scripts/);
});
