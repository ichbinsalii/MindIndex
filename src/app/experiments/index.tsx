import { router } from 'expo-router';
import { View } from 'react-native';

import { experimentProgress } from '@/core/experiments';
import { Button, Divider, EmptyState, ErrorState, LoadingState, Row, Screen, Section, Text, space } from '@/design-system';
import { CloseAction } from '@/components/CloseAction';
import { useExperiments } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { planPeriod } from '@/features/experiments/buildExperimentView';
import { isExperimentKind } from '@/features/experiments/templates';
import { formatDate, t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';
import { todayLocal } from '@/utils/time';

export default function ExperimentsIndex() {
  const q = useExperiments();
  const demo = usePreferences((s) => s.demoMode);
  const today = todayLocal();

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <DemoBadge />
      <CloseAction />
    </View>
  );

  if (q.isLoading) return <Screen title={t('experiments.title')} accessory={header}><LoadingState /></Screen>;
  if (q.isError || !q.data) return <Screen title={t('experiments.title')} accessory={header}><ErrorState onRetry={() => void q.refetch()} /></Screen>;

  const list = q.data.filter((e) => isExperimentKind(e.kind));
  const current = list.find((e) => {
    const p = experimentProgress(e, today).phase;
    return p === 'reference' || p === 'running';
  });
  const past = list.filter((e) => e !== current);
  const title = (kind: string) => (isExperimentKind(kind) ? t(`experiments.kinds.${kind}.title`) : kind);
  const phaseLabel = (e: (typeof list)[number]) => {
    const p = experimentProgress(e, today);
    if (p.phase === 'reference') return t('experiments.phase.reference', { n: p.daysUntilStart ?? 0 });
    if (p.phase === 'running') return t('experiments.phase.running', { n: p.day ?? 0, m: p.total });
    return t(`experiments.phase.${p.phase}`);
  };

  return (
    <Screen title={t('experiments.title')} accessory={header}>
      <Text variant="body" tone="secondary">
        {t('experiments.intro')}
      </Text>

      {current ? (
        <Section title={t('experiments.active')}>
          <Row label={title(current.kind)} detail={phaseLabel(current)} onPress={() => router.push(`/experiments/${current.id}`)} />
          {!demo ? (
            <Text variant="caption" tone="tertiary">
              {t('experiments.oneAtATime')}
            </Text>
          ) : null}
        </Section>
      ) : (
        <Section title={t('experiments.active')}>
          {list.length === 0 ? <EmptyState title={t('experiments.none')} /> : null}
          <View style={{ gap: space.xs, paddingTop: space.sm }}>
            {demo ? (
              <Text variant="bodySm" tone="secondary">
                {t('experiments.demoNote')}
              </Text>
            ) : (
              <Button label={t('experiments.start')} onPress={() => router.push('/experiments/new')} />
            )}
          </View>
        </Section>
      )}

      {past.length > 0 ? (
        <Section title={t('experiments.past')}>
          {past.map((e, i) => (
            <View key={e.id}>
              {i > 0 ? <Divider /> : null}
              <Row
                label={title(e.kind)}
                detail={`${formatDate(e.startDate)} – ${formatDate(planPeriod(e, today).shownEnd)} · ${phaseLabel(e)}`}
                onPress={() => router.push(`/experiments/${e.id}`)}
              />
            </View>
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}
