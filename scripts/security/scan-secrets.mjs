#!/usr/bin/env node
// Dependency-free secret scanner for this repository (docs/SECURITY_AUDIT.md, check S-1).
//
//   node scripts/security/scan-secrets.mjs            # tracked files in the working tree
//   node scripts/security/scan-secrets.mjs --history  # every patch on every ref (git log -p --all)
//
// Exit code 1 when a finding is reported. Matches are redacted in the output: only the rule,
// the location, the first four characters and the length are printed, never the value itself.
// This is a safety net, not a replacement for gitleaks/GitHub secret scanning (CI runs gitleaks).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** High-confidence patterns. Keep them specific: a noisy scanner gets ignored. */
export const RULES = [
  { id: 'private-key', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/g },
  { id: 'aws-access-key-id', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: 'github-token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/g },
  { id: 'github-fine-grained-pat', re: /\bgithub_pat_[A-Za-z0-9_]{60,}\b/g },
  { id: 'anthropic-key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}/g },
  { id: 'openai-key', re: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{32,}\b/g },
  { id: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { id: 'slack-token', re: /\bxox[abposr]-[A-Za-z0-9-]{10,}\b/g },
  { id: 'stripe-key', re: /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}\b/g },
  { id: 'npm-token', re: /\bnpm_[A-Za-z0-9]{36}\b/g },
  { id: 'expo-token', re: /\bEXPO_TOKEN\s*[=:]\s*["']?[A-Za-z0-9_-]{20,}/g },
  // Supabase service-role / anon keys and other signed tokens are JWTs.
  { id: 'jwt', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { id: 'basic-auth-url', re: /\bhttps?:\/\/[^\s/:@"'`]+:[^\s/@"'`]{6,}@[^\s"'`]+/g },
  // An assignment of a long literal to a secret-looking name, e.g. API_KEY = "....".
  {
    id: 'generic-secret-assignment',
    re: /\b[A-Za-z_]*(?:SECRET|PASSWORD|PASSWD|API_KEY|APIKEY|ACCESS_TOKEN|AUTH_TOKEN|PRIVATE_KEY|SERVICE_ROLE)[A-Za-z_]*\s*[:=]\s*["'][^"'\s]{16,}["']/gi,
  },
];

/** Paths never scanned: binaries and generated data with no source text. */
const SKIP = [/\.(png|jpe?g|gif|webp|ico|ttf|otf|woff2?|pdf|zip|gz|wasm)$/i, /^package-lock\.json$/];

/** Known, reviewed non-secrets: path + rule. Add an entry only with a comment saying why. */
const ALLOW = [
  // The scanner's own rules and its tests contain pattern text and synthetic canaries.
  { file: /^scripts\/security\/scan-secrets\.mjs$/ },
  { file: /^tests\/security\/secrets\.test\.mjs$/ },
];

function redact(value) {
  return `${value.slice(0, 4)}… (${value.length} chars)`;
}

export function scanText(text, file) {
  const findings = [];
  if (ALLOW.some((a) => a.file.test(file))) return findings;
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    for (const rule of RULES) {
      rule.re.lastIndex = 0;
      for (const m of line.matchAll(rule.re)) {
        findings.push({ rule: rule.id, file, line: i + 1, sample: redact(m[0]) });
      }
    }
  });
  return findings;
}

function trackedFiles() {
  return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .split('\0')
    .filter((f) => f && !SKIP.some((re) => re.test(f)));
}

export function scanWorkingTree() {
  const findings = [];
  for (const file of trackedFiles()) {
    const abs = path.join(ROOT, file);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) continue;
    findings.push(...scanText(fs.readFileSync(abs, 'utf8'), file));
  }
  return findings;
}

/** Scans every added line of every commit reachable from any ref. */
export function scanHistory() {
  const log = execFileSync('git', ['log', '-p', '--all', '--no-color', '--format=commit %H'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 1024 * 1024 * 1024,
  });
  const findings = [];
  let commit = '';
  let file = '';
  for (const line of log.split('\n')) {
    if (line.startsWith('commit ')) commit = line.slice(7, 19);
    else if (line.startsWith('+++ b/')) file = line.slice(6);
    else if (line.startsWith('+') && !line.startsWith('+++')) {
      if (SKIP.some((re) => re.test(file))) continue;
      for (const f of scanText(line.slice(1), file)) findings.push({ ...f, line: undefined, commit });
    }
  }
  return findings;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const history = process.argv.includes('--history');
  const findings = history ? scanHistory() : scanWorkingTree();
  const scope = history ? 'git history (all refs)' : `${trackedFiles().length} tracked files`;
  if (findings.length === 0) {
    console.log(`scan-secrets: no findings in ${scope}.`);
  } else {
    for (const f of findings) {
      console.log(`${f.rule}\t${f.file}${f.line ? `:${f.line}` : ''}${f.commit ? `\t@${f.commit}` : ''}\t${f.sample}`);
    }
    console.log(`scan-secrets: ${findings.length} finding(s) in ${scope}.`);
    process.exitCode = 1;
  }
}
