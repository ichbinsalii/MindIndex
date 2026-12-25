/**
 * Guard for D-067: no screen, chart or report shows one number for all tasks, and no screen compares
 * test results before and after a change marker (D-073). The composite is still calculated for the
 * consistency notices, so the check is on who reads it.
 */
import { readFileSync, readdirSync } from 'fs';
import { join, relative } from 'path';

import { guideEn } from '@/content/guide/en';
import { guideTr } from '@/content/guide/tr';
import { en } from '@/i18n/en';
import { tr } from '@/i18n/tr';

const SRC = join(__dirname, '../../../src');

function sources(dir: string): string[] {
  return readdirSync(join(SRC, dir), { withFileTypes: true, recursive: true })
    .filter((f) => f.isFile() && /\.tsx?$/.test(f.name) && !/\.test\.tsx?$/.test(f.name))
    .map((f) => relative(SRC, join(f.parentPath, f.name)).split('\\').join('/'));
}

const users = (dirs: string[], pattern: RegExp) =>
  dirs.flatMap(sources).filter((f) => pattern.test(readFileSync(join(SRC, f), 'utf8'))).sort();

const strings = (value: unknown): string[] =>
  typeof value === 'string' ? [value]
    : Array.isArray(value) ? value.flatMap(strings)
      : value !== null && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];

describe('no total score (D-067)', () => {
  it('only the calculation and the consistency notices read the composite', () => {
    expect(users(['app', 'components', 'design-system', 'features', 'services'], /composite/i)).toEqual([
      'features/analytics/buildAnalytics.ts',
      'features/analytics/consistencyImpact.ts',
      'features/data/IntegrityNotice.tsx',
      'features/data/integrityNotices.ts',
    ]);
  });

  it('no screen reads the bands around the baseline', () => {
    expect(users(['app', 'components', 'design-system', 'features'], /(above|within|below)_usual/)).toEqual([]);
  });

  it('change markers use no statistical comparison and no analytics of the tests', () => {
    expect(users(['app', 'features', 'core/experiments'], /mannWhitney|rankBiserial|compareExperimentPeriods|analyzeExperiment/)).toEqual([]);
    expect(users(['features/changes', 'core/experiments'], /useAnalytics|buildAnalytics|dailyScores/)).toEqual([]);
    expect(users(['app'], /useAnalytics|buildAnalytics|dailyScores/)).not.toContain('app/change.tsx');
  });

  it('no text describes the old number, its scale or its bands', () => {
    const old = {
      en: /(above|below|within) your usual|usual range|typical day-to-day swing|MindIndex (number|score|value)|100 is your/i,
      tr: /olağan aralığ|tipik bir dalgalanma|MindIndex (sayısı|puan)|100 senin/i,
    };
    // The titles of cited studies may contain any word.
    const body = (guide: typeof guideEn) => ({ ...guide, sources: null });
    expect(strings([en, body(guideEn)]).filter((s) => old.en.test(s))).toEqual([]);
    expect(strings([tr, body(guideTr)]).filter((s) => old.tr.test(s))).toEqual([]);
    // The guide cites experiments of others; the app itself offers change markers, not plans.
    expect(strings(en).filter((s) => /\bexperiments?\b|\bhabit plan/i.test(s))).toEqual([]);
    expect(strings(tr).filter((s) => /\bdeney(ler|i|in|e|de|den)?(?![a-zçğıöşü])|alışkanlık plan/i.test(s))).toEqual([]);
  });
});
