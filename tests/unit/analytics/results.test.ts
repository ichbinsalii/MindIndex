import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import {
  formatShown, formatShownRange, notScoredReasons, recentLine, recentText, resultDetail, resultValue, signalDetail,
} from '@/features/analytics/results';
import { generateDemo } from '@/features/demo/generateDemo';
import { setLanguage, t } from '@/i18n';
import type { StoredSession } from '@/services/database/repositories';

import { consistent } from '../../helpers/consistentSessions';

const today = '2026-12-14';
const demo = generateDemo(today);
const personal = demo.sessions.map((s): StoredSession => ({
  ...s, isDemo: false, provenance: 'local', consistency: 'consistent', consistencyReason: null,
}));
const run = (id: StoredSession['assessmentId']) => personal.findLast((s) => s.assessmentId === id && s.quality === 'usable')!;

beforeEach(() => setLanguage('en'));

describe('one wording for a task result', () => {
  it('states each task in its own unit, singular and plural', () => {
    expect(formatShown('reaction_time', 287.6)).toBe('288 ms');
    expect(formatShown('symbol_match', 41.333)).toBe('41.3/min');
    expect(formatShown('sustained_attention', 1)).toBe('1 mistake');
    expect(formatShown('sustained_attention', 0)).toBe('0 mistakes');
    expect(formatShown('working_memory_nback', 3.5)).toBe('3.5 mistakes');
    expect(formatShown('working_memory_nback', 3.5, true)).toBe('3.5 mistakes per 26 letters');
    expect(formatShown('sustained_attention', 1, true)).toBe('1 mistake per 60 shapes');
    setLanguage('tr');
    expect(formatShown('sustained_attention', 1, true)).toBe('60 şekil başına 1 hata');
    expect(formatShown('symbol_match', 41.333)).toBe('41,3/dk');
  });

  it('shows one value when both ends of the range read the same', () => {
    expect(formatShownRange('reaction_time', 280.2, 314.8)).toBe('280–315 ms');
    expect(formatShownRange('reaction_time', 280.1, 280.4)).toBe('280 ms');
    expect(formatShownRange('sustained_attention', 0, 1)).toBe('0–1 mistakes');
    expect(formatShownRange('sustained_attention', 1, 1)).toBe('1 mistake');
  });

  it('shows no value for a run that was not scored, and says when counts are missing', () => {
    const s = run('sustained_attention');
    expect(resultValue({ ...s, quality: 'invalid' })).toBe(t('result.invalidTask'));
    expect(resultValue({ ...s, status: 'interrupted' })).toBe(t('result.invalidTask'));
    expect(resultDetail({ ...s, status: 'interrupted' })).toBeNull();
    expect(resultValue({ ...s, metrics: { dprime: s.metrics.dprime } })).toBe(t('results.noCounts'));
    expect(resultDetail({ ...s, metrics: { dprime: s.metrics.dprime } })).toBeNull();
  });

  it('counts missed signals and early taps from the trials that belong to the result only', () => {
    const s = consistent(run('reaction_time'));
    const missed = s.trials.filter((x) => !x.practice && x.outcome === 'miss').length;
    expect(signalDetail(s, s.trials)).toMatch(new RegExp(`^Missed signals: ${missed} of ${s.metrics.scored_trial_count}`));
    expect(signalDetail(s, s.trials.slice(0, -1))).toBe(t('results.noSignals'));
    expect(signalDetail(s, [])).toBe(t('results.noSignals'));
  });

  it('names every reason once', () => {
    expect(notScoredReasons({ status: 'interrupted', invalidReasons: [] })).toEqual([t('result.invalidReason.interrupted')]);
    expect(notScoredReasons({ status: 'invalid', invalidReasons: ['interrupted', 'nothing_known', 'interrupted', 'also_unknown'] }))
      .toEqual([t('result.invalidReason.interrupted'), t('result.invalidReason.default')]);
  });
});

describe('the earlier results next to a run', () => {
  const a = buildAnalytics(personal, today, []);

  it('names the day of an older run and never uses that day or later ones', () => {
    for (const id of BATTERY_ORDER) {
      const older = personal.find((s) => s.assessmentId === id && s.localDate === '2026-12-01' && s.quality === 'usable');
      if (!older) continue;
      const line = recentLine(a, id, older)!;
      expect(line).toMatch(/of your last 14 results before Dec 1/);
      const until = buildAnalytics(personal.filter((s) => s.localDate <= '2026-12-01'), '2026-12-01', []);
      expect(recentLine(until, id, older)!.split(': ')[1]).toBe(line.split(': ')[1]);
    }
  });

  it('stays silent for practice, unverified runs and runs that were not scored', () => {
    const s = run('reaction_time');
    expect(recentLine(a, s.assessmentId, s)).not.toBeNull();
    expect(recentLine(a, s.assessmentId, { ...s, mode: 'single' })).toBeNull();
    expect(recentLine(a, s.assessmentId, { ...s, status: 'interrupted' })).toBeNull();
    expect(recentLine(a, s.assessmentId, { ...s, quality: 'invalid' })).toBeNull();
    expect(recentLine(a, s.assessmentId, { ...s, consistency: 'not_verifiable', consistencyReason: 'version' })).toBeNull();
  });

  it('gives a new phone or task version no range from the old one', () => {
    const s = { ...run('reaction_time'), localDate: today };
    expect(recentLine(a, s.assessmentId, { ...s, device: { ...s.device, installId: 'other' } }))
      .toBe(t('results.recentTooFew', { need: 7, n: 0 }));
    expect(recentLine(a, s.assessmentId, { ...s, assessmentVersion: '9.9.9' })).toBe(t('results.recentTooFew', { need: 7, n: 0 }));
  });

  it('never judges, in either language', () => {
    for (const language of ['en', 'tr'] as const) {
      setLanguage(language);
      const texts = BATTERY_ORDER.flatMap((id) => [
        recentText(id, { n: 14, range: { lo: 1, hi: 3, within: 8 } }, null), recentText(id, { n: 14, range: { lo: 1, hi: 3, within: 8 } }, '2026-12-01'),
      ]).concat(t('results.recentNote'), t('trends.recentLegend'));
      for (const text of texts) expect(text).not.toMatch(/usual|normal|better|worse|good|bad|olağan|iyi|kötü|daha/i);
    }
  });
});
