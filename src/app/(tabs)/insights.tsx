import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { router } from 'expo-router';

import { Divider, LoadingState, Row, Screen, Section, Tag, Text, space, useTheme } from '@/design-system';
import { LIFESTYLE_NOUN } from '@/features/analytics/format';
import { useAssociations } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { formatNumber, lower, t } from '@/i18n';

export default function Insights() {
  const assoc = useAssociations();
  const [showMethod, setShowMethod] = useState(false);

  if (!assoc) {
    return (
      <Screen title={t('insights.title')} accessory={<DemoBadge />} bottomInset={false}>
        <LoadingState />
      </Screen>
    );
  }
  const reportable = assoc.analysis.tested
    .filter((x) => x.reportable)
    .sort((a, b) => Math.abs(b.rho) - Math.abs(a.rho));
  const enough = assoc.pairedDays >= assoc.minPairs;

  return (
    <Screen title={t('insights.title')} accessory={<DemoBadge />} bottomInset={false}>
      <Text variant="body" tone="secondary">
        {t('insights.intro')}
      </Text>

      <Section>
        {!enough ? (
          <View style={{ paddingVertical: space.md, gap: space.xs }}>
            <Text variant="heading">{t('insights.needMore')}</Text>
            <Text variant="bodySm" tone="secondary">
              {t('insights.needMoreBody', { n: assoc.minPairs, have: assoc.pairedDays })}
            </Text>
            <View style={{ flexDirection: 'row', gap: 3, marginTop: space.sm }} aria-hidden>
              {Array.from({ length: assoc.minPairs }, (_, i) => (
                <View key={i} style={{ flex: 1, height: 3, borderRadius: 1.5 }}>
                  <ProgressCell filled={i < assoc.pairedDays} />
                </View>
              ))}
            </View>
          </View>
        ) : reportable.length === 0 ? (
          <View style={{ paddingVertical: space.md, gap: space.xs }}>
            <Text variant="heading">{t('insights.noneFound')}</Text>
            <Text variant="bodySm" tone="secondary">
              {t('insights.noneFoundBody')}
            </Text>
          </View>
        ) : (
          reportable.map((r, i) => (
            <View key={`${r.variable}-${r.domain}`}>
              {i > 0 ? <Divider /> : null}
              <View style={{ paddingVertical: space.md, gap: space.xs }}>
                <Tag label={t(`insights.strength.${r.strength}`)} tone="accent" />
                <Text variant="body">
                  {t(`insights.pattern.${r.direction}`, {
                    variable: r.variable in LIFESTYLE_NOUN ? t(LIFESTYLE_NOUN[r.variable as keyof typeof LIFESTYLE_NOUN]) : r.variable,
                    domain: lower(t(`domains.${r.domain}`)),
                  })}
                </Text>
                <Text variant="metricSm" tone="tertiary">
                  {`ρ ${formatNumber(r.rho, 2)} · n ${r.n} · q ${formatNumber(r.q, 3)}`}
                </Text>
                <Text variant="caption" tone="tertiary">
                  {t('insights.caveat', { n: r.n })}
                </Text>
              </View>
            </View>
          ))
        )}
      </Section>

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
          style={{ paddingVertical: space.md }}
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

function ProgressCell({ filled }: { filled: boolean }) {
  const { color } = useTheme();
  return <View style={{ flex: 1, borderRadius: 1.5, backgroundColor: filled ? color.accent : color.hairline }} />;
}
