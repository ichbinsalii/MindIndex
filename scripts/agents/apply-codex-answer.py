#!/usr/bin/env python3
"""Apply a Codex answer written as text edits (Codex's sandbox cannot write to this repo).

Usage:
  python3 scripts/agents/apply-codex-answer.py <answer.md> dry     # check every edit, write nothing
  python3 scripts/agents/apply-codex-answer.py <answer.md> apply   # write only if every edit applies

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
    if len(sys.argv) != 3 or sys.argv[2] not in ('dry', 'apply'):
        raise SystemExit(__doc__)
    ops = parse(open(sys.argv[1], encoding='utf-8').read().split('\n'))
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
    if sys.argv[2] == 'apply':
        for p, s in files.items():
            d = os.path.dirname(p)
            if d:
                os.makedirs(d, exist_ok=True)
            open(p, 'w', encoding='utf-8').write(s)
        print('written')


if __name__ == '__main__':
    main()
