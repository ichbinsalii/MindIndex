import { useState } from 'react';
import { Pressable } from 'react-native';

import { router } from 'expo-router';

import { ErrorState, LoadingState, Row, Screen, Section, Text, space, touchTarget } from '@/design-system';
import { AssociationResults } from '@/features/analytics/AssociationResults';
import { earlyObservations, weekOverWeek } from '@/core/scoring-engine';
import { useAssociationQuery, useLifestyleLogs } from '@/features/data/hooks';
import { DataProgressCard } from '@/features/rhythm/DataProgressCard';
import { ObservationsSection, WeekOverWeekSection } from '@/features/rhythm/Observations';
import { dataProgress, loggedDays } from '@/features/rhythm/checkin';
import { todayLocal } from '@/utils/time';
import { QuestionSection } from '@/features/research/QuestionSection';
import { useQuestion } from '@/features/research/useQuestion';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { t } from '@/i18n';

export default function Insights() {
  const { data: assoc, isError, refetch } = useAssociationQuery(true);
  const pin = useQuestion();
  const logs = useLifestyleLogs();
  const [showMethod, setShowMethod] = useState(false);

  if (!assoc || !logs.data || isError || logs.isError) {
    return (
      <Screen title={t('insights.title')} accessory={<DemoBadge />} bottomInset={false}>
        {isError || logs.isError ? <ErrorState onRetry={refetch} /> : <LoadingState />}
      </Screen>
    );
  }
  const hasLogs = logs.data.length > 0;

  return (
    <Screen title={t('insights.title')} accessory={<DemoBadge />} bottomInset={false}>
      <Text variant="body" tone="secondary">
        {t('insights.intro')}
      </Text>

      {hasLogs ? (
        <>
          <DataProgressCard progress={dataProgress(loggedDays(logs.data, todayLocal()))} />
          <ObservationsSection observations={earlyObservations(logs.data, todayLocal())} />
          <WeekOverWeekSection weeks={weekOverWeek(logs.data, todayLocal())} />
        </>
      ) : (
        <Section title={t('insights.emptyTitle')}>
          <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.md }}>
            {t('insights.emptyBody')}
          </Text>
        </Section>
      )}

      <QuestionSection key={String(pin.demo)} pin={pin} summary={assoc} />
      {hasLogs ? <AssociationResults summary={assoc} pin={pin.selected} /> : null}

      <Section title={t('guide.title')}>
        <Row label={t('guide.insightsRow')} detail={t('guide.insightsRowDetail')} onPress={() => router.push('/guide')} />
      </Section>

      <Section title={t('insights.experiments')}>
        <Row
          label={t('insights.experimentsCta')}
          detail={t('insights.experimentsBody')}
          onPress={() => router.push('/experiments')}
        />
      </Section>

      <Section>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('insights.method')}
          accessibilityState={{ expanded: showMethod }}
          onPress={() => setShowMethod((v) => !v)}
          style={{ minHeight: touchTarget, justifyContent: 'center', paddingVertical: space.md }}
        >
          <Text variant="subheading" tone="accent">
            {t('insights.method')}
          </Text>
        </Pressable>
        {showMethod ? (
          <Text variant="bodySm" tone="secondary">
            {t('insights.methodBody')}
          </Text>
        ) : null}
      </Section>
    </Screen>
  );
}


