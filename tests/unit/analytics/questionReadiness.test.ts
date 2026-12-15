import type { AssociationDay } from '@/core/scoring-engine';
import { buildAssociations, type AssociationSummary } from '@/features/analytics/associations';
import { buildAnalytics } from '@/features/analytics/buildAnalytics';
import {
  GOALS,
  questionReadiness,
  questions,
  suggestedQuestion,
} from '@/features/research/questions';
import { emptyLog } from '@/types/lifestyle';

const video = questions[0];

function summary(inputDays: AssociationDay[] = [], n = 0): AssociationSummary {
  return {
    analysis: {
      tested: [],
      untested: [{
        variable: video.variable,
        domain: video.domain,
        n,
        reason: 'insufficient_pairs',
      }],
    },
    inputDays,
    minPairs: 14,
    pairedDays: 99,
  };
}

const taskOnly: AssociationDay = {
  localDate: '2026-12-01',
  domainZ: { attention: 0 },
  lifestyle: { shortVideoMin: null, sleepHours: 8 },
};

const habitOnly: AssociationDay = {
  localDate: '2026-12-02',
  domainZ: { working_memory: 1 },
  lifestyle: { shortVideoMin: 0 },
};

describe('goal suggestions', () => {
  it('maps every offered goal to an existing question', () => {
    expect(GOALS.map((goal) => suggestedQuestion([goal])?.id))
      .toEqual(['video', 'video', 'stress', 'sleep']);
  });

  it('uses the first recognized selection and ignores retired goals', () => {
    expect(suggestedQuestion(['retired', 'routine', 'focus'])?.id).toBe('sleep');
    expect(suggestedQuestion(['performance', 'digital'])?.id).toBe('stress');
    expect(suggestedQuestion([])).toBeUndefined();
    expect(suggestedQuestion(['retired'])).toBeUndefined();
  });
});

describe('question readiness', () => {
  it('uses engine pair counts and the configured minimum', () => {
    const result = questionReadiness(video, { ...summary([], 6), minPairs: 9 });
    expect(result).toMatchObject({
      n: 6,
      remaining: 3,
      variation: 'pending',
      missing: 'both',
    });
  });

  it('distinguishes unmatched inputs for the selected pair, including zeros', () => {
    expect(questionReadiness(video, summary([taskOnly])).missing).toBe('habit');
    expect(questionReadiness(video, summary([habitOnly])).missing).toBe('task');
    expect(questionReadiness(video, summary([taskOnly, habitOnly])).missing).toBe('sameDay');
    expect(questionReadiness(video, summary()).missing).toBe('both');
    expect(questionReadiness(questions[1], summary([taskOnly])).missing).toBe('task');
  });

  it('does not count non-finite values or unrelated inputs as usable', () => {
    const invalid = {
      ...taskOnly,
      lifestyle: { shortVideoMin: Number.NaN },
      domainZ: { attention: Number.POSITIVE_INFINITY },
    };
    expect(questionReadiness(video, summary([invalid])).missing).toBe('both');
  });

  it('uses the engine variation decision even above the minimum', () => {
    const data = summary();
    data.analysis = {
      tested: [],
      untested: [{ ...video, n: 19, reason: 'no_variation' }],
    };
    expect(questionReadiness(video, data)).toMatchObject({
      state: 'no_variation',
      remaining: 0,
      missing: null,
      variation: 'insufficient',
    });
  });

  it('keeps the tested row and its adjusted q for both reportability outcomes', () => {
    for (const reportable of [true, false]) {
      const tested = {
        ...video,
        n: 20,
        rho: 0.6,
        p: 0.02,
        q: reportable ? 0.04 : 0.2,
        direction: 'positive',
        strength: 'strong',
        reportable,
      } as const;
      const result = questionReadiness(video, {
        ...summary(),
        analysis: { tested: [tested], untested: [] },
      });
      expect(result.tested).toBe(tested);
      expect(result.state).toBe(reportable ? 'observed' : 'unclear');
      expect(result.variation).toBe('present');
      expect(result.missing).toBeNull();
      expect(result.remaining).toBe(0);
    }
  });

  it('uses the first log per date and excludes future and malformed dates', () => {
    const analytics = buildAnalytics([], '2026-12-14', []);
    const log = { ...emptyLog('2026-12-12', ''), shortVideoMin: 0 };
    const result = buildAssociations(analytics, [
      log,
      { ...log, shortVideoMin: null },
      { ...log, localDate: '2026-12-15' },
      { ...log, localDate: 'invalid' },
    ], true);
    expect(result.inputDays).toHaveLength(1);
    expect(questionReadiness(video, result)).toMatchObject({
      n: 0,
      missing: 'task',
      variation: 'pending',
    });
    expect(result.pairedDays).toBe(0);
  });
});
