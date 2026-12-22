import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DAY_COMPARISON_VERSION } from '@/core/scoring-engine';
import { Disclosure, Divider, ErrorState, LoadingState, Row, Screen, Section, Text, space } from '@/design-system';
import { CompareSection, LogPairsSection } from '@/features/analytics/CompareSections';
import { useComparisonSource } from '@/features/data/hooks';
import { QuestionSection } from '@/features/research/QuestionSection';
import { useQuestion } from '@/features/research/useQuestion';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { GuideContent } from '@/features/guide/GuideContent';
import { InsightsSwitch, type InsightsView } from '@/features/guide/InsightsSwitch';
import { t } from '@/i18n';

export default function Insights() {
  const params = useLocalSearchParams<{ view?: string }>();
  const linked: InsightsView = params.view === 'guide' ? 'guide' : 'insights';
  // The route parameter decides; the switch writes it back, so a later Guide link always wins.
  const [chosen, setChosen] = useState<{ param: InsightsView; view: InsightsView } | null>(null);
  const view: InsightsView = chosen && chosen.param === linked ? chosen.view : linked;
  const header = (
    <InsightsSwitch
      value={view}
      onChange={(next) => {
        setChosen({ param: next, view: next });
        router.setParams({ view: next });
      }}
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
  const { data: source, isError, refetch } = useComparisonSource();
  const pin = useQuestion();

  if (!source || isError) {
    return (
      <Screen bottomInset={false}>
        {header}
        {isError ? <ErrorState onRetry={refetch} /> : <LoadingState />}
      </Screen>
    );
  }
  const hasLogs = source.logs.size > 0;
  const question = pin.selected ?? pin.suggested;

  return (
    <Screen bottomInset={false}>
      {header}
      <QuestionSection key={String(pin.demo)} pin={pin} source={source} />

      {hasLogs ? (
        <>
          <CompareSection
            key={`compare-${pin.demo}-${question?.id ?? 'none'}`}
            source={source}
            initial={question?.variable ?? 'sleepHours'}
          />
          <LogPairsSection key={`logs-${pin.demo}`} source={source} />
        </>
      ) : (
        <Section title={t('insights.emptyTitle')}>
          <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.md }}>
            {t('insights.emptyBody')}
          </Text>
          <Row label={t('insights.emptyAction')} onPress={() => router.push('/lifestyle')} />
        </Section>
      )}

      <Section>
        <Disclosure title={t('insights.method')}>
          <View style={{ gap: space.sm }}>
            <Text variant="bodySm" tone="secondary">{t('insights.methodBody')}</Text>
            <Text variant="bodySm" tone="secondary">{t('insights.methodNot')}</Text>
            <Text variant="caption" tone="tertiary">{t('insights.methodVersion', { version: DAY_COMPARISON_VERSION })}</Text>
          </View>
        </Disclosure>
        <Divider />
        <Row label={t('insights.experiments')} onPress={() => router.push('/experiments')} />
      </Section>
    </Screen>
  );
}
