import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import { generateDemo } from '@/features/demo/generateDemo';
import { buildReportHtml, escapeHtml } from '@/features/report/buildReport';
import { setLanguage } from '@/i18n';
import { emptyLog } from '@/types/lifestyle';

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
      expect(logRows[i]!.match(/<td>—<\/td>/g)).toHaveLength(7);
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
    expect(html).toContain('Nothing to report yet.');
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

  it('shows ratings as entered and escapes HTML', () => {
    const log = { ...emptyLog(today, generatedAtUtc), focus: 4, mood: 2 };
    const html = buildReportHtml({ analytics: buildAnalytics([], today, []), logs: [log], today, generatedAtUtc });
    expect(rows(html, 'Daily log')[0]).toContain('<td>4/10</td>');
    expect(escapeHtml(`<b>"x" & 'y'</b>`)).toBe('&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
  });
});
