// Secret-scanning and repository-hygiene tests (docs/SECURITY_AUDIT.md S-1).
// Run with: npm run test:security. The canaries below are synthetic and invalid by construction.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { scanText, scanWorkingTree } from '../../scripts/security/scan-secrets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });

// Built from parts so the literal never appears whole in the repository.
const CANARIES = {
  'private-key': ['-----BEGIN ', 'PRIVATE KEY-----'].join(''),
  'aws-access-key-id': 'AKIA' + 'Z'.repeat(16),
  'github-token': 'ghp_' + 'a1'.repeat(18),
  'anthropic-key': 'sk-ant-' + 'x'.repeat(30),
  'jwt': ['eyJ' + 'a'.repeat(12), 'eyJ' + 'b'.repeat(12), 'c'.repeat(12)].join('.'),
  'basic-auth-url': 'https://user:' + 'p'.repeat(8) + '@example.com/repo.git',
  'generic-secret-assignment': 'SUPABASE_SERVICE_ROLE_KEY = "' + 'q'.repeat(24) + '"',
};

for (const [rule, value] of Object.entries(CANARIES)) {
  test(`scanner detects a ${rule} canary and redacts it`, () => {
    const findings = scanText(`const x = 1;\n${value}\n`, 'synthetic.ts');
    const f = findings.find((x) => x.rule === rule);
    assert.ok(f, `no ${rule} finding`);
    assert.equal(f.line, 2);
    assert.ok(!f.sample.includes(value.slice(5)), 'sample must be redacted');
  });
}

test('scanner ignores ordinary code and public placeholders', () => {
  const benign = [
    'EXPO_PUBLIC_SUPABASE_ANON_KEY=',
    "const KEY_NAME = 'mindindex.db.key.v1';",
    "await db.execAsync(`PRAGMA key = \"x'${key}'\";`);",
    "url: 'https://doi.org/10.1037/a0018883',",
  ].join('\n');
  assert.deepEqual(scanText(benign, 'synthetic.ts'), []);
});

test('tracked files contain no secrets', () => {
  assert.deepEqual(scanWorkingTree(), []);
});

test('local env, key and agent-settings files are ignored and untracked', () => {
  const tracked = git('ls-files').split('\n');
  for (const f of tracked) {
    assert.ok(!/(^|\/)\.env($|\.(?!example$))/.test(f), `${f} is tracked`);
    assert.ok(!/\.(p8|p12|pem|jks|key|mobileprovision|keystore)$/.test(f), `${f} is tracked`);
    assert.ok(f !== '.claude/settings.local.json', '.claude/settings.local.json is tracked');
  }
  for (const probe of ['.env', '.env.local', '.env.production', 'secrets/AuthKey.p8', 'ios.p12', 'release.jks']) {
    assert.doesNotThrow(() => git('check-ignore', '-q', probe), `${probe} is not ignored`);
  }
});

test('.env.example holds only empty placeholders', () => {
  const lines = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8').split('\n');
  for (const line of lines.filter((l) => /^[A-Z_]+=/.test(l))) {
    assert.match(line, /^[A-Z0-9_]+=$/, `${line.split('=')[0]} has a value`);
  }
});

test('the lockfile resolves every package from the npm registry with an integrity hash', () => {
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
  for (const [name, pkg] of Object.entries(lock.packages)) {
    if (!name || !pkg.resolved) continue;
    assert.match(pkg.resolved, /^https:\/\/registry\.npmjs\.org\//, `${name} resolves from ${pkg.resolved}`);
    assert.ok(pkg.integrity?.startsWith('sha512-') || pkg.integrity?.startsWith('sha1-'), `${name} has no integrity`);
  }
});
