import { addDays } from '@/core/scoring-engine';
import { experimentsRepo, lifestyleRepo, sessionsRepo } from '@/services/database/repositories';
import { todayLocal } from '@/utils/time';

import { generateDemo } from './generateDemo';

/** (Re)builds the demo dataset anchored at today. Real data is never touched. */
export async function seedDemo(): Promise<void> {
  await sessionsRepo.deleteDemo();
  const today = todayLocal();
  const { sessions, logs } = generateDemo(today);

  // A finished sample experiment: 14 reference days, then 14 days with less short-form video.
  const referenceStart = addDays(today, -34)!;
  const startDate = addDays(today, -20)!;
  const endDate = addDays(today, -7)!;
  const demoLogs = logs.map((l) =>
    l.localDate >= startDate && l.localDate <= endDate && l.shortVideoMin !== null
      ? { ...l, shortVideoMin: Math.round((l.shortVideoMin * 0.25) / 5) * 5 }
      : l,
  );

  for (const s of sessions) await sessionsRepo.save(s);
  for (const l of demoLogs) {
    await lifestyleRepo.upsert({
      localDate: l.localDate,
      updatedAtUtc: l.updatedAtUtc,
      isDemo: true,
      sleepHours: l.sleepHours,
      sleepQuality: l.sleepQuality,
      stress: l.stress,
      fatigue: l.fatigue,
      focus: l.focus,
      energy: l.energy,
      mood: l.mood,
      screenTimeMin: l.screenTimeMin,
      shortVideoMin: l.shortVideoMin,
      workHours: l.workHours,
    });
  }

  const id = 'demo-experiment-1';
  await experimentsRepo.create({
    id,
    kind: 'less_short_video',
    durationDays: 14,
    referenceStart,
    startDate,
    endDate,
    status: 'completed',
    createdAtUtc: `${referenceStart}T09:00:00.000Z`,
    endedAtUtc: `${addDays(endDate, 1)}T09:00:00.000Z`,
    ifThenPlan: null,
    setupDone: [],
    isDemo: true,
  });
  for (let i = 0; i < 14; i++) {
    const date = addDays(startDate, i)!;
    // Deterministic, mostly-kept plan with a few lapses.
    const adherence = i % 6 === 4 ? 'partly' : i === 9 ? 'no' : 'yes';
    await experimentsRepo.setDay(id, date, adherence, `${date}T21:00:00.000Z`);
  }
}
