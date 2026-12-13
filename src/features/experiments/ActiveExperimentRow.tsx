import { router } from 'expo-router';

import { experimentPhase, experimentProgress } from '@/core/experiments';
import { Row, Section } from '@/design-system';
import { useExperimentDays, useExperiments } from '@/features/data/hooks';
import { t } from '@/i18n';
import { todayLocal } from '@/utils/time';

import { isExperimentKind } from './templates';

/** Today-screen entry for a running experiment; asks for today's check once, then stays quiet. */
export function ActiveExperimentRow() {
  const today = todayLocal();
  const list = useExperiments();
  const running = (list.data ?? []).find((e) => isExperimentKind(e.kind) && experimentPhase(e, today) === 'running');
  const days = useExperimentDays(running?.id);
  if (!running || !isExperimentKind(running.kind)) return null;
  const p = experimentProgress(running, today);
  const loggedToday = (days.data ?? []).some((d) => d.date === today);
  return (
    <Section title={t('experiments.title')}>
      <Row
        label={t(`experiments.kinds.${running.kind}.title`)}
        detail={
          loggedToday
            ? t('experiments.todayRow', { n: p.day ?? 0, m: p.total })
            : `${t('experiments.todayRow', { n: p.day ?? 0, m: p.total })} · ${t('experiments.todayRowPrompt')}`
        }
        onPress={() => router.push(`/experiments/${running.id}`)}
      />
    </Section>
  );
}
