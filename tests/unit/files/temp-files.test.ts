/**
 * TMP-1 (SECURITY_HARDENING_PLAN H-06): stale share files are removed at start, and nothing else.
 */
import { exportFileName, removeStaleTempFiles, reportFileName, timingFileName } from '@/services/files/tempFiles';

type Entry = { kind: 'file' | 'dir'; name: string; failDelete?: boolean };
const mockTree: Record<string, Entry[] | undefined> = {};
const mockDeleted: string[] = [];

jest.mock('expo-file-system', () => {
  class File {
    readonly dir: string;
    readonly name: string;
    readonly failDelete: boolean;
    constructor(dir: string, name: string, failDelete = false) {
      this.dir = dir;
      this.name = name;
      this.failDelete = failDelete;
    }
    delete() {
      if (this.failDelete) throw new Error('busy');
      mockDeleted.push(`${this.dir}/${this.name}`);
    }
  }
  class Directory {
    readonly path: string;
    constructor(base: string, sub?: string) {
      this.path = sub === undefined ? base : `${base}/${sub}`;
    }
    get exists() {
      return mockTree[this.path] !== undefined;
    }
    get name() {
      return this.path.split('/').pop() ?? '';
    }
    list() {
      return (mockTree[this.path] ?? []).map((e) =>
        e.kind === 'file' ? new File(this.path, e.name, e.failDelete) : new Directory(this.path, e.name),
      );
    }
  }
  return { File, Directory, Paths: { cache: 'cache' } };
});

beforeEach(() => {
  for (const k of Object.keys(mockTree)) delete mockTree[k];
  mockDeleted.length = 0;
});

const file = (name: string, failDelete = false): Entry => ({ kind: 'file', name, failDelete });

it('uses the same names the share paths write', () => {
  expect(exportFileName('2026-12-21')).toBe('mindindex-export-2026-12-21.json');
  expect(reportFileName('2026-12-21')).toBe('mindindex-report-2026-12-21.pdf');
  expect(timingFileName('2026-12-21')).toBe('mindindex-timing-2026-12-21.json');
});

it('removes only app-generated export, timing and report files and printed PDFs', () => {
  mockTree.cache = [
    file(exportFileName('2026-12-20')),
    file(timingFileName('2026-12-20')),
    file(reportFileName('2026-12-19')),
    file('mindindex-export-2026-12-20.json.bak'),
    file('my-backup.json'),
    file('mindindex-export-latest.json'),
    file('notes.pdf'),
    { kind: 'dir', name: 'mindindex-export-2026-12-20.json' },
    { kind: 'dir', name: 'Print' },
  ];
  mockTree['cache/Print'] = [file('3F2A.pdf'), file('keep.txt'), { kind: 'dir', name: 'x.pdf' }];
  expect(removeStaleTempFiles()).toBe(4);
  expect(mockDeleted.sort()).toEqual([
    'cache/Print/3F2A.pdf',
    'cache/mindindex-export-2026-12-20.json',
    'cache/mindindex-report-2026-12-19.pdf',
    'cache/mindindex-timing-2026-12-20.json',
  ]);
});

it('never throws: a missing folder or an undeletable file is skipped', () => {
  expect(removeStaleTempFiles()).toBe(0);
  mockTree.cache = [file(exportFileName('2026-12-20'), true), file(reportFileName('2026-12-20'))];
  expect(() => removeStaleTempFiles()).not.toThrow();
  expect(mockDeleted).toEqual(['cache/mindindex-report-2026-12-20.pdf']);
});
