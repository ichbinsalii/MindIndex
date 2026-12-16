import type { EarlyObservation } from '@/core/scoring-engine';
import { t } from '@/i18n';
import type { LifestyleVariable } from '@/types/lifestyle';

/** Less video and screen time read naturally as "less"; sleep reads naturally as "longer". */
const FRAME: Partial<Record<LifestyleVariable, 'low' | 'high'>> = {
  shortVideoMin: 'low',
  screenTimeMin: 'low',
  sleepHours: 'high',
};

type Reportable = Extract<EarlyObservation, { status: 'ok' }>;

export function reportableObservations(obs: readonly EarlyObservation[]): Reportable[] {
  // earlyObservations emits the fixed LIFESTYLE_PAIRS order. Preserve it:
  // differences in hours and differences in rating points cannot be ranked together.
  return obs.filter((o): o is Reportable => o.status === 'ok' && o.reportable);
}

/** "On days you watched less short-form video, you tended to report lower stress." Never causal. */
export function observationSentence(o: Reportable): string {
  const frame = FRAME[o.variable] ?? 'high';
  // difference = outcome on high days minus outcome on low days.
  const up = frame === 'high' ? o.difference > 0 : o.difference < 0;
  return t('rhythm.obs.sentence', {
    lead: t(`rhythm.obs.lead.${o.variable}.${frame}`),
    tail: t(`rhythm.obs.tail.${o.outcome}.${up ? 'up' : 'down'}`),
  });
}
