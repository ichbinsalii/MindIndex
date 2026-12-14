// Finds the Claude Code CLI for the Codex → Claude bridge.
//
// Order:
//   1. CLAUDE_BIN, when set. A path is used if it is an executable file. A bare name is looked up
//      on PATH.
//   2. `claude` on PATH.
//   3. Known per-user install locations: the native installer's ~/.local/bin/claude, the older
//      ~/.claude/local/claude, then Homebrew and /usr/local.
//
// MCP clients often start servers with a minimal PATH that lacks ~/.local/bin. That gives
// "spawn claude ENOENT", which step 3 avoids. Pure apart from the injected `isExecutable`, so it
// can be tested.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function isExecutableFile(file) {
  try {
    if (!fs.statSync(file).isFile()) return false; // follows symlinks
    fs.accessSync(file, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/** Per-user and system locations tried after PATH, in order. */
export function fallbackLocations(home) {
  return [
    path.join(home, '.local', 'bin', 'claude'),
    path.join(home, '.claude', 'local', 'claude'),
    '/opt/homebrew/bin/claude',
    '/usr/local/bin/claude',
  ];
}

function searchPath(name, pathVar, isExecutable) {
  for (const dir of (pathVar || '').split(path.delimiter)) {
    if (!dir) continue;
    const candidate = path.join(dir, name);
    if (isExecutable(candidate)) return candidate;
  }
  return null;
}

/**
 * @returns {{ bin: string, source: 'CLAUDE_BIN' | 'PATH' | 'fallback' | 'unresolved', tried: string[], warning?: string }}
 */
export function resolveClaudeBin({
  env = process.env,
  home = os.homedir(),
  isExecutable = isExecutableFile,
} = {}) {
  const tried = [];
  let warning;

  const configured = env.CLAUDE_BIN?.trim();
  if (configured) {
    if (configured.includes('/') || configured.includes(path.sep)) {
      const abs = configured.startsWith('~/') ? path.join(home, configured.slice(2)) : configured;
      tried.push(abs);
      if (isExecutable(abs)) return { bin: abs, source: 'CLAUDE_BIN', tried };
    } else {
      const found = searchPath(configured, env.PATH, isExecutable);
      tried.push(`${configured} on PATH`);
      if (found) return { bin: found, source: 'CLAUDE_BIN', tried };
    }
    warning = `CLAUDE_BIN="${configured}" is not an executable file; trying PATH and known locations.`;
  }

  const onPath = searchPath('claude', env.PATH, isExecutable);
  tried.push('claude on PATH');
  if (onPath) return { bin: onPath, source: 'PATH', tried, warning };

  for (const candidate of fallbackLocations(home)) {
    tried.push(candidate);
    if (isExecutable(candidate)) return { bin: candidate, source: 'fallback', tried, warning };
  }

  return { bin: configured || 'claude', source: 'unresolved', tried, warning };
}

/**
 * Environment for the CLI. MCP clients may start the bridge without USER/LOGNAME, and then the
 * CLI cannot find its macOS Keychain login and reports "Not logged in". Missing values are taken
 * from the OS account. No credentials are read or passed.
 */
export function childEnv(base = process.env, userInfo = () => os.userInfo()) {
  // Scope these opt-outs to the headless CLI. Never alter the owner's interactive setup.
  const env = {
    ...base,
    MINDEX_CALLED_BY: 'codex',
    DISABLE_TELEMETRY: '1',
    DISABLE_ERROR_REPORTING: '1',
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
  };
  if (!env.USER || !env.LOGNAME) {
    try {
      const name = userInfo().username;
      env.USER ||= name;
      env.LOGNAME ||= name;
    } catch {
      /* leave unset */
    }
  }
  return env;
}
