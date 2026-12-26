import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId, TrialRecord } from '@/core/assessment-engine/types';
import { DAY_COMPARISON_VERSION, SCORING_VERSION, roundShown, weekOverWeek, type DayComparison } from '@/core/scoring-engine';
import { lightColors } from '@/design-system/tokens/color';
import type { Analytics } from '@/features/analytics/buildAnalytics';
import { bandLabels, formatDifference, formatPoints, valueFormatter, type ComparisonOutcome } from '@/features/analytics/compareFormat';
import { comparisonSource, domainComparison, logPairComparisons, mixedSetups } from '@/features/analytics/dayComparisons';
import { LIFESTYLE_LABEL, formatLegacyRating, formatLifestyle } from '@/features/analytics/format';
import { formatShown, periodDetail, signalDetail } from '@/features/analytics/results';
import { taskPeriods } from '@/features/analytics/weeklySummary';
import { questions } from '@/features/research/questions';
import { formatDate, localeTag, t } from '@/i18n';
import type { StoredSession } from '@/services/database/repositories';
import {
  ACTIVE_ANALYSIS_KEYS,
  RATING_KEYS,
  type ActiveLifestyleVariable,
  type LifestyleLog,
  type LifestyleVariable,
} from '@/types/lifestyle';
import { addDays, localDateOf } from '@/utils/time';

/**
 * Printable personal report (PDF). Pure: the caller passes personal data only (never demo),
 * `today` and the generation time. Every number comes from the scoring engine or the person's
 * own log; missing days stay as dashes and are never filled in.
 */
export interface ReportInput {
  analytics: Analytics;
  /** The sessions `analytics` was built from; needed for the runs that were not scored. */
  sessions: readonly StoredSession[];
  logs: readonly LifestyleLog[];
  today: string;
  generatedAtUtc: string;
  /** Trials by session id, for the missed signals of the reaction runs in `reportReactionRuns`. */
  reactionTrials?: ReadonlyMap<string, readonly TrialRecord[]>;
  /** Days covered by the daily tables, ending today. */
  periodDays?: number;
}

const REPORT_DAYS = 28;

/** The reaction runs the daily table prints. Their trials are needed to state missed signals. */
export function reportReactionRuns(a: Analytics, today: string, periodDays = REPORT_DAYS): string[] {
  const from = addDays(today, -(periodDays - 1));
  return a.tasks.reaction_time.points.filter((p) => p.localDate >= from && p.localDate <= today).map((p) => p.sessionId);
}

// Preserve the daily-log order, followed by the two check-in ratings.
// Split the ten columns so the full labels fit on portrait A4.
const LOG_TABLES = [ACTIVE_ANALYSIS_KEYS.slice(0, 4), ACTIVE_ANALYSIS_KEYS.slice(4)];
const DASH = '—';

function hasLegacyRating(log: LifestyleLog): boolean {
  return RATING_KEYS.some((key) => Number.isFinite(log.legacyRatings[key]));
}

function hasReportValue(log: LifestyleLog): boolean {
  return ACTIVE_ANALYSIS_KEYS.some((key) => Number.isFinite(log[key])) || hasLegacyRating(log);
}

/** Short column names for printed tables; the app's labels are full questions. */
function col(v: LifestyleVariable): string {
  switch (v) {
    case 'sleepHours':
    case 'shortVideoMin':
    case 'screenTimeMin':
    case 'stress':
    case 'focus':
    case 'mood':
    case 'energy':
      return t(`report.col.${v}`);
    default:
      return t(LIFESTYLE_LABEL[v]);
  }
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Fixed decimals so a printed column lines up (the app trims trailing zeros). */
function fixed(v: number, digits: number): string {
  return new Intl.NumberFormat(localeTag(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
}

/** The same quantity, rounding and run length as on the screens; only the decimals are padded. */
function taskValue(id: AssessmentId, v: number, per = false): string {
  if (id === 'reaction_time') return t('common.ms', { n: fixed(roundShown(id, v), 0) });
  if (id === 'symbol_match') return t('common.perMin', { n: fixed(roundShown(id, v), 1) });
  return formatShown(id, v, per);
}

function logValue(variable: ActiveLifestyleVariable, v: number | null): string {
  return v === null || !Number.isFinite(v) ? DASH : formatLifestyle(variable, v);
}

/**
 * Null on a day without a result; a result whose counts are missing is named, not dashed. The notes
 * say what the value alone would hide: missed signals of a reaction run and limited quality.
 */
function taskCell(input: ReportInput, id: AssessmentId, date: string): { value: string; notes: string[] } | null {
  const own = input.analytics.tasks[id];
  const point = own.points.find((p) => p.localDate === date);
  if (!point) return null;
  const shown = own.shown.find((p) => p.localDate === date);
  const notes = point.quality === 'limited' ? [t('quality.limited')] : [];
  if (id === 'reaction_time') {
    const session = input.sessions.find((s) => s.id === point.sessionId);
    // The sample has no trials and never reaches the shared report; nothing is claimed about it.
    if (session && !session.isDemo) notes.unshift(signalDetail(session, input.reactionTrials?.get(point.sessionId) ?? []));
  }
  return { value: shown ? taskValue(id, shown.value) : t('results.noCounts'), notes };
}

export function buildReportHtml(input: ReportInput): string {
  const { analytics: a, sessions, logs, today } = input;
  const days = Math.max(7, input.periodDays ?? REPORT_DAYS);
  const from = addDays(today, -(days - 1));
  const dates = Array.from({ length: days }, (_, i) => addDays(today, -i));
  const logByDate = new Map(logs.map((l) => [l.localDate, l]));
  const loggedDays = dates.filter((d) => {
    const l = logByDate.get(d);
    return l !== undefined && hasReportValue(l);
  }).length;
  const testedDays = dates.filter((d) => BATTERY_ORDER.some((id) => a.tasks[id].points.some((p) => p.localDate === d))).length;
  const c = lightColors;
  const h = escapeHtml;
  const date = (d: string) => h(formatDate(d, { day: 'numeric', month: 'short', weekday: 'short' }));

  // Summary
  const baseline =
    a.overallBaselineStatus === 'calibrating'
      ? t('report.baselineCalibrating', { done: a.calibrationDone, total: a.calibrationRequired })
      : t(a.overallBaselineStatus === 'provisional' ? 'report.baselineProvisional' : 'report.baselineEstablished');
  const summaryRows: [string, string][] = [
    [t('report.baseline'), baseline],
    [t('report.period'), `${formatDate(from, { day: 'numeric', month: 'short' })} – ${formatDate(today, { day: 'numeric', month: 'short', year: 'numeric' })}`],
    [t('report.testedDays'), t('report.ofDays', { n: testedDays, m: days })],
    [t('report.loggedDays'), t('report.ofDays', { n: loggedDays, m: days })],
  ];
  const domain = (id: AssessmentId) => h(t(`domains.${a.tasks[id].domain}`));
  const periodRows = taskPeriods(a, sessions, from, today)
    .map((p) => `<tr><td>${domain(p.id)}</td><td class="strong">${p.median === null ? DASH : h(taskValue(p.id, p.median, true))}</td><td>${h(periodDetail(p))}</td></tr>`)
    .join('');

  // Daily tables, newest first, every date listed so gaps are visible.
  const taskHead = BATTERY_ORDER.map((id) => `<th>${domain(id)}<span class="note">${h(t(`domainUnits.${a.tasks[id].domain}`))}</span></th>`).join('');
  const taskRows = dates
    .map((d) => {
      const cells = BATTERY_ORDER.map((id) => {
        const cell = taskCell(input, id, d);
        return `<td>${cell ? `${h(cell.value)}${cell.notes.map((n) => `<span class="note">${h(n)}</span>`).join('')}` : DASH}</td>`;
      }).join('');
      return `<tr><td class="date">${date(d)}</td>${cells}</tr>`;
    })
    .join('');
  const logTables = LOG_TABLES.map((columns) => {
    const head = columns.map((v) => `<th>${h(col(v))}</th>`).join('');
    const body = dates.map((d) => {
      const log = logByDate.get(d);
      const cells = columns.map((v) => `<td>${h(logValue(v, log?.[v] ?? null))}</td>`).join('');
      return `<tr><td class="date">${date(d)}</td>${cells}</tr>`;
    }).join('');
    return `<table class="log"><thead><tr><th>${h(t('report.date'))}</th>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }).join('');

  // Historical values can coexist with current ratings for the same date and field.
  // Keep them out of the current cells and preserve fractional values from v1 backups.
  const legacyRows = dates.map((d) => {
    const log = logByDate.get(d);
    if (!log || !hasLegacyRating(log)) return '';
    const values = RATING_KEYS.flatMap((key) => {
      const value = log.legacyRatings[key];
      if (value === null || !Number.isFinite(value)) return [];
      return [`${h(col(key))} ${h(formatLegacyRating(value))}`];
    });
    return `<tr><td class="date">${date(d)}</td><td>${values.join(' · ')}</td></tr>`;
  }).join('');
  const legacyBlock = legacyRows
    ? `<h2>${h(t('report.legacyTitle'))}</h2><table class="legacy"><thead><tr><th>${h(t('report.date'))}</th><th>${h(t('report.legacyRatings'))}</th></tr></thead><tbody>${legacyRows}</tbody></table>`
    : '';

  // Week over week
  const weeks = weekOverWeek(logs, today).filter(
    (w) => w.status === 'ok' && w.currentMedian !== null && w.previousMedian !== null,
  );
  const weekBlock = weeks.length
    ? `<table class="compact"><thead><tr><th></th><th>${h(t('report.lastWeekCol'))}</th><th>${h(t('report.thisWeekCol'))}</th></tr></thead><tbody>${weeks
        .map(
          (w) =>
            `<tr><td>${h(col(w.variable))}</td><td>${h(logValue(w.variable, w.previousMedian))}</td><td class="strong">${h(logValue(w.variable, w.currentMedian))}</td></tr>`,
        )
        .join('')}</tbody></table><p class="note">${h(t('rhythm.week.caveat'))}</p>`
    : `<p class="muted">${h(t('report.weekNotEnough'))}</p>`;

  // Descriptive day comparisons (SCORING_SPEC §9.10): a fixed set, every row shown in a fixed
  // order whatever its result. No test, interval, strength label or ranking.
  const source = comparisonSource(a, logs);
  const compareRows: { title: string; comparison: DayComparison | null; variable: ActiveLifestyleVariable; outcome: ComparisonOutcome; mixed: boolean }[] = [
    ...questions.map((q) => {
      const comparison = domainComparison(source, q.variable, q.domain);
      return {
        title: t('compare.pairTitle', { variable: t(`lifestyle.short.${q.variable}`), outcome: t(`domains.${q.domain}`) }),
        comparison,
        variable: q.variable,
        outcome: { kind: 'task', label: t(`domains.${q.domain}`) } as const,
        mixed: comparison !== null && mixedSetups(source, q.variable, q.domain, comparison),
      };
    }),
    ...logPairComparisons(source).map((p) => ({
      title: t('compare.pairTitle', { variable: t(`lifestyle.short.${p.variable}`), outcome: t(`lifestyle.short.${p.outcome}`) }),
      comparison: p.comparison,
      variable: p.variable,
      outcome: { kind: 'log', label: t(`lifestyle.short.${p.outcome}`), variable: p.outcome } as const,
      mixed: false,
    })),
  ];
  // Each group cell: its days, then (when the group is large enough to describe) the median and the
  // middle half in the outcome's own unit. Task points carry the word "points" explicitly.
  const group = (g: DayComparison['low'], label: string, outcome: ComparisonOutcome) => {
    const head = `${h(label)} · ${h(t('report.compareDays', { n: g.n }))}`;
    if (g.median === null || g.q1 === null || g.q3 === null) return head;
    const median = outcome.kind === 'task' ? formatPoints(g.median, true) : valueFormatter(outcome)(g.median);
    const lo = outcome.kind === 'task' ? formatPoints(g.q1) : valueFormatter(outcome)(g.q1);
    const hi = outcome.kind === 'task' ? formatPoints(g.q3, true) : valueFormatter(outcome)(g.q3);
    return `${head}<span class="note">${h(t('compare.median', { value: median }))}</span><span class="note">${h(t('compare.spread', { lo, hi }))}</span>`;
  };
  // Completeness of one comparison, the same counts the Insights disclosure lists.
  const counts = (c: DayComparison) =>
    `<span class="note">${h(t('report.compareCounts', {
      outcome: c.daysWithOutcome,
      exposure: c.daysWithExposure,
      paired: c.daysPaired,
      middle: c.daysInMiddle,
      excluded: c.daysExcludedByRule,
    }))}</span>`;
  const firstComparison = compareRows.find((r) => r.comparison)?.comparison ?? null;
  // With no paired day anywhere there is nothing to describe; otherwise every fixed row is shown.
  const anyPaired = compareRows.some((r) => (r.comparison?.daysPaired ?? 0) > 0);
  const findingsBlock = firstComparison && anyPaired
    ? `<p class="note">${h(t('compare.fixed'))} ${h(t('compare.sameDay'))}</p><p class="note">${h(t('report.compareWindow', {
        start: formatDate(firstComparison.windowStart, { day: 'numeric', month: 'short' }),
        end: formatDate(firstComparison.windowEnd, { day: 'numeric', month: 'short', year: 'numeric' }),
        n: firstComparison.windowDays,
        min: firstComparison.minPerGroup,
      }))} ${h(t('compare.pointsNote'))} ${h(t('compare.rounding'))} ${h(t('insights.methodVersion', { version: DAY_COMPARISON_VERSION }))}</p><table class="compare"><thead><tr><th></th><th>${h(t('report.compareLow'))}</th><th>${h(t('report.compareHigh'))}</th><th>${h(t('report.compareDifference'))}</th></tr></thead><tbody>${compareRows
        .map(({ title, comparison: c, variable, outcome, mixed }) => {
          if (!c) return '';
          const labels = bandLabels(variable);
          const diff = c.status === 'ok' && c.difference !== null
            ? `<td class="strong">${h(formatDifference(outcome, c.difference))}${mixed ? `<span class="note">${h(t('compare.mixed'))}</span>` : ''}</td>`
            : `<td class="muted">${h(t('report.compareNotEnough'))}</td>`;
          return `<tr><td>${h(title)}${counts(c)}</td><td>${group(c.low, labels.low, outcome)}</td><td>${group(c.high, labels.high, outcome)}</td>${diff}</tr>`;
        })
        .join('')}</tbody></table>`
    : `<p class="muted">${h(t('report.noFindings'))}</p>`;

  const generated = formatDate(localDateOf(input.generatedAtUtc) ?? today, { day: 'numeric', month: 'long', year: 'numeric' });
  // Chart context (P0-4 §4, D-060 R1.4): when counting rules or the dataset itself changed.
  const contextItems = [
    ...a.consistencyCheckDates.map((d) => [d, t('report.contextConsistency')] as const),
    ...a.restoreDates.map((d) => [d, t('report.contextRestore')] as const),
  ]
    .sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))
    .map(([d, label]) => `${formatDate(d, { day: 'numeric', month: 'short', year: 'numeric' })} ${label}`);
  const contextBlock = contextItems.length
    ? `<p class="note">${h(t('report.context', { items: contextItems.join('; ') }))}</p>`
    : '';

  return `<!DOCTYPE html>
<html lang="${h(t('report.lang'))}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${h(t('report.title'))}</title>
<style>
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: ${c.text}; background: ${c.printPaper}; font: 10.5pt/1.45 -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif; font-variant-numeric: tabular-nums; }
  header { border-bottom: 1px solid ${c.outline}; padding-bottom: 10pt; margin-bottom: 14pt; }
  .brand { letter-spacing: 3pt; font-size: 8.5pt; color: ${c.textSecondary}; font-weight: 600; }
  h1 { font-family: Georgia, 'Times New Roman', serif; font-weight: 400; font-size: 24pt; margin: 4pt 0 2pt; }
  h2 { font-size: 11.5pt; margin: 18pt 0 6pt; padding-bottom: 3pt; border-bottom: 1px solid ${c.hairline}; break-after: avoid; }
  p { margin: 0 0 6pt; }
  .muted, .note { color: ${c.textSecondary}; }
  .note { display: block; font-size: 8.5pt; margin-top: 1pt; }
  .meta { color: ${c.textSecondary}; font-size: 9pt; }
  .notice { border-left: 2px solid ${c.accent}; padding: 4pt 8pt; margin: 10pt 0 0; font-size: 9pt; color: ${c.textSecondary}; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; }
  th { text-align: right; font-weight: 600; color: ${c.textSecondary}; padding: 4pt 4pt; border-bottom: 1px solid ${c.outline}; vertical-align: bottom; }
  td { text-align: right; padding: 3pt 4pt; border-bottom: 1px solid ${c.hairline}; }
  th:first-child, td:first-child { text-align: left; }
  td.date { white-space: nowrap; color: ${c.textSecondary}; }
  .strong { font-weight: 600; color: ${c.text}; }
  .strong .note { font-weight: 400; }
  tr { break-inside: avoid; }
  table.summary td { font-size: 10pt; }
  table.compact { width: auto; min-width: 60%; }
  table.log + table.log { margin-top: 14pt; }
  table.log td { white-space: nowrap; }
  table.legacy th, table.legacy td { text-align: left; }
  table.legacy td:last-child { overflow-wrap: anywhere; }
  thead { display: table-header-group; }
  table.compare td { vertical-align: top; }
  .page-break { break-before: page; }
  footer { margin-top: 18pt; padding-top: 8pt; border-top: 1px solid ${c.hairline}; font-size: 8pt; color: ${c.textTertiary}; }
</style>
</head>
<body>
<header>
  <div class="brand">MINDINDEX</div>
  <h1>${h(t('report.title'))}</h1>
  <div class="meta">${h(t('report.generated', { date: generated }))}</div>
  <p class="notice">${h(t('report.notice'))}</p>
</header>

<h2>${h(t('report.summary'))}</h2>
<table class="summary"><tbody>${summaryRows.map(([k, v]) => `<tr><td>${h(k)}</td><td class="strong">${h(v)}</td></tr>`).join('')}</tbody></table>

<h2>${h(t('report.periodTitle'))}</h2>
<table class="compact period"><thead><tr><th>${h(t('report.task'))}</th><th>${h(t('report.median'))}</th><th>${h(t('report.days'))}</th></tr></thead><tbody>${periodRows}</tbody></table>
<p class="note">${h(t('week.medianNote'))}</p>

<h2>${h(t('report.tasksTitle'))}</h2>
<table><thead><tr><th>${h(t('report.date'))}</th>${taskHead}</tr></thead><tbody>${taskRows}</tbody></table>
<p class="note">${h(t('report.tasksNote'))}</p>
${contextBlock}

<h2 class="page-break">${h(t('report.logTitle'))}</h2>
<p class="note">${h(t('report.logNote'))}</p>
${logTables}
${legacyBlock}

<h2>${h(t('rhythm.week.title'))}</h2>
${weekBlock}

<h2>${h(t('report.findingsTitle'))}</h2>
${findingsBlock}

<h2>${h(t('report.methodTitle'))}</h2>
<p>${h(t('report.method1'))}</p>
<p>${h(t('report.method2'))}</p>
<p>${h(t('report.method3'))}</p>

<footer>${h(t('report.footer', { version: SCORING_VERSION, sessions: a.totalSessions }))}</footer>
</body>
</html>`;
}
