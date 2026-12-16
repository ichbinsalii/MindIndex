#!/usr/bin/env python3
"""Apply a Codex answer written as text edits (Codex's sandbox cannot write to this repo).

Usage (run from the repository root; every path must stay inside it):
  python3 scripts/agents/apply-codex-answer.py <answer.md> dry     # check every edit, write nothing
  python3 scripts/agents/apply-codex-answer.py <answer.md> apply   # write only if every edit applies
  ... apply --allow-protected   # also allow CI, agent scripts, package manifests (review those first)

Path rules (docs/SECURITY_AUDIT.md F-07): absolute paths, "..", ".git/" and anything that resolves
outside the current directory (also through a symlink) are refused, and nothing is written.
Protected paths (PROTECTED below) need --allow-protected, because they run code on the owner's
machine or in CI.

Format Codex must use (one section per file, fenced code blocks):
  ## `path/to/file.ts`            or   ## New file `path/to/file.ts`
  Replace the whole file.  + one block
  Replace + block, then "with" + block   ("with nothing." deletes)
  Insert immediately before + anchor block, then the block to insert
  Append ... + block
Parsing stops at a heading containing "Files summary", "Project documentation" or
"What Claude must verify". Blocks with no instruction before them are treated as notes and skipped.
Every Replace/Insert anchor must occur exactly once, or nothing is written.
"""
import os
import re
import sys

STOP = ('Files summary', 'Project documentation', 'What Claude must verify')
# Files that execute code on the owner's machine or in CI when changed.
PROTECTED = ('.github/', '.claude/', '.codex/', '.husky/', 'scripts/', 'package.json', 'package-lock.json', '.npmrc')


def check_path(p, root, allow_protected):
    """Returns an error message for an unsafe path, or None. `root` is a realpath."""
    if not p or p != p.strip() or '\0' in p or '\\' in p:
        return 'unusual characters'
    if os.path.isabs(p) or p.startswith('~'):
        return 'absolute path'
    parts = p.split('/')
    if '..' in parts:
        return '".." in path'
    # macOS file systems are case-insensitive by default: compare in lower case.
    if any(part.lower() == '.git' for part in parts):
        return '.git is never written'
    real = os.path.realpath(os.path.join(root, p))
    if os.path.commonpath([root, real]) != root or real == root:
        return 'resolves outside the repository'
    rel = os.path.relpath(real, root).replace(os.sep, '/').lower()
    if not allow_protected and any(rel == x or rel.startswith(x) for x in PROTECTED):
        return 'protected path (needs --allow-protected)'
    return None


def parse(lines):
    ops, cur, mode, pending, i = [], None, None, None, 0

    def block(k):
        j = k + 1
        while j < len(lines) and not lines[j].startswith('```'):
            j += 1
        return '\n'.join(lines[k + 1:j]), j + 1

    while i < len(lines):
        line = lines[i]
        if line.startswith('#') and any(s in line for s in STOP):
            break
        m = re.match(r'^##+ (?:\d+\. )?(New file )?`([^`]+)`\s*$', line)
        if m:
            cur, mode = m.group(2), ('new' if m.group(1) else None)
            i += 1
            continue
        if line.startswith('```'):
            txt, i = block(i)
            if cur is None or mode is None:
                print('note block skipped before line', i)
            elif mode in ('new', 'whole'):
                ops.append(('write', cur, txt)); mode = None
            elif mode == 'replace_old':
                pending, mode = txt, 'replace_wait'
            elif mode == 'replace_new':
                ops.append(('replace', cur, pending, txt)); mode = None
            elif mode == 'insert_anchor':
                pending, mode = txt, 'insert_text'
            elif mode == 'insert_text':
                ops.append(('insert', cur, pending, txt)); mode = None
            elif mode == 'append':
                ops.append(('append', cur, txt)); mode = None
            else:
                print('note block skipped before line', i)
            continue
        s = line.strip().lstrip('#').strip()
        if s.startswith('Replace the whole file'):
            mode = 'whole'
        elif s.startswith('Replace'):
            mode = 'replace_old'
        elif s == 'with' and mode == 'replace_wait':
            mode = 'replace_new'
        elif s.startswith('with nothing') and mode == 'replace_wait':
            ops.append(('replace', cur, pending, '')); mode = None
        elif 'Insert' in s and 'before' in s:
            mode = 'insert_anchor'
        elif s.startswith('Append'):
            mode = 'append'
        i += 1
    if mode not in (None, 'new'):
        raise SystemExit(f'incomplete instruction at end: {mode} in {cur}')
    return ops


def main():
    args = sys.argv[1:]
    allow_protected = '--allow-protected' in args
    args = [a for a in args if a != '--allow-protected']
    if len(args) != 2 or args[1] not in ('dry', 'apply'):
        raise SystemExit(__doc__)
    ops = parse(open(args[0], encoding='utf-8').read().split('\n'))
    root = os.path.realpath(os.getcwd())
    unsafe = [(op[1], why) for op in ops for why in [check_path(op[1], root, allow_protected)] if why]
    for p, why in unsafe:
        print('REFUSED', repr(p), '-', why)
    if unsafe:
        raise SystemExit(f'{len(unsafe)} unsafe path(s); nothing written.')
    files, bad = {}, 0

    def get(p):
        if p not in files:
            files[p] = open(p, encoding='utf-8').read() if os.path.exists(p) else None
        return files[p]

    for op in ops:
        kind, p = op[0], op[1]
        if kind == 'write':
            files[p] = op[2] + '\n'
            continue
        s = get(p)
        if s is None:
            print('MISSING FILE', p); bad += 1; continue
        if kind in ('replace', 'insert'):
            n = s.count(op[2])
            if n != 1:
                print(kind.upper(), 'anchor found', n, 'times in', p, repr(op[2][:80])); bad += 1; continue
            if kind == 'replace':
                files[p] = s.replace(op[2], op[3])
            else:
                k = s.index(op[2]); files[p] = s[:k] + op[3] + '\n' + s[k:]
        elif kind == 'append':
            files[p] = s.rstrip('\n') + '\n\n' + op[2] + '\n'
    print(len(ops), 'edits,', bad, 'problems; files:', ', '.join(sorted(files)))
    if bad:
        raise SystemExit(1)
    if args[1] == 'apply':
        for p, s in files.items():
            d = os.path.dirname(p)
            if d:
                os.makedirs(d, exist_ok=True)
            open(p, 'w', encoding='utf-8').write(s)
        print('written')


if __name__ == '__main__':
    main()
