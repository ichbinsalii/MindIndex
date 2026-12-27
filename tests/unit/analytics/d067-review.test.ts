/** Findings of the D-067 review (AGENT_BOARD.md, 2026-12-22), each as a test that failed before the fix. */
import type { TrialRecord } from '@/core/assessment-engine/types';
import { addDays, resultCounts } from '@/core/scoring-engine';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { measureConsistencyImpact } from '@/features/analytics/consistencyImpact';
import { comparisonSource, domainComparison, mixedSetups } from '@/features/analytics/dayComparisons';
import { periodValue } from '@/features/analytics/results';
import { taskPeriods } from '@/features/analytics/weeklySummary';
import { bannerLines } from '@/features/data/IntegrityNotice';
import { buildReportHtml, escapeHtml, reportReactionRuns } from '@/features/report/buildReport';
import { setLanguage, t } from '@/i18n';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

import { countMetrics, countRun, countTrials, reactionRun } from '../../helpers/countRuns';

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => ({ router: {} }));
jest.mock('@/features/data/hooks', () => ({}));
jest.mock('@/stores/preferences', () => ({ usePreferences: (select: (s: { demoMode: boolean }) => unknown) => select({ demoMode: false }) }));

const generatedAtUtc = '2026-12-23T18:00:00.000Z';
const dates = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i)!);

beforeEach(() => setLanguage('en'));
afterAll(() => setLanguage('en'));

it('1: states no counts for a run whose number of targets is not the planned one', () => {
  const id = 'working_memory_nback' as const;
  // 16 targets instead of 8 among 26 letters, 4 found, no needless tap: both rates come back whole.
  const { metrics } = countMetrics(id, countTrials(id, 'daily', 12, 0, { targets: 16, others: 10 }));
  expect(metrics).toMatchObject({ scored_trial_count: 26, nback_hit_rate: 0.25, nback_false_alarm_rate: 0 });
  expect(resultCounts({ assessmentId: id, mode: 'daily', metrics })).toBeNull();
});

describe('3: a change of phone inside a day comparison', () => {
  const today = '2026-12-23';
  const id = 'sustained_attention' as const;
  const logs = dates('2026-12-01', 22).map((date, i) => ({ ...emptyLog(date, ''), shortVideoMin: i % 2 ? 10 : 70 }));
  const runs = (second: string) => dates('2026-12-01', 22).map((date, i) => countRun(id, date, i < 15 ? 2 : 6, 1, { install: i < 15 ? 'A' : second }));
  const report = (sessions: ReturnType<typeof runs>) =>
    buildReportHtml({ analytics: buildAnalytics(sessions, today, []), sessions, logs, today, generatedAtUtc });

  it.each(['en', 'tr'] as const)('is named beside the difference in the report (%s)', (lang) => {
    setLanguage(lang);
    const note = escapeHtml(t('compare.mixed'));
    expect(report(runs('B'))).toContain(note);
    expect(report(runs('A'))).not.toContain(note);
  });

  it('is found in the installation and in the task version', () => {
    const mixed = (sessions: ReturnType<typeof runs>) => {
      const source = comparisonSource(buildAnalytics(sessions, today, []), logs);
      return mixedSetups(source, 'shortVideoMin', 'attention', domainComparison(source, 'shortVideoMin', 'attention')!);
    };
    expect(mixed(runs('A'))).toBe(false);
    expect(mixed(runs('B'))).toBe(true);
    // A task version has its own baseline (D-080): seven runs of a new one have no value yet, twenty do.
    const versions = (n: number) => dates('2026-12-01', 22 + n).map((date, i) =>
      countRun(id, date, 2 + (i % 3), 1, { assessmentVersion: i < 15 ? '1.0.0' : '9.9.9' }));
    expect(mixed(versions(0))).toBe(false);
    const long = versions(20);
    const kept = long.map(({ localDate }, i) => ({ ...emptyLog(localDate, ''), shortVideoMin: i % 2 ? 10 : 70 }));
    const source = comparisonSource(buildAnalytics(long, '2027-01-12', []), kept);
    expect(mixedSetups(source, 'shortVideoMin', 'attention', domainComparison(source, 'shortVideoMin', 'attention')!)).toBe(true);
  });

  it('is judged by the days in the two groups and the baselines behind them only', () => {
    const mixed = (sessions: ReturnType<typeof runs>, kept: readonly LifestyleLog[], at: string) => {
      const source = comparisonSource(buildAnalytics(sessions, at, []), kept);
      const comparison = domainComparison(source, 'shortVideoMin', 'attention')!;
      expect(comparison.status).toBe('ok');
      return mixedSetups(source, 'shortVideoMin', 'attention', comparison);
    };
    // The only run from B falls on a day between the two bands, so no value of it is in the difference.
    const days = dates('2026-12-01', 30);
    const lastFromB = days.map((date, i) => countRun(id, date, 2 + (i % 3), 1, { install: i < 29 ? 'A' : 'B' }));
    const video = (last: number | null) => days.map((date, i) => ({ ...emptyLog(date, ''), shortVideoMin: i < 29 ? (i % 2 ? 10 : 70) : last }));
    expect(mixed(lastFromB, video(45), '2026-12-31')).toBe(false);
    expect(mixed(lastFromB, video(null), '2026-12-31')).toBe(false);
    expect(mixed(lastFromB, video(70), '2026-12-31')).toBe(true);
    // Codex's second case: every logged day is from B, but the points still refer to A's baseline.
    const both = dates('2026-12-01', 29).map((date, i) => countRun(id, date, i < 15 ? 2 : 6, 1, { install: i < 15 ? 'A' : 'B' }));
    const onlyB = dates('2026-12-16', 14).map((date, i) => ({ ...emptyLog(date, ''), shortVideoMin: i % 2 ? 10 : 70 }));
    expect(mixed(both, onlyB, '2026-12-30')).toBe(true);
  });

  it('has nothing to say for a task without results', () => {

    const source = comparisonSource(buildAnalytics(runs('B'), today, []), logs);
    expect(mixedSetups(source, 'shortVideoMin', 'reaction', domainComparison(source, 'shortVideoMin', 'reaction')!)).toBe(false);
  });
});

it.each(['en', 'tr'] as const)('4: the report names missed signals and limited quality below a reaction time (%s)', (lang) => {
  setLanguage(lang);
  const today = '2026-12-23';
  const run = reactionRun(today, 9, 6, 'fair');
  expect(run).toMatchObject({ status: 'completed', quality: 'limited', metrics: { rt_median_ms: 300 } });
  const analytics = buildAnalytics([run], today, []);
  expect(reportReactionRuns(analytics, today)).toEqual([run.id]);
  const report = (reactionTrials?: Map<string, TrialRecord[]>) => buildReportHtml({ analytics, sessions: [run], logs: [], today, generatedAtUtc, reactionTrials });
  const notes = (first: string) => `<span class="note">${escapeHtml(first)}</span><span class="note">${escapeHtml(t('quality.limited'))}</span></td>`;
  expect(report(new Map([[run.id, run.trials]]))).toContain(`${t('common.ms', { n: 300 })}${notes(t('results.reaction', { missed: 6, n: 15 }))}`);
  // Without the trials it says so instead of leaving the value alone.
  expect(report()).toContain(notes(t('results.noSignals')));
});

it.each(['en', 'tr'] as const)('6: the notice claims nothing about medians it did not compare (%s)', (lang) => {
  setLanguage(lang);
  const id = 'sustained_attention' as const;
  const sessions = [
    countRun(id, '2026-12-01', 0, 0),
    { ...countRun(id, '2026-12-02', 4, 0), consistency: 'not_verifiable' as const, consistencyReason: 'version' as const },
  ];
  const summary = measureConsistencyImpact({ sessions, logs: [], recalibrations: [], eventDate: '2026-12-02' });
  expect(summary).toMatchObject({ status: 'determined', task: { displayedChanged: 0, lost: 0 }, event: { excluded: 1 } });
  const median = (all: typeof sessions) => taskPeriods(buildAnalytics(all, '2026-12-02', []), all, '2026-12-01', '2026-12-02').find((p) => p.id === id)!.median;
  expect([median(sessions), median(sessions.map((s) => ({ ...s, consistency: 'consistent' as const })))]).toEqual([0, 2]);
  const text = bannerLines({ kind: 'migration', summary }).join(' ');
  expect(text).toMatch(lang === 'en' ? /Medians .* can differ/ : /Medyanlar .* farklı olabilir/);
  expect(text).not.toMatch(/No score you can see|Gördüğün hiçbir puan/);
});

it('7: a median of runs of different length says what it is counted per', () => {
  const id = 'working_memory_nback' as const;
  const sessions = [countRun(id, '2026-12-22', 3, 0, { mode: 'full' })];
  const a = buildAnalytics(sessions, '2026-12-23', []);
  const period = taskPeriods(a, sessions, '2026-12-17', '2026-12-23').find((p) => p.id === id)!;
  expect(periodValue(id, period)).toBe('1.6 mistakes per 26 letters');
  expect(buildReportHtml({ analytics: a, sessions, logs: [], today: '2026-12-23', generatedAtUtc })).toContain('<td class="strong">1.6 mistakes per 26 letters</td>');
});
