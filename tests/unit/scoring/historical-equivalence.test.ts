import { checkConsistency, MATCHING_SCORING_VERSIONS } from '@/core/scoring-engine';
import type { MetricValues, SessionStatus } from '@/core/assessment-engine/types';
import type { SessionQuality } from '@/core/scoring-engine/task-scoring';

import goldens from '../../fixtures/historical-scorer-goldens.json';
import { RECORDED_RUNS } from '../../helpers/recordedRuns';

/**
 * Protocol revision 1 §2.2: the outputs of each historical revision of the scoring path, extracted
 * from git and run on identical recorded inputs (scripts/provenance/historical-scorer-goldens.cjs),
 * must be judged consistent by the current scorer. Regenerate the goldens when recordedRuns changes.
 */
interface Golden { status: SessionStatus; quality: SessionQuality; reasons: string[]; metrics: MetricValues }
const revisions = goldens.revisions as { commit: string; scoringVersions: string[]; runs: Record<string, Golden> }[];

describe('historical scorer equivalence (P0-4)', () => {
  it('covers every matching scoring version exactly once', () => {
    expect(revisions.flatMap((r) => r.scoringVersions).sort()).toEqual([...MATCHING_SCORING_VERSIONS].sort());
  });

  it('was generated from the current recorded inputs', () => {
    for (const r of revisions) expect(Object.keys(r.runs).sort()).toEqual(RECORDED_RUNS.map((x) => x.name).sort());
  });

  const cases = revisions.flatMap((rev) =>
    rev.scoringVersions.flatMap((version) => RECORDED_RUNS.map((run) => [rev.commit, version, run.name, run, rev.runs[run.name] as Golden] as const)),
  );
  it.each(cases)('%s (%s) · %s is consistent under the current scorer', (_, version, __, run, golden) => {
    const result = checkConsistency({
      assessmentId: run.assessmentId,
      assessmentVersion: '1.0.0',
      scoringVersion: version,
      status: golden.status,
      quality: golden.quality,
      invalidReasons: golden.reasons,
      metrics: golden.metrics,
      trials: run.trials,
      timing: run.timing,
      interruptionCount: run.interruptionCount,
      timeLimitMs: run.timeLimitMs,
    });
    expect(result).toEqual({ state: 'consistent', reason: null, detail: null });
  });

  it('the only historical difference is the documented score-1.0.0 reason attribution', () => {
    const [first, ...rest] = revisions;
    const latest = revisions[revisions.length - 1]!;
    const differing = Object.keys(latest.runs).filter((name) => rest.concat(first!).some((r) => JSON.stringify(r.runs[name]) !== JSON.stringify(latest.runs[name])));
    expect(differing).toEqual(['rt-invalid-unstable-above-25']);
    const old = first!.runs['rt-invalid-unstable-above-25']!;
    const now = latest.runs['rt-invalid-unstable-above-25']!;
    expect({ ...old, reasons: [] }).toEqual({ ...now, reasons: [] });
    expect(now.reasons).toEqual(['timing_poor', ...old.reasons]);
  });
});
