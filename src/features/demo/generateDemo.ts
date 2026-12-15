import { BATTERY_ORDER, TASKS } from '@/core/assessment-engine/registry';
import type { AssessmentId, MetricValues } from '@/core/assessment-engine/types';
import { SCORING_VERSION } from '@/core/scoring-engine';
import { mulberry32 } from '@/core/statistics/rng';
import type { StoredSession } from '@/services/database/repositories';
import type { LifestyleLog } from '@/types/lifestyle';
import { addDays } from '@/utils/time';

/**
 * SIMULATED demo dataset — for showing the interface only. Clearly flagged `isDemo`,
 * stored apart from real data, never used in real baselines, never presented as evidence.
 * Values are synthetic: a mild practice trend plus noise, with sleep weakly related to
 * attention so the Insights screen has something to show. This relationship is invented.
 */
const BASE: Record<AssessmentId, { mean: number; sd: number; key: keyof MetricValues; practice: number }> = {
  reaction_time: { mean: 312, sd: 18, key: 'rt_median_ms', practice: -0.6 },
  sustained_attention: { mean: 2.6, sd: 0.35, key: 'dprime', practice: 0.01 },
  working_memory_nback: { mean: 2.1, sd: 0.4, key: 'nback_dprime', practice: 0.015 },
  symbol_match: { mean: 38, sd: 2.8, key: 'correct_per_min', practice: 0.12 },
};

function gauss(rng: () => number): number {
  const u = Math.max(rng(), 1e-9);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function generateDemo(today: string, days = 42): { sessions: (StoredSession & { trials: [] })[]; logs: LifestyleLog[] } {
  const rng = mulberry32(20261214);
  const sessions: (StoredSession & { trials: [] })[] = [];
  const logs: LifestyleLog[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const dayIdx = days - 1 - i;
    if (rng() < 0.16) continue; // missed day → gap
    const sleep = Math.round((7 + gauss(rng) * 0.9) * 2) / 2;
    const shortVideo = Math.max(0, Math.round((70 + gauss(rng) * 35) / 5) * 5);
    const sleepEffect = (sleep - 7) * 1.0; // invented association, demo only
    const hour = 8 + Math.floor(rng() * 3);
    BATTERY_ORDER.forEach((id, k) => {
      const b = BASE[id];
      const z = gauss(rng) * 0.85 + (id === 'sustained_attention' || id === 'reaction_time' ? sleepEffect : 0);
      const direction = id === 'reaction_time' ? -1 : 1;
      const value = b.mean + b.practice * dayIdx + direction * z * b.sd;
      const started = `${date}T${String(hour).padStart(2, '0')}:${String(10 + k * 2).padStart(2, '0')}:00.000Z`;
      sessions.push({
        id: `demo-${date}-${id}`,
        assessmentId: id,
        assessmentVersion: TASKS[id].version,
        variant: TASKS[id].variantFor('daily'),
        mode: 'daily',
        batteryId: `demo-${date}`,
        seed: 0,
        startedAtUtc: started,
        endedAtUtc: started,
        localDate: date,
        utcOffsetMin: 0,
        localHour: hour,
        device: { platform: 'unknown', osVersion: null, model: 'Demo', deviceClass: 'phone', installId: 'demo' },
        status: 'completed',
        invalidReasons: [],
        interruptionCount: 0,
        timing: { clock: 'demo', frameIntervalMedianMs: null, frameIntervalP95Ms: null, longFrameRatio: null, quality: 'good' },
        trials: [],
        metrics: { [b.key]: Math.round(value * 100) / 100 },
        quality: 'usable',
        scoringVersion: SCORING_VERSION,
        timeLimitMs: null,
        isDemo: true,
      });
    });
    if (rng() < 0.85) {
      logs.push({
        localDate: date,
        sleepHours: sleep,
        sleepQuality: Math.min(5, Math.max(1, Math.round(3 + (sleep - 7) + gauss(rng) * 0.6))),
        stress: Math.min(5, Math.max(1, Math.round(3 + gauss(rng)))),
        shortVideoMin: shortVideo,
        longVideoMin: Math.max(0, Math.round((40 + gauss(rng) * 30) / 5) * 5),
        screenTimeMin: Math.max(60, Math.round((300 + gauss(rng) * 80) / 15) * 15),
        workHours: Math.max(0, Math.round((6 + gauss(rng) * 1.5) * 2) / 2),
        activityMin: Math.max(0, Math.round((30 + gauss(rng) * 20) / 5) * 5),
        caffeineCups: Math.max(0, Math.round(1.5 + gauss(rng))),
        fatigue: Math.min(5, Math.max(1, Math.round(3 - (sleep - 7) * 0.5 + gauss(rng) * 0.7))),
        // Derived without extra random draws, so the rest of the demo series stays unchanged.
        mood: Math.min(5, Math.max(1, Math.round(3 + (sleep - 7) * 0.5 - (shortVideo - 60) / 90))),
        energy: Math.min(5, Math.max(1, Math.round(3 + (sleep - 7) * 0.7))),
        focus: Math.min(5, Math.max(1, Math.round(3 + (sleep - 7) * 0.5 - (shortVideo - 60) / 60))),
        updatedAtUtc: `${date}T20:00:00.000Z`,
        isDemo: true,
      });
    }
  }
  return { sessions, logs };
}
