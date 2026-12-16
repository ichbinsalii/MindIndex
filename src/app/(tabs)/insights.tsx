import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { earlyObservations } from '@/core/scoring-engine';
import { Disclosure, Divider, ErrorState, LoadingState, Row, Screen, Section, Text, space } from '@/design-system';
import { AssociationResults } from '@/features/analytics/AssociationResults';
import { useAssociationQuery, useLifestyleLogs, useLocalToday } from '@/features/data/hooks';
import { ObservationsSection } from '@/features/rhythm/Observations';
import { dataProgress, loggedDays } from '@/features/rhythm/checkin';
import { QuestionSection } from '@/features/research/QuestionSection';
import { useQuestion } from '@/features/research/useQuestion';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { GuideContent } from '@/features/guide/GuideContent';
import { InsightsSwitch, type InsightsView } from '@/features/guide/InsightsSwitch';
import { t } from '@/i18n';

export default function Insights() {
  const params = useLocalSearchParams<{ view?: string }>();
  const [chosen, setChosen] = useState<{ param: string | undefined; view: InsightsView } | null>(null);
  // A link with ?view=guide opens the Guide; a later tap on the switch wins until the link changes.
  const view: InsightsView = chosen && chosen.param === params.view
    ? chosen.view
    : params.view === 'guide' ? 'guide' : 'insights';
  const header = (
    <InsightsSwitch
      value={view}
      onChange={(next) => setChosen({ param: params.view, view: next })}
      accessory={<DemoBadge />}
    />
  );

  if (view === 'guide') {
    return (
      <Screen bottomInset={false}>
        {header}
        <GuideContent firstSectionStyle={{ marginTop: 0 }} />
      </Screen>
    );
  }
  return <InsightsBody header={header} />;
}

function InsightsBody({ header }: { header: React.ReactNode }) {
  const { data: assoc, isError, refetch } = useAssociationQuery(true);
  const pin = useQuestion();
  const logs = useLifestyleLogs();
  const today = useLocalToday();

  if (!assoc || !logs.data || isError || logs.isError) {
    return (
      <Screen bottomInset={false}>
        {header}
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
    <Screen bottomInset={false}>
      {header}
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
        <Row label={t('insights.experiments')} onPress={() => router.push('/experiments')} />
      </Section>
    </Screen>
  );
}


