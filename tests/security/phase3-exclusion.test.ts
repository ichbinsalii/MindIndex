/// <reference types="node" />
/**
 * Phase 3 exclusion guard (D-054, D-056). The Phase 3 / 3.1 research prototypes (multivariable
 * previous-day models, calendar AR(1) GLS, calendar-aware wild bootstrap, regression diagnostics)
 * did not qualify and stay on the unmerged PR branches #15–#17. None of them may enter the
 * production branch: neither the files nor an import of their module names.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');

const PHASE3_MODULES = [
  'src/core/scoring-engine/multivariable-association.ts',
  'src/core/scoring-engine/multivariable-association-v2.ts',
  'src/core/scoring-engine/temporal-inference-v2.ts',
  'src/core/statistics/calendar-ar1.ts',
  'src/core/statistics/calendar-gls.ts',
  'src/core/statistics/calendar-wild.ts',
  'src/core/statistics/regression-diagnostics.ts',
];
const PHASE3_IMPORT =
  /['"][^'"]*\b(multivariable-association(-v2)?|temporal-inference-v2|calendar-ar1|calendar-gls|calendar-wild|regression-diagnostics)['"]/;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}

describe('Phase 3 research code stays out of the production branch', () => {
  it.each(PHASE3_MODULES)('%s does not exist', (rel) => {
    expect(fs.existsSync(path.join(ROOT, rel))).toBe(false);
  });

  it('no source file imports a Phase 3 module', () => {
    const files = sourceFiles(SRC);
    expect(files.length).toBeGreaterThan(100);
    const offenders = files.filter((f) => PHASE3_IMPORT.test(fs.readFileSync(f, 'utf8')));
    expect(offenders.map((f) => path.relative(ROOT, f))).toEqual([]);
  });
});
