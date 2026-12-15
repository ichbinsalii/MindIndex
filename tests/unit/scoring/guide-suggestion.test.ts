import type { Analytics } from '@/features/analytics/buildAnalytics';
import { guideSuggestion } from '@/features/guide/suggestion';
import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import { ASSESSMENT_DOMAIN } from '@/core/assessment-engine/types';
import { guideEn } from '@/content/guide/en';
import { guideTr } from '@/content/guide/tr';

type Band = 'above_usual' | 'within_usual' | 'below_usual' | null;

function analytics(today: string, bands: Partial<Record<string, Band[]>>): Analytics {
  const tasks = Object.fromEntries(
    BATTERY_ORDER.map((id) => {
      const list = bands[id] ?? [];
      const dailyScores = list.map((b, i) => {
        const d = new Date(`${today}T00:00:00Z`);
        d.setUTCDate(d.getUTCDate() - (list.length - 1 - i));
        return {
          date: d.toISOString().slice(0, 10),
          sessionId: `${id}-${i}`,
          value: 0,
          score: b ? { z: b === 'below_usual' ? -1.5 : 0, band: b } : null,
          quality: 'usable' as const,
        };
      });
      return [id, { domain: ASSESSMENT_DOMAIN[id], dailyScores }];
    }),
  );
  return { today, tasks } as unknown as Analytics;
}

describe('guideSuggestion', () => {
  const today = '2026-12-14';
  const [first, second] = BATTERY_ORDER;

  it('needs enough scored days', () => {
    expect(guideSuggestion(analytics(today, { [first!]: ['below_usual', 'below_usual', 'below_usual'] }))).toBeNull();
  });

  it('suggests a domain when most recent days were below usual', () => {
    const s = guideSuggestion(
      analytics(today, { [first!]: ['within_usual', 'below_usual', 'below_usual', 'within_usual', 'below_usual'] }),
    );
    expect(s).toEqual({ domain: ASSESSMENT_DOMAIN[first!], belowDays: 3, scoredDays: 5 });
  });

  it('ignores ordinary fluctuation and days outside the window', () => {
    expect(
      guideSuggestion(
        analytics(today, {
          [first!]: ['below_usual', 'within_usual', 'below_usual', 'within_usual', 'within_usual', 'below_usual', 'within_usual'],
          // Below-usual days 8+ days ago do not count.
          [second!]: ['below_usual', 'below_usual', 'below_usual', 'below_usual', null, null, null, null, null, null, null],
        }),
      ),
    ).toBeNull();
  });
});

describe('guide content', () => {
  const ids = (g: typeof guideEn) =>
    Object.values(g.domains).flatMap((d) => [...d.factors.map((f) => f.id), ...d.actions.map((a) => a.id)]).concat(g.cards.map((c) => c.id));

  it('has the same items in English and Turkish', () => {
    expect(ids(guideTr)).toEqual(ids(guideEn));
  });

  it('only cites references that exist', () => {
    const refs = new Set(guideEn.references.map((r) => r.id));
    const used = [
      ...Object.values(guideEn.domains).flatMap((d) => [...d.factors, ...d.actions].flatMap((x) => x.refs)),
      ...guideEn.cards.flatMap((c) => c.refs),
    ];
    expect(used.filter((r) => !refs.has(r))).toEqual([]);
  });

  it('avoids diagnostic and alarming words', () => {
    const text = JSON.stringify([guideEn.domains, guideEn.cards]).toLowerCase();
    for (const w of ['adhd', 'dementia', 'brain damage', ' iq', 'disorder', 'weak ', 'impaired', 'see a doctor']) {
      expect(text).not.toContain(w);
    }
  });
});

describe('shortCitation', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { shortCitation } = require('@/content/guide/cite') as typeof import('@/content/guide/cite');
  it('gives readable author-year labels for every reference', () => {
    const labels = guideEn.references.map((r) => shortCitation(r));
    for (const l of labels) expect(l).toMatch(/^\S.* \d{4}$/);
    expect(labels).toContain('Lim & Dinges 2010');
    expect(labels.some((l) => l.startsWith('Van Dongen et al.'))).toBe(true);
  });
  it('tells references apart that would share a label', () => {
    const refs = guideEn.references;
    const labels = refs.map((r) => shortCitation(r, refs));
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toContain('Scharfen, Peters & Holling 2018');
    expect(labels).toContain('Scharfen, Blum & Holling 2018');
  });
});
