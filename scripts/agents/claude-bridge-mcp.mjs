#!/usr/bin/env node
// Codex → Claude Code bridge.
//
// A dependency-free MCP server (stdio, newline-delimited JSON-RPC) that gives Codex one tool,
// `ask_claude`, which runs Claude Code headless (`claude -p`) in this repository and returns
// its answer. Pass the returned session_id back to continue the same Claude conversation.
//
// Registered in ~/.codex/config.toml as `mcp_servers.claude_code` (see AGENTS.md → "Working with
// two agents"). The opposite direction (Claude → Codex) is the `codex` Claude Code plugin.

import { spawn } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

import { resolveClaudeBin } from './resolve-claude-bin.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// CLAUDE_BIN first, then PATH, then ~/.local/bin/claude and other known locations (see
// resolve-claude-bin.mjs). Logged to stderr, which MCP clients keep out of the protocol stream.
const RESOLVED = resolveClaudeBin();
const CLAUDE_BIN = RESOLVED.bin;
if (RESOLVED.warning) process.stderr.write(`claude-bridge: ${RESOLVED.warning}\n`);
process.stderr.write(`claude-bridge: using ${CLAUDE_BIN} (${RESOLVED.source})\n`);
const TIMEOUT_MS = Number(process.env.CLAUDE_BRIDGE_TIMEOUT_MS || 15 * 60 * 1000);

// Read-only by default: Claude may read the code, inspect git and run the checks.
const READ_ONLY_TOOLS = [
  'Read',
  'Grep',
  'Glob',
  'Bash(git status:*)',
  'Bash(git diff:*)',
  'Bash(git log:*)',
  'Bash(git show:*)',
  'Bash(npm run check:*)',
  'Bash(npm run typecheck:*)',
  'Bash(npm test:*)',
];

const SYSTEM_NOTE = [
  'You are being called by Codex, another coding agent working in this same MINDEX repository at the same time.',
  'Follow AGENTS.md. Check AGENT_BOARD.md before editing and never touch files another agent has claimed there.',
  'Answer Codex directly and concisely: findings, file paths with line numbers, and concrete next steps.',
].join(' ');

const TOOLS = [
  {
    name: 'ask_claude',
    description:
      'Ask Claude Code (Anthropic) a question or hand it a task in the MINDEX repo: a second opinion, a code review, ' +
      'a diagnosis, or (with allow_edits) an implementation. Read-only unless allow_edits is true. ' +
      'Returns Claude\'s answer and a session_id; pass session_id back to continue the same conversation. ' +
      'Calls can take several minutes.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'What you want Claude to do or answer. Include file paths and context.' },
        session_id: { type: 'string', description: 'Continue an earlier Claude conversation (from a previous result).' },
        allow_edits: {
          type: 'boolean',
          description: 'Let Claude edit files in the repo. Default false (read, git inspect, run checks only).',
        },
        model: { type: 'string', description: 'Optional Claude model alias or id (e.g. "sonnet", "opus").' },
      },
      required: ['prompt'],
      additionalProperties: false,
    },
  },
];

function send(message) {
  process.stdout.write(JSON.stringify(message) + '\n');
}

function runClaude({ prompt, session_id, allow_edits, model }) {
  const args = ['-p', prompt, '--output-format', 'json', '--append-system-prompt', SYSTEM_NOTE];
  args.push('--allowedTools', ...READ_ONLY_TOOLS);
  if (allow_edits) args.push('--permission-mode', 'acceptEdits');
  if (session_id) args.push('--resume', session_id);
  if (model) args.push('--model', model);

  return new Promise((resolve) => {
    const child = spawn(CLAUDE_BIN, args, {
      cwd: REPO_ROOT,
      env: { ...process.env, MINDEX_CALLED_BY: 'codex' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGTERM'), TIMEOUT_MS);
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        isError: true,
        text:
          `Could not start Claude Code (${CLAUDE_BIN}): ${err.message}. ` +
          `Looked in: ${RESOLVED.tried.join(', ')}. Set CLAUDE_BIN to the absolute path of the claude CLI.`,
      });
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (signal) {
        resolve({ isError: true, text: `Claude Code stopped (${signal}); the ${TIMEOUT_MS / 60000} min limit may have been hit.` });
        return;
      }
      try {
        const out = JSON.parse(stdout);
        const footer = out.session_id ? `\n\n[claude session_id: ${out.session_id} — pass it as session_id to continue]` : '';
        const result = String(out.result ?? '');
        // The standalone CLI has its own login (the desktop app's sign-in does not carry over).
        const hint = /not logged in/i.test(result)
          ? `\n\nThe Claude Code CLI at ${CLAUDE_BIN} is not signed in. The owner runs \`${CLAUDE_BIN}\` once in a terminal and uses /login; the bridge never handles credentials.`
          : '';
        resolve({ isError: Boolean(out.is_error), text: result + hint + footer });
      } catch {
        resolve({
          isError: code !== 0,
          text: (stdout || stderr || `Claude Code exited with code ${code}`).trim(),
        });
      }
    });
  });
}

async function handle(msg) {
  const { id, method, params } = msg;
  if (id === undefined || id === null) return; // notification
  switch (method) {
    case 'initialize':
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion ?? '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: 'claude-code-bridge', version: '1.0.0' },
        },
      });
      return;
    case 'ping':
      send({ jsonrpc: '2.0', id, result: {} });
      return;
    case 'tools/list':
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    case 'tools/call': {
      const { name, arguments: input = {} } = params ?? {};
      if (name !== 'ask_claude' || typeof input.prompt !== 'string' || !input.prompt.trim()) {
        send({ jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: 'ask_claude needs a non-empty "prompt".' }] } });
        return;
      }
      const { isError, text } = await runClaude(input);
      send({ jsonrpc: '2.0', id, result: { isError, content: [{ type: 'text', text }] } });
      return;
    }
    default:
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }
  handle(msg).catch((err) => {
    if (msg.id !== undefined) send({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: String(err?.message ?? err) } });
  });
});
