import { router } from 'expo-router';

import { earlyObservations } from '@/core/scoring-engine';
import { Disclosure, Divider, ErrorState, LoadingState, Row, Screen, Section, Text, space } from '@/design-system';
import { AssociationResults } from '@/features/analytics/AssociationResults';
import { useAssociationQuery, useLifestyleLogs, useLocalToday } from '@/features/data/hooks';
import { ObservationsSection } from '@/features/rhythm/Observations';
import { dataProgress, loggedDays } from '@/features/rhythm/checkin';
import { QuestionSection } from '@/features/research/QuestionSection';
import { useQuestion } from '@/features/research/useQuestion';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { t } from '@/i18n';

export default function Insights() {
  const { data: assoc, isError, refetch } = useAssociationQuery(true);
  const pin = useQuestion();
  const logs = useLifestyleLogs();
  const today = useLocalToday();

  if (!assoc || !logs.data || isError || logs.isError) {
    return (
      <Screen title={t('insights.title')} accessory={<DemoBadge />} bottomInset={false}>
        {isError || logs.isError ? (
          <ErrorState onRetry={() => {
            void refetch();
            void logs.refetch();
          }} />
        ) : <LoadingState />}
      </Screen>
    );
  }
  const hasLogs = logs.data.length > 0;

  return (
    <Screen title={t('insights.title')} accessory={<DemoBadge />} bottomInset={false}>
      <QuestionSection key={String(pin.demo)} pin={pin} summary={assoc} />

      {hasLogs ? (
        <>
          <AssociationResults
            key={`comparisons-${pin.demo}`}
            summary={assoc}
            pin={pin.selected ?? pin.suggested}
          />
          <ObservationsSection
            key={`observations-${pin.demo}`}
            observations={earlyObservations(logs.data, today)}
            progress={dataProgress(loggedDays(logs.data, today))}
          />
        </>
      ) : !pin.selected && !pin.suggested ? (
        <Section title={t('insights.emptyTitle')}>
          <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.md }}>
            {t('insights.emptyBody')}
          </Text>
        </Section>
      ) : null}

      <Section>
        <Disclosure title={t('insights.method')}>
          <Text variant="bodySm" tone="secondary">
            {t('insights.methodBody')}
          </Text>
        </Disclosure>
        <Divider />
        <Row label={t('guide.title')} onPress={() => router.push('/guide')} />
        <Divider />
        <Row label={t('insights.experiments')} onPress={() => router.push('/experiments')} />
      </Section>
    </Screen>
  );
}


