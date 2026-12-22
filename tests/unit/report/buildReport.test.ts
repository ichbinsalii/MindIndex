import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { formatShown, periodDetail, periodValue } from '@/features/analytics/results';
import { taskPeriods } from '@/features/analytics/weeklySummary';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import { buildReportHtml, escapeHtml } from '@/features/report/buildReport';
import { formatDate, formatNumber, setLanguage, t } from '@/i18n';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

const today = '2026-12-14';
const generatedAtUtc = '2026-12-14T18:00:00.000Z';

/** The value of a cell; notes below it are not captured. */
const CELL = /<td>([^<]*)(?:<span[^>]*>[^<]*<\/span>)*<\/td>/g;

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
    const html = buildReportHtml({ analytics: buildAnalytics(s, today, []), sessions: s, logs: l, today, generatedAtUtc });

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

  it('names the consistency-check and backup-restore dates as context, in date order, in both languages (D-060 R1.4)', () => {
    const { sessions, logs } = generateDemo(today);
    const plain = buildReportHtml({ analytics: buildAnalytics(sessions, today, []), sessions: sessions, logs, today, generatedAtUtc });
    expect(plain).not.toContain(t('report.context', { items: '' }).trim());
    for (const lang of ['en', 'tr'] as const) {
      setLanguage(lang);
      const analytics = buildAnalytics(sessions, today, [], ['2026-12-05'], ['2026-12-01', '2026-12-01']);
      expect(analytics.restoreDates).toEqual(['2026-12-01']);
      const html = buildReportHtml({ analytics, sessions, logs, today, generatedAtUtc });
      const day = (d: string) => formatDate(d, { day: 'numeric', month: 'short', year: 'numeric' });
      const items = `${day('2026-12-01')} ${t('report.contextRestore')}; ${day('2026-12-05')} ${t('report.contextConsistency')}`;
      expect(html).toContain(escapeHtml(t('report.context', { items })));
    }
  });

  it('never prints NaN, undefined, Infinity or a raw key', () => {
    const { sessions, logs } = generateDemo(today);
    const html = buildReportHtml({ analytics: buildAnalytics(sessions, today, []), sessions: sessions, logs, today, generatedAtUtc });
    expect(html).not.toMatch(/NaN|undefined|Infinity|null|report\.\w+/);
    expect(html).toContain('It is not a medical test and does not diagnose anything.');
    expect(html).toContain('score-');
  });

  it('works with no data at all and says what is missing', () => {
    const html = buildReportHtml({ analytics: buildAnalytics([], today, []), sessions: [], logs: [], today, generatedAtUtc });
    expect(html).toContain('Being established (0 of');
    expect(html.match(/0 usable days/g)).toHaveLength(4);
    expect(html).toContain(t('report.noFindings'));
    expect(html).toContain('At least 3 logged days in each week');
    expect(html).not.toMatch(/NaN|undefined/);
  });

  it('uses the active language', () => {
    setLanguage('tr');
    const html = buildReportHtml({ analytics: buildAnalytics([], today, []), sessions: [], logs: [], today, generatedAtUtc });
    expect(html).toContain('<html lang="tr">');
    expect(html).toContain('Kişisel rapor');
    expect(html).toContain('teşhis koymaz');
  });

  it('is deterministic for the same input', () => {
    const { sessions, logs } = generateDemo(today);
    const a = buildAnalytics(sessions, today, []);
    expect(buildReportHtml({ analytics: a, sessions, logs, today, generatedAtUtc })).toBe(
      buildReportHtml({ analytics: a, sessions, logs, today, generatedAtUtc }),
    );
  });

  it('shows the same results as the screens, per task, and no total score (D-067)', () => {
    const demo = generateDemo(today).sessions;
    const logs: LifestyleLog[] = [];
    // The latest past day on which all four tasks have a usable result.
    const back = Array.from({ length: 27 }, (_, i) => i + 1)
      .find((i) => demo.filter((s) => s.localDate === addDays(today, -i) && s.quality === 'usable').length === 4)!;
    const on = (id: string) => demo.find((s) => s.assessmentId === id && s.localDate === addDays(today, -back))!;
    const lost = on('working_memory_nback');
    const old = on('sustained_attention');
    const sessions = demo.map((s) =>
      s === lost ? { ...s, status: 'interrupted' as const, quality: 'invalid' as const, invalidReasons: ['interrupted'] }
      : s === old ? { ...s, metrics: { dprime: s.metrics.dprime } } : s);
    for (const lang of ['en', 'tr'] as const) {
      setLanguage(lang);
      const a = buildAnalytics(sessions, today, []);
      const html = buildReportHtml({ analytics: a, sessions, logs, today, generatedAtUtc });
      const body = html.slice(html.indexOf('</header>'), html.indexOf('<footer>'));
      expect(body).not.toMatch(/MindIndex|d′|olağan|usual/);

      const daily = rows(html, t('report.tasksTitle'));
      daily.forEach((row, i) => {
        const cells = [...row.matchAll(CELL)].map((m) => m[1]);
        BATTERY_ORDER.forEach((id, k) => {
          const point = a.tasks[id].shown.find((p) => p.localDate === addDays(today, -i));
          if (point) expect(cells[k]!.replace(/([.,])0(?=\/)/, '')).toBe(formatShown(id, point.value));
        });
      });
      // The interrupted run leaves a dash in its own column only; the record without counts is named.
      const day = [...daily[back]!.matchAll(CELL)].map((m) => m[1]);
      expect(day[1]).toBe(t('results.noCounts'));
      expect(day[2]).toBe('—');
      expect(day[3]).toMatch(/\d/);

      const periods = rows(html, t('report.periodTitle'));
      taskPeriods(a, sessions, addDays(today, -27), today).forEach((p, i) => {
        expect(periods[i]).toContain(escapeHtml(periodDetail(p)));
        expect(periods[i]!.replace(/([.,])0(?=\/)/, '')).toContain(`<td class="strong">${periodValue(p.id, p)}</td>`);
        if (p.id === 'working_memory_nback') expect(p.unscored).toBeGreaterThanOrEqual(1);
      });
    }
  });

  function report(logs: LifestyleLog[], periodDays = 14) {
    return buildReportHtml({
      analytics: buildAnalytics([], today, []), sessions: [], logs, today, generatedAtUtc, periodDays,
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
    const html = buildReportHtml({ analytics: buildAnalytics(sessions, today, []), sessions: sessions, logs, today, generatedAtUtc });
    expect(html).toContain(`<h2>${t('report.findingsTitle')}</h2>`);
    expect(html).toContain('<table class="compare">');
    expect(html).toContain(t('compare.fixed'));
    // Correction 2: rounded medians and differences are explained, not forced to agree.
    expect(html).toContain(t('compare.rounding'));
    const body = html.slice(html.indexOf('<table class="compare">'), html.indexOf('</table>', html.indexOf('<table class="compare">')));
    const titles = [...body.matchAll(/<tr><td>([^<]+)</g)].map((m) => m[1]);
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

  describe('day comparison rows carry the same detail as Insights (review round 1, correction 1)', () => {
    // 10 short-sleep days (focus 4), 10 long-sleep days (focus 7), one day between the groups,
    // and short-video minutes on only three days, so that pair stays insufficient.
    function fixture(): string {
      const logs = Array.from({ length: 21 }, (_, k) => {
        const i = k + 1;
        const log = emptyLog(addDays(today, -i) as string, generatedAtUtc);
        log.sleepHours = i <= 10 ? 5 : i <= 20 ? 8 : 6.5;
        log.focus = i <= 10 ? 4 : i <= 20 ? 7 : 5;
        if (i <= 3) log.shortVideoMin = 10;
        return log;
      });
      return buildReportHtml({ analytics: buildAnalytics([], today, []), sessions: [], logs, today, generatedAtUtc });
    }
    function row(html: string, variable: 'sleepHours' | 'shortVideoMin', outcome: 'focus'): string {
      const title = t('compare.pairTitle', { variable: t(`lifestyle.short.${variable}`), outcome: t(`lifestyle.short.${outcome}`) });
      const start = html.indexOf(`<tr><td>${title}`);
      expect(start).toBeGreaterThan(-1);
      return html.slice(start, html.indexOf('</tr>', start));
    }

    it('a ready row shows n, median, middle half, completeness counts and the signed difference in units', () => {
      const html = fixture();
      const r = row(html, 'sleepHours', 'focus');
      expect(r).toContain(`${t('compare.band.sleepHours.low')} · ${t('report.compareDays', { n: 10 })}`);
      expect(r).toContain(`${t('compare.band.sleepHours.high')} · ${t('report.compareDays', { n: 10 })}`);
      expect(r).toContain(t('compare.median', { value: t('rhythm.week.rating', { n: '4' }) }));
      expect(r).toContain(t('compare.median', { value: t('rhythm.week.rating', { n: '7' }) }));
      expect(r).toContain(t('compare.spread', { lo: t('rhythm.week.rating', { n: '4' }), hi: t('rhythm.week.rating', { n: '4' }) }));
      expect(r).toContain(t('compare.spread', { lo: t('rhythm.week.rating', { n: '7' }), hi: t('rhythm.week.rating', { n: '7' }) }));
      expect(r).toContain(t('report.compareCounts', { outcome: 21, exposure: 21, paired: 21, middle: 1, excluded: 0 }));
      expect(r).toContain(`<td class="strong">${t('compare.ratingDifference', { sign: '+', n: '3' })}</td>`);
    });

    it('a ready task-outcome row pins points, middle half, signed difference and counts (review: owed regression)', () => {
      // Demo task scores with sleep logged on the 36 days before today, alternating 5 h and 8 h.
      const demo = generateDemo(today);
      const logs = Array.from({ length: 36 }, (_, k) => ({ ...emptyLog(addDays(today, -(k + 1)) as string, generatedAtUtc), sleepHours: k % 2 ? 8 : 5 }));
      const html = buildReportHtml({ analytics: buildAnalytics(demo.sessions, today, []), sessions: demo.sessions, logs, today, generatedAtUtc });
      const title = t('compare.pairTitle', { variable: t('lifestyle.short.sleepHours'), outcome: t('domains.working_memory') });
      const start = html.indexOf(`<tr><td>${title}`);
      expect(start).toBeGreaterThan(-1);
      const r = html.slice(start, html.indexOf('</tr>', start));
      const M = '\u2212';
      const unit = (sign: string, n: number) => t('compare.pointsUnit', { sign, n: String(n) });
      const bare = (sign: string, n: number) => t('compare.points', { sign, n: String(n) });
      // Low group (under 6 h): 13 days, median z 1.73, quartiles 1.31 and 2.45.
      expect(r).toContain(`${t('compare.band.sleepHours.low')} · ${t('report.compareDays', { n: 13 })}`);
      expect(r).toContain(t('compare.median', { value: unit('+', 17) }));
      expect(r).toContain(t('compare.spread', { lo: bare('+', 13), hi: unit('+', 25) }));
      // High group (7 h or more): 14 days, median z 1.12, quartiles −0.0875 and 2.79.
      expect(r).toContain(`${t('compare.band.sleepHours.high')} · ${t('report.compareDays', { n: 14 })}`);
      expect(r).toContain(t('compare.median', { value: unit('+', 11) }));
      expect(r).toContain(t('compare.spread', { lo: bare(M, 1), hi: unit('+', 28) }));
      // Difference of the unrounded medians, high minus low: −0.61 z → −6 points.
      expect(r).toContain(`<td class="strong">${unit(M, 6)}</td>`);
      expect(r).toContain(t('report.compareCounts', { outcome: 37, exposure: 36, paired: 27, middle: 0, excluded: 0 }));
    });

    it('an insufficient row keeps its group counts and completeness but shows no median or difference', () => {
      const html = fixture();
      const r = row(html, 'shortVideoMin', 'focus');
      expect(r).toContain(`${t('compare.band.shortVideoMin.low')} · ${t('report.compareDays', { n: 3 })}`);
      expect(r).toContain(`${t('compare.band.shortVideoMin.high')} · ${t('report.compareDays', { n: 0 })}`);
      expect(r).toContain(t('report.compareCounts', { outcome: 21, exposure: 3, paired: 3, middle: 0, excluded: 0 }));
      expect(r).toContain(`<td class="muted">${t('report.compareNotEnough')}</td>`);
      expect(r).not.toContain(t('compare.median', { value: '' }).trim());
      expect(r).not.toContain('class="strong"');
    });

    it('keeps the fixed order, the window, the disclaimer, the rounding note and the method version', () => {
      const html = fixture();
      expect(html).toContain(t('compare.fixed'));
      expect(html).toContain(t('compare.rounding'));
      expect(html).toContain(t('insights.methodVersion', { version: 'compare-1.0.0' }));
      expect(html).toContain(t('report.compareDifference'));
      const body = html.slice(html.indexOf('<table class="compare">'), html.indexOf('</table>', html.indexOf('<table class="compare">')));
      expect([...body.matchAll(/<tr><td>([^<]+)</g)]).toHaveLength(7);
      expect(html).not.toMatch(/NaN|undefined|Infinity|null/);
    });

    it('is complete and non-inferential in Turkish too', () => {
      setLanguage('tr');
      const html = fixture();
      expect(row(html, 'sleepHours', 'focus')).toContain(t('report.compareCounts', { outcome: 21, exposure: 21, paired: 21, middle: 1, excluded: 0 }));
      expect(html).toContain(t('compare.rounding'));
      expect(html).not.toMatch(/report\.|compare\.|\{\w+\}/);
    });
  });

  it('shows ratings as entered and escapes HTML', () => {
    const log = { ...emptyLog(today, generatedAtUtc), focus: 4, mood: 2 };
    const html = buildReportHtml({ analytics: buildAnalytics([], today, []), sessions: [], logs: [log], today, generatedAtUtc });
    expect(rows(html, 'Daily log')[0]).toContain('<td>4/10</td>');
    expect(escapeHtml(`<b>"x" & 'y'</b>`)).toBe('&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
  });
});
