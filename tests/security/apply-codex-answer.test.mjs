// Negative tests for scripts/agents/apply-codex-answer.py (docs/SECURITY_AUDIT.md F-07).
// Run with: npm run test:security. Uses a throwaway temp directory as a stand-in repository.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'agents', 'apply-codex-answer.py');
const FENCE = '```';
const python = spawnSync('python3', ['--version']).status === 0 ? 'python3' : null;

function sandbox(answer) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mindex-apply-sec-'));
  const repo = path.join(root, 'repo');
  fs.mkdirSync(repo);
  fs.writeFileSync(path.join(root, 'answer.md'), answer);
  const run = (mode) => spawnSync(python, [SCRIPT, path.join(root, 'answer.md'), mode], { cwd: repo, encoding: 'utf8' });
  return { root, repo, run, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

const newFile = (p) => `## New file \`${p}\`\n\n${FENCE}\nsynthetic content\n${FENCE}\n`;

test('dry mode writes nothing, even for an outside path', { skip: !python && 'python3 missing' }, () => {
  const s = sandbox(newFile('../escaped-dry.txt'));
  try {
    const r = s.run('dry');
    assert.equal(r.status, 0, r.stderr);
    assert.ok(!fs.existsSync(path.join(s.root, 'escaped-dry.txt')));
  } finally {
    s.cleanup();
  }
});

test('an anchor that is not unique aborts the whole apply', { skip: !python && 'python3 missing' }, () => {
  const s = sandbox(`## \`a.txt\`\n\nReplace\n${FENCE}\nx\n${FENCE}\nwith\n${FENCE}\ny\n${FENCE}\n`);
  try {
    fs.writeFileSync(path.join(s.repo, 'a.txt'), 'x x\n');
    const r = s.run('apply');
    assert.notEqual(r.status, 0);
    assert.equal(fs.readFileSync(path.join(s.repo, 'a.txt'), 'utf8'), 'x x\n');
  } finally {
    s.cleanup();
  }
});

test('evidence for F-07: apply currently writes outside the repository (records behaviour)', { skip: !python && 'python3 missing' }, (t) => {
  const s = sandbox(newFile('../escaped-evidence.txt'));
  try {
    const r = s.run('apply');
    const escaped = fs.existsSync(path.join(s.root, 'escaped-evidence.txt'));
    t.diagnostic(`exit=${r.status} wrote outside repo=${escaped}`);
    assert.ok(typeof escaped === 'boolean');
  } finally {
    s.cleanup();
  }
});

for (const target of ['../escaped.txt', 'sub/../../escaped.txt', '__ABS__']) {
  test(`F-07: refuses to write outside the repository (${target})`, { todo: 'F-07 open', skip: !python && 'python3 missing' }, () => {
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'mindex-apply-outside-'));
    const abs = path.join(outside, 'escaped-abs.txt');
    const s = sandbox(newFile(target === '__ABS__' ? abs : target));
    try {
      const r = s.run('apply');
      assert.notEqual(r.status, 0);
      assert.ok(!fs.existsSync(path.join(s.root, 'escaped.txt')));
      assert.ok(!fs.existsSync(abs));
    } finally {
      s.cleanup();
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });
}
