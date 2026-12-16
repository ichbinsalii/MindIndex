// Regression tests for scripts/agents/apply-codex-answer.py path containment (docs/SECURITY_AUDIT.md F-07).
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
  const run = (mode, ...extra) => spawnSync(python, [SCRIPT, path.join(root, 'answer.md'), mode, ...extra], { cwd: repo, encoding: 'utf8' });
  return { root, repo, run, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

const newFile = (p) => `## New file \`${p}\`\n\n${FENCE}\nsynthetic content\n${FENCE}\n`;

test('dry mode checks a valid answer and writes nothing', { skip: !python && 'python3 missing' }, () => {
  const s = sandbox(newFile('src/dry.ts'));
  try {
    const r = s.run('dry');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(!fs.existsSync(path.join(s.repo, 'src', 'dry.ts')));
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

test('writes a normal file inside the repository', { skip: !python && 'python3 missing' }, () => {
  const s = sandbox(newFile('src/new-file.ts'));
  try {
    const r = s.run('apply');
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(fs.readFileSync(path.join(s.repo, 'src', 'new-file.ts'), 'utf8'), 'synthetic content\n');
  } finally {
    s.cleanup();
  }
});

for (const target of ['../escaped.txt', 'sub/../../escaped.txt', '__ABS__', '~/escaped.txt', '.git/hooks/pre-commit', '.GIT/config', 'a\\..\\..\\escaped.txt']) {
  for (const mode of ['dry', 'apply']) {
    test(`F-07: refuses ${target} in ${mode} mode and writes nothing`, { skip: !python && 'python3 missing' }, () => {
      const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'mindex-apply-outside-'));
      const abs = path.join(outside, 'escaped-abs.txt');
      // A safe edit in the same answer must not be written either: all or nothing.
      const s = sandbox(newFile('ok.txt') + '\n' + newFile(target === '__ABS__' ? abs : target));
      try {
        const r = s.run(mode);
        assert.notEqual(r.status, 0);
        assert.match(r.stdout, /REFUSED/);
        assert.ok(!fs.existsSync(path.join(s.root, 'escaped.txt')));
        assert.ok(!fs.existsSync(abs));
        assert.ok(!fs.existsSync(path.join(s.repo, 'ok.txt')));
        assert.ok(!fs.existsSync(path.join(s.repo, '.git')));
      } finally {
        s.cleanup();
        fs.rmSync(outside, { recursive: true, force: true });
      }
    });
  }
}

test('F-07: refuses a path that leaves the repository through a symlink', { skip: !python && 'python3 missing' }, () => {
  const s = sandbox(newFile('linked/escaped.txt'));
  try {
    fs.symlinkSync(s.root, path.join(s.repo, 'linked'));
    const r = s.run('apply');
    assert.notEqual(r.status, 0);
    assert.ok(!fs.existsSync(path.join(s.root, 'escaped.txt')));
  } finally {
    s.cleanup();
  }
});

for (const target of ['.github/workflows/ci.yml', 'scripts/agents/claude-bridge-mcp.mjs', 'package.json', '.claude/settings.json']) {
  test(`F-07: protected path ${target} needs --allow-protected`, { skip: !python && 'python3 missing' }, () => {
    const s = sandbox(newFile(target));
    try {
      const refused = s.run('apply');
      assert.notEqual(refused.status, 0);
      assert.match(refused.stdout, /protected path/);
      assert.ok(!fs.existsSync(path.join(s.repo, target)));
      const allowed = s.run('apply', '--allow-protected');
      assert.equal(allowed.status, 0, allowed.stdout + allowed.stderr);
      assert.ok(fs.existsSync(path.join(s.repo, target)));
    } finally {
      s.cleanup();
    }
  });
}
