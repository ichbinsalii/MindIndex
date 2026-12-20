import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import { buildReportHtml, escapeHtml } from '@/features/report/buildReport';
import { formatNumber, setLanguage, t } from '@/i18n';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

const today = '2026-12-14';
const generatedAtUtc = '2026-12-14T18:00:00.000Z';

function rows(html: string, section: string): string[] {
  const start = html.indexOf(section);
  const body = html.slice(start, html.indexOf('</tbody>', start));
  return body.split('<tr>').slice(2); // skip the text before the table and the header row
}

describe('personal report', () => {
  afterEach(() => setLanguage('en'));

  it('lists every day of the period, newest first, and shows missed days as dashes', () => {
    const { sessions, logs } = generateDemo(today);
    // Drop two days entirely: no session and no log.
    const gaps = new Set(['2026-12-10', '2026-12-11']);
    const s = sessions.filter((x) => !gaps.has(x.localDate));
    const l = logs.filter((x) => !gaps.has(x.localDate));
    const html = buildReportHtml({ analytics: buildAnalytics(s, today, []), logs: l, today, generatedAtUtc });

    const taskRows = rows(html, 'Daily results');
    const logRows = rows(html, 'Daily log');
    expect(taskRows).toHaveLength(28);
    expect(logRows).toHaveLength(28);
    // Rows run from today back; index 3 and 4 are Dec 11 and Dec 10.
    for (const i of [3, 4]) {
      expect(taskRows[i]!.match(/<td>—<\/td>/g)).toHaveLength(4);
      expect(logRows[i]!.match(/<td>—<\/td>/g)).toHaveLength(4);
    }
    expect(taskRows[0]!.match(/<td>—<\/td>/g) ?? []).toHaveLength(0);
  });

  it('never prints NaN, undefined, Infinity or a raw key', () => {
    const { sessions, logs } = generateDemo(today);
    const html = buildReportHtml({ analytics: buildAnalytics(sessions, today, []), logs, today, generatedAtUtc });
    expect(html).not.toMatch(/NaN|undefined|Infinity|null|report\.\w+/);
    expect(html).toContain('It is not a medical test and does not diagnose anything.');
    expect(html).toContain('score-');
  });

  it('works with no data at all and says what is missing', () => {
    const html = buildReportHtml({ analytics: buildAnalytics([], today, []), logs: [], today, generatedAtUtc });
    expect(html).toContain('Being established (0 of');
    expect(html).toContain('Not available yet');
    expect(html).toContain(t('report.noFindings'));
    expect(html).toContain('At least 3 logged days in each week');
    expect(html).not.toMatch(/NaN|undefined/);
  });

  it('uses the active language', () => {
    setLanguage('tr');
    const html = buildReportHtml({ analytics: buildAnalytics([], today, []), logs: [], today, generatedAtUtc });
    expect(html).toContain('<html lang="tr">');
    expect(html).toContain('Kişisel rapor');
    expect(html).toContain('teşhis koymaz');
  });

  it('is deterministic for the same input', () => {
    const { sessions, logs } = generateDemo(today);
    const a = buildAnalytics(sessions, today, []);
    expect(buildReportHtml({ analytics: a, logs, today, generatedAtUtc })).toBe(
      buildReportHtml({ analytics: a, logs, today, generatedAtUtc }),
    );
  });

  function report(logs: LifestyleLog[], periodDays = 14) {
    return buildReportHtml({
      analytics: buildAnalytics([], today, []), logs, today, generatedAtUtc, periodDays,
    });
  }

  function logTables(html: string): string[][] {
    return html.split('<table class="log">').slice(1).map((table) =>
      table.slice(0, table.indexOf('</tbody>')).split('<tr>').slice(2),
    );
  }

  it('prints all ten fields in order and retains zero and gaps in both tables', () => {
    const log = {
      ...emptyLog(today, generatedAtUtc),
      sleepQuality: 0, stress: 1, fatigue: 2, focus: 3,
      sleepHours: 0, screenTimeMin: 0, shortVideoMin: 15, workHours: 2,
      energy: 4, mood: 10,
    };
    const html = report([log]);
    const tables = logTables(html);
    expect(tables).toHaveLength(2);
    expect(tables[0]).toHaveLength(14);
    expect(tables[1]).toHaveLength(14);
    expect(tables[0]![0]).toContain('<td>0/10</td><td>1/10</td><td>2/10</td><td>3/10</td>');
    expect(tables[1]![0]).toContain('<td>0 h</td><td>0 min</td><td>15 min</td><td>2 h</td><td>4/10</td><td>10/10</td>');
    expect(tables[0]![1]!.match(/<td>—<\/td>/g)).toHaveLength(4);
    expect(tables[1]![1]!.match(/<td>—<\/td>/g)).toHaveLength(6);
    expect(html).toContain('<th>Sleep quality</th>');
    expect(html).toContain('<th>Mental fatigue</th>');
    expect(html).toContain('<th>Study or work</th>');
    expect(html).not.toContain(t('report.legacyTitle'));
  });

  it.each(['en', 'tr'] as const)('keeps overlapping and legacy-only ratings separate in %s', (language) => {
    setLanguage(language);
    const mixed = emptyLog(today, generatedAtUtc);
    mixed.focus = 0;
    mixed.legacyRatings.focus = 4;
    const old = emptyLog(addDays(today, -1), generatedAtUtc);
    old.legacyRatings.sleepQuality = 2.75;
    const html = report([mixed, old]);
    const tables = logTables(html);
    expect(tables[0]![0]).toContain('<td>0/10</td>');
    expect(tables[0]![0]).not.toContain('/5');
    expect(tables[0]![1]!.match(/<td>—<\/td>/g)).toHaveLength(4);
    expect(html).toContain(t('report.legacyTitle'));
    expect(html).toContain(t('report.logNote'));
    expect(html).toContain(t('rhythm.week.legacyRating', { n: '4' }));
    expect(html).toContain(t('rhythm.week.legacyRating', { n: '2.75' }));
    expect(html).toContain(`<td>${t('report.loggedDays')}</td><td class="strong">${t('report.ofDays', { n: 2, m: 14 })}</td>`);
    expect(html).not.toMatch(/undefined|NaN|report\.\w+/);
  });

  it('counts visible values once per date and excludes empty or retired-only dates', () => {
    const logs = Array.from({ length: 7 }, (_, i) => emptyLog(addDays(today, -i), generatedAtUtc));
    logs[0]!.fatigue = 0;
    logs[1]!.workHours = 0;
    logs[2]!.sleepQuality = 0;
    logs[3]!.energy = 0;
    logs[4]!.legacyRatings.mood = 3;
    logs[5]!.activityMin = 30;
    logs[5]!.caffeineCups = 2;
    logs[5]!.longVideoMin = 60;
    const html = report(logs, 7);
    expect(html).toContain('<td>Days with a log</td><td class="strong">5 of 7</td>');
    expect(html).not.toContain('Physical activity');
    expect(html).not.toContain('Caffeine');
    expect(html).not.toContain('Long-form video');
  });

  it.each(['en', 'tr'] as const)('uses current ratings only for weekly medians in %s', (language) => {
    setLanguage(language);
    const logs = Array.from({ length: 14 }, (_, i) => {
      const log = emptyLog(addDays(today, -i), generatedAtUtc);
      log.legacyRatings.focus = 1;
      log.legacyRatings.stress = 5;
      if (i % 7 < 4) log.focus = (i < 7 ? 6 : 2) + i % 7;
      return log;
    });
    const html = report(logs);
    const weekly = html.split('<table class="compact">')[1]!.split('</table>')[0]!;
    expect(weekly).toContain(`<td>${formatNumber(3.5, 1)}/10</td>`);
    expect(weekly).toContain(`<td class="strong">${formatNumber(7.5, 1)}/10</td>`);
    expect(weekly).not.toContain('/5');
    expect(weekly).not.toContain(t('report.col.stress'));

    for (const log of logs) log.focus = null;
    const legacyOnly = report(logs);
    expect(legacyOnly).toContain(t('report.weekNotEnough'));
    expect(legacyOnly).toContain(t('report.noFindings'));
    expect(legacyOnly).not.toContain('<table class="compact">');
  });

  it('does not substitute historical ratings for missing observation outcomes', () => {
    const logs = Array.from({ length: 14 }, (_, i) => {
      const log = emptyLog(addDays(today, -i), generatedAtUtc);
      log.shortVideoMin = i * 15;
      log.legacyRatings.stress = i < 7 ? 1 : 5;
      log.legacyRatings.focus = i < 7 ? 5 : 1;
      return log;
    });
    const html = report(logs);
    expect(html).toContain(t('report.noFindings'));
    expect(html).not.toContain('<table class="compare">');
    expect(html).toContain('<table class="compact">');
  });

  it('reports the fixed day comparisons in a fixed order, descriptively, with no inferential figures', () => {
    const { sessions, logs } = generateDemo(today);
    const html = buildReportHtml({ analytics: buildAnalytics(sessions, today, []), logs, today, generatedAtUtc });
    expect(html).toContain(`<h2>${t('report.findingsTitle')}</h2>`);
    expect(html).toContain('<table class="compare">');
    expect(html).toContain(t('compare.fixed'));
    // Correction 2: rounded medians and differences are explained, not forced to agree.
    expect(html).toContain(t('compare.rounding'));
    const body = html.slice(html.indexOf('<table class="compare">'), html.indexOf('</table>', html.indexOf('<table class="compare">')));
    const titles = [...body.matchAll(/<tr><td>([^<]+)<\/td>/g)].map((m) => m[1]);
    expect(titles).toEqual([
      t('compare.pairTitle', { variable: t('lifestyle.short.shortVideoMin'), outcome: t('domains.attention') }),
      t('compare.pairTitle', { variable: t('lifestyle.short.sleepHours'), outcome: t('domains.working_memory') }),
      t('compare.pairTitle', { variable: t('lifestyle.short.stress'), outcome: t('domains.processing_speed') }),
      t('compare.pairTitle', { variable: t('lifestyle.short.shortVideoMin'), outcome: t('lifestyle.short.stress') }),
      t('compare.pairTitle', { variable: t('lifestyle.short.shortVideoMin'), outcome: t('lifestyle.short.focus') }),
      t('compare.pairTitle', { variable: t('lifestyle.short.sleepHours'), outcome: t('lifestyle.short.focus') }),
      t('compare.pairTitle', { variable: t('lifestyle.short.screenTimeMin'), outcome: t('lifestyle.short.sleepHours') }),
    ]);
    expect(html).not.toMatch(/ρ|\bq =|p-value|significan|Weak pattern|Moderate pattern|Clear pattern/);
    expect(html).not.toMatch(/caused by|because of|damaged/i);
  });

  it('shows ratings as entered and escapes HTML', () => {
    const log = { ...emptyLog(today, generatedAtUtc), focus: 4, mood: 2 };
    const html = buildReportHtml({ analytics: buildAnalytics([], today, []), logs: [log], today, generatedAtUtc });
    expect(rows(html, 'Daily log')[0]).toContain('<td>4/10</td>');
    expect(escapeHtml(`<b>"x" & 'y'</b>`)).toBe('&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
  });
});
