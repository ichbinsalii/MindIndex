/**
 * The part of `buildAnalytics` output that the P0-4 evaluation measures (protocol §3.3 items 3–5
 * and 8): per task the baseline, the scored points and the daily scores, and the daily composites.
 * Plain structural code with no imports, so the same file runs against the current tree and
 * against a historical revision (scripts/provenance/pre-1.7.0-analytics.sh).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export function projectAnalytics(a: any) {
  const tasks: Record<string, unknown> = {};
  for (const id of Object.keys(a.tasks).sort()) {
    const t = a.tasks[id];
    const b = t.baseline;
    tasks[id] = {
      baseline:
        b.status === 'calibrating'
          ? { status: b.status, validSessions: b.validSessions, required: b.required }
          : { status: b.status, referenceIds: b.reference.sessionIds, median: b.reference.median, scale: b.reference.scale, familiarizationUsed: b.familiarizationUsed },
      points: t.points.map((p: any) => p.sessionId),
      dailyScores: t.dailyScores.map((d: any) => [d.date, d.sessionId, d.score ? d.score.z : null]),
    };
  }
  const composites = a.composites.map((c: any) => [c.date, c.composite.status, c.composite.status === 'ok' ? c.composite.index : null]);
  return { tasks, composites };
}
