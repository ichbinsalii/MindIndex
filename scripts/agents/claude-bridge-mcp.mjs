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

import { childEnv, resolveClaudeBin } from './resolve-claude-bin.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// CLAUDE_BIN first, then PATH, then ~/.local/bin/claude and other known locations (see
// resolve-claude-bin.mjs). Logged to stderr, which MCP clients keep out of the protocol stream.
const RESOLVED = resolveClaudeBin();
const CLAUDE_BIN = RESOLVED.bin;
// Started as the MCP server (not imported by a test).
const IS_MAIN = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (IS_MAIN && RESOLVED.warning) process.stderr.write(`claude-bridge: ${RESOLVED.warning}\n`);
if (IS_MAIN) process.stderr.write(`claude-bridge: using ${CLAUDE_BIN} (${RESOLVED.source})\n`);
const TIMEOUT_MS = Number(process.env.CLAUDE_BRIDGE_TIMEOUT_MS || 15 * 60 * 1000);

const SYSTEM_NOTE = [
  'You are being called by Codex, another coding agent working in this same MINDEX repository at the same time.',
  'Follow AGENTS.md. Check AGENT_BOARD.md before editing and never touch files another agent has claimed there.',
  'Answer Codex directly and concisely: findings, file paths with line numbers, and concrete next steps.',
].join(' ');
// allow_edits sessions cannot run npm scripts (F-02); say so, so the answer does not claim checks.
const EDIT_NOTE =
  'In this session you may edit files but cannot run npm scripts. Do not claim that checks passed: ' +
  'list the files you changed and ask Codex or the owner to run `npm run check`.';

// Read-only by default: Claude may read the code, inspect git and run the checks.
// The check commands are exact (no `:*` prefix), so no extra arguments can be appended:
// `npm run typecheck -- --noEmit false --outDir …` would otherwise write files (audit F-02).
const READ_TOOLS = [
  'Read',
  'Grep',
  'Glob',
  'Bash(git status:*)',
  'Bash(git diff:*)',
  'Bash(git log:*)',
  'Bash(git show:*)',
];
const CHECK_TOOLS = ['Bash(npm run check)', 'Bash(npm run typecheck)', 'Bash(npm test)'];

/**
 * Tool set per mode (docs/SECURITY_AUDIT.md F-02). Writing files and running repository code in
 * the same session is arbitrary code execution, so an allow_edits session may edit but not run
 * npm scripts. The caller (Codex or the owner) runs `npm run check` afterwards.
 */
export function toolsFor(allowEdits) {
  return allowEdits ? [...READ_TOOLS] : [...READ_TOOLS, ...CHECK_TOOLS];
}

const MAX_PROMPT_CHARS = 200_000;
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Aliases (sonnet, opus, haiku, fable) and full ids such as claude-opus-5-5. Never a leading "-".
const MODEL = /^[a-z][a-z0-9.-]{1,63}(\[1m\])?$/;
const INPUT_KEYS = new Set(['prompt', 'session_id', 'allow_edits', 'model']);

/**
 * Validates ask_claude arguments before anything reaches the CLI (audit F-01). Values that start
 * with "-" could otherwise be parsed as CLI flags, e.g. `--resume --permission-mode=…`.
 * @returns {string | null} an error message, or null when the input is acceptable
 */
export function validateInput(input) {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return 'arguments must be an object.';
  for (const key of Object.keys(input)) {
    if (!INPUT_KEYS.has(key)) return `unknown argument "${key}".`;
  }
  const { prompt, session_id, allow_edits, model } = input;
  if (typeof prompt !== 'string' || !prompt.trim()) return 'ask_claude needs a non-empty "prompt".';
  if (prompt.length > MAX_PROMPT_CHARS) return `"prompt" is longer than ${MAX_PROMPT_CHARS} characters.`;
  if (session_id !== undefined && (typeof session_id !== 'string' || !SESSION_ID.test(session_id))) {
    return '"session_id" must be a session id (UUID) returned by an earlier call.';
  }
  if (allow_edits !== undefined && typeof allow_edits !== 'boolean') return '"allow_edits" must be true or false.';
  if (model !== undefined && (typeof model !== 'string' || !MODEL.test(model))) {
    return '"model" must be a model alias or id such as "sonnet" or "claude-opus-5-5".';
  }
  return null;
}

/** CLI arguments. The prompt is not among them: it is written to stdin (see runClaude). */
export function cliArgs({ session_id, allow_edits, model }) {
  const note = allow_edits ? `${SYSTEM_NOTE} ${EDIT_NOTE}` : SYSTEM_NOTE;
  const args = ['-p', '--output-format', 'json', '--append-system-prompt', note];
  if (session_id) args.push('--resume', session_id);
  if (model) args.push('--model', model);
  if (allow_edits) args.push('--permission-mode', 'acceptEdits');
  // Variadic option last, so it cannot swallow other arguments.
  args.push('--allowedTools', ...toolsFor(Boolean(allow_edits)));
  return args;
}


const TOOLS = [
  {
    name: 'ask_claude',
    description:
      'Ask Claude Code (Anthropic) a question or hand it a task in the MINDEX repo: a second opinion, a code review, ' +
      'a diagnosis, or (with allow_edits) an implementation. Read-only unless allow_edits is true; with allow_edits ' +
      'Claude may edit files but cannot run npm scripts, so run `npm run check` yourself afterwards. ' +
      'Returns Claude\'s answer and a session_id; pass session_id back to continue the same conversation. ' +
      'Calls can take several minutes.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'What you want Claude to do or answer. Include file paths and context.' },
        session_id: {
          type: 'string',
          description: 'Continue an earlier Claude conversation: the UUID session id from a previous result.',
        },
        allow_edits: {
          type: 'boolean',
          description: 'Let Claude edit files in the repo (it then cannot run npm scripts). Default false (read, git inspect, run checks).',
        },
        model: { type: 'string', description: 'Optional Claude model alias or id (e.g. "sonnet", "opus", "claude-opus-5-5").' },
      },
      required: ['prompt'],
      additionalProperties: false,
    },
  },
];

function send(message) {
  process.stdout.write(JSON.stringify(message) + '\n');
}

function runClaude(input) {
  const args = cliArgs(input);

  return new Promise((resolve) => {
    const child = spawn(CLAUDE_BIN, args, {
      cwd: REPO_ROOT,
      env: childEnv(),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    // The prompt travels on stdin, never in argv: a prompt such as "--dangerously-skip-permissions"
    // or a subcommand name ("doctor", "update") cannot be parsed as CLI syntax (audit F-01).
    child.stdin.on('error', () => undefined); // the CLI may exit before reading (e.g. not installed)
    child.stdin.end(input.prompt);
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
      const problem = name === 'ask_claude' ? validateInput(input) : `unknown tool "${name}".`;
      if (problem) {
        send({ jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: problem }] } });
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

if (IS_MAIN) {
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
}
