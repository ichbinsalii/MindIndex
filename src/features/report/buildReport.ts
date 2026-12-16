import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { SCORING_VERSION, earlyObservations, weekOverWeek } from '@/core/scoring-engine';
import { median } from '@/core/statistics';
import { lightColors } from '@/design-system/tokens/color';
import { buildAssociations } from '@/features/analytics/associations';
import type { Analytics } from '@/features/analytics/buildAnalytics';
import { LIFESTYLE_LABEL, LIFESTYLE_NOUN, formatLifestyle } from '@/features/analytics/format';
import { observationSentence, reportableObservations } from '@/features/rhythm/observationCopy';
import { formatDate, formatNumber, localeTag, lower, t } from '@/i18n';
import type { LifestyleLog, LifestyleVariable } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

/**
 * Printable personal report (PDF). Pure: the caller passes personal data only (never demo),
 * `today` and the generation time. Every number comes from the scoring engine or the person's
 * own log; missing days stay as dashes and are never filled in.
 */
export interface ReportInput {
  analytics: Analytics;
  logs: readonly LifestyleLog[];
  today: string;
  generatedAtUtc: string;
  /** Days covered by the daily tables, ending today. */
  periodDays?: number;
}

const LOG_COLUMNS: LifestyleVariable[] = ['sleepHours', 'shortVideoMin', 'screenTimeMin', 'stress', 'focus', 'mood', 'energy'];
const RATINGS = new Set<LifestyleVariable>(['stress', 'focus', 'mood', 'energy', 'fatigue', 'sleepQuality']);
const DASH = '—';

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

function taskValue(id: AssessmentId, v: number): string {
  switch (id) {
    case 'reaction_time':
      return t('common.ms', { n: fixed(v, 0) });
    case 'sustained_attention':
    case 'working_memory_nback':
      return `d′ ${fixed(v, 2)}`;
    case 'symbol_match':
      return t('common.perMin', { n: fixed(v, 1) });
  }
}

function logValue(variable: LifestyleVariable, v: number | null): string {
  if (v === null || !Number.isFinite(v)) return DASH;
  return RATINGS.has(variable) ? t('rhythm.week.rating', { n: formatNumber(v, 0) }) : formatLifestyle(variable, v);
}

function weeklyValue(variable: LifestyleVariable, v: number): string {
  return RATINGS.has(variable) ? t('rhythm.week.rating', { n: formatNumber(v, 1) }) : formatLifestyle(variable, v);
}

function indexOn(a: Analytics, date: string): number | null {
  const c = a.composites.find((x) => x.date === date)?.composite;
  return c && c.status === 'ok' ? c.index : null;
}

function taskValueOn(a: Analytics, id: AssessmentId, date: string): number | null {
  const d = a.tasks[id].dailyScores.find((x) => x.date === date);
  return d && Number.isFinite(d.value) ? d.value : null;
}

function medianIndex(a: Analytics, from: string, to: string): { value: number | null; n: number } {
  const values = a.composites
    .filter((c) => c.date >= from && c.date <= to && c.composite.status === 'ok')
    .map((c) => (c.composite.status === 'ok' ? c.composite.index : NaN))
    .filter(Number.isFinite);
  const m = values.length ? median(values) : null;
  return { value: m !== null && Number.isFinite(m) ? Math.round(m) : null, n: values.length };
}

export function buildReportHtml(input: ReportInput): string {
  const { analytics: a, logs, today } = input;
  const days = Math.max(7, input.periodDays ?? 28);
  const from = addDays(today, -(days - 1));
  const dates = Array.from({ length: days }, (_, i) => addDays(today, -i));
  const logByDate = new Map(logs.map((l) => [l.localDate, l]));
  const loggedDays = dates.filter((d) => {
    const l = logByDate.get(d);
    return l ? LOG_COLUMNS.some((v) => l[v] !== null) || l.sleepQuality !== null : false;
  }).length;
  const testedDays = dates.filter((d) => BATTERY_ORDER.some((id) => taskValueOn(a, id, d) !== null)).length;
  const c = lightColors;
  const h = escapeHtml;
  const date = (d: string) => h(formatDate(d, { day: 'numeric', month: 'short', weekday: 'short' }));

  // Summary
  const baseline =
    a.overallBaselineStatus === 'calibrating'
      ? t('report.baselineCalibrating', { done: a.calibrationDone, total: a.calibrationRequired })
      : t(a.overallBaselineStatus === 'provisional' ? 'report.baselineProvisional' : 'report.baselineEstablished');
  const thisWeek = medianIndex(a, addDays(today, -6), today);
  const lastWeek = medianIndex(a, addDays(today, -13), addDays(today, -7));
  const summaryRows: [string, string][] = [
    [t('report.baseline'), baseline],
    [t('report.period'), `${formatDate(from, { day: 'numeric', month: 'short' })} – ${formatDate(today, { day: 'numeric', month: 'short', year: 'numeric' })}`],
    [t('report.testedDays'), t('report.ofDays', { n: testedDays, m: days })],
    [t('report.loggedDays'), t('report.ofDays', { n: loggedDays, m: days })],
    [
      t('report.indexThisWeek'),
      thisWeek.value === null ? t('report.noIndex') : t('report.indexValue', { v: thisWeek.value, n: thisWeek.n }),
    ],
    [
      t('report.indexLastWeek'),
      lastWeek.value === null ? t('report.noIndex') : t('report.indexValue', { v: lastWeek.value, n: lastWeek.n }),
    ],
  ];

  // Daily tables, newest first, every date listed so gaps are visible.
  const taskHead = BATTERY_ORDER.map((id) => `<th>${h(t(`domains.${a.tasks[id].domain}`))}</th>`).join('');
  const taskRows = dates
    .map((d) => {
      const idx = indexOn(a, d);
      const cells = BATTERY_ORDER.map((id) => {
        const v = taskValueOn(a, id, d);
        return `<td>${v === null ? DASH : h(taskValue(id, v))}</td>`;
      }).join('');
      return `<tr><td class="date">${date(d)}</td><td class="strong">${idx === null ? DASH : idx}</td>${cells}</tr>`;
    })
    .join('');
  const logHead = LOG_COLUMNS.map((v) => `<th>${h(col(v))}</th>`).join('');
  const logRows = dates
    .map((d) => {
      const l = logByDate.get(d);
      const cells = LOG_COLUMNS.map((v) => `<td>${h(logValue(v, l ? l[v] : null))}</td>`).join('');
      return `<tr><td class="date">${date(d)}</td>${cells}</tr>`;
    })
    .join('');

  // Week over week
  const weeks = weekOverWeek(logs, today).filter(
    (w) => w.status === 'ok' && w.currentMedian !== null && w.previousMedian !== null,
  );
  const weekBlock = weeks.length
    ? `<table class="compact"><thead><tr><th></th><th>${h(t('report.lastWeekCol'))}</th><th>${h(t('report.thisWeekCol'))}</th></tr></thead><tbody>${weeks
        .map(
          (w) =>
            `<tr><td>${h(col(w.variable))}</td><td>${h(weeklyValue(w.variable, w.previousMedian as number))}</td><td class="strong">${h(weeklyValue(w.variable, w.currentMedian as number))}</td></tr>`,
        )
        .join('')}</tbody></table><p class="note">${h(t('rhythm.week.caveat'))}</p>`
    : `<p class="muted">${h(t('report.weekNotEnough'))}</p>`;

  // Observations and patterns
  const early = reportableObservations(earlyObservations(logs, today));
  const assoc = buildAssociations(a, logs);
  const patterns = assoc.analysis.tested
    .filter((x) => x.reportable)
    .sort((x, y) => Math.abs(y.rho) - Math.abs(x.rho));
  const findings = [
    ...early.map((o) => `<li>${h(observationSentence(o))}<span class="note">${h(t('rhythm.obs.caveat', { n: o.n }))}</span></li>`),
    ...patterns.map((p) => {
      const variable = p.variable in LIFESTYLE_NOUN ? t(LIFESTYLE_NOUN[p.variable as LifestyleVariable]) : p.variable;
      const sentence = t(`insights.pattern.${p.direction}`, { variable, domain: lower(t(`domains.${p.domain}`)) });
      return `<li>${h(sentence)}<span class="note">${h(t('insights.caveat', { n: p.n }))} ρ ${h(formatNumber(p.rho, 2))}</span></li>`;
    }),
  ];
  const findingsBlock = findings.length
    ? `<ul class="findings">${findings.join('')}</ul>`
    : `<p class="muted">${h(t('report.noFindings'))}</p>`;

  const generated = formatDate(input.generatedAtUtc.slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' });

  return `<!DOCTYPE html>
<html lang="${h(t('report.lang'))}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${h(t('report.title'))}</title>
<style>
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: ${c.text}; background: #ffffff; font: 10.5pt/1.45 -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif; font-variant-numeric: tabular-nums; }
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
  tr { break-inside: avoid; }
  table.summary td { font-size: 10pt; }
  table.compact { width: auto; min-width: 60%; }
  ul.findings { padding-left: 14pt; margin: 0; }
  ul.findings li { margin-bottom: 6pt; }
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
<p class="note">${h(t('today.indexCaption'))}</p>

<h2>${h(t('report.tasksTitle'))}</h2>
<table><thead><tr><th>${h(t('report.date'))}</th><th>MindIndex</th>${taskHead}</tr></thead><tbody>${taskRows}</tbody></table>
<p class="note">${h(t('report.tasksNote'))}</p>

<h2 class="page-break">${h(t('report.logTitle'))}</h2>
<table><thead><tr><th>${h(t('report.date'))}</th>${logHead}</tr></thead><tbody>${logRows}</tbody></table>
<p class="note">${h(t('report.logNote'))}</p>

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
