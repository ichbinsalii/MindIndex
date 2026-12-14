import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import { CloseAction } from '@/components/CloseAction';
import { guide } from '@/content/guide';
import { Button, Divider, EmptyState, Screen, Section, Text, space } from '@/design-system';
import { LIFESTYLE_NOUN } from '@/features/analytics/format';
import { useAssociations } from '@/features/data/hooks';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { EvidenceTag, RefLine } from '@/features/guide/GuideBits';
import { lower, t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';

const isDomain = (d: string | undefined): d is DomainId => DOMAIN_IDS.includes(d as DomainId);

export default function GuideDomain() {
  const { domain } = useLocalSearchParams<{ domain: string }>();
  const assoc = useAssociations();
  const demo = usePreferences((s) => s.demoMode);
  if (!isDomain(domain)) {
    return (
      <Screen title={t('guide.title')} accessory={<CloseAction />}>
        <EmptyState title={t('common.errorTitle')} />
      </Screen>
    );
  }
  const g = guide();
  const d = g.domains[domain];
  const reportable = assoc?.analysis.tested.filter((x) => x.reportable && x.domain === domain) ?? [];

  return (
    <Screen kicker={t('guide.title')} title={t(`domains.${domain}`)} accessory={<CloseAction />}>
      <DemoBadge />
      <Section title={t('guide.measures')}>
        <Text variant="body" style={{ paddingVertical: space.xs }}>
          {d.measures}
        </Text>
        <Text variant="bodySm" tone="secondary" style={{ paddingBottom: space.xs }}>
          {d.doesNotMeasure}
        </Text>
      </Section>

      <Section title={t('guide.factors')}>
        {d.factors.map((f, i) => {
          const mine = f.relatedVariable ? reportable.find((r) => r.variable === f.relatedVariable) : undefined;
          return (
            <View key={f.id}>
              {i > 0 ? <Divider /> : null}
              <View style={{ paddingVertical: space.md, gap: space.xs }}>
                <Text variant="subheading">{f.title}</Text>
                <EvidenceTag level={f.evidence} />
                <Text variant="bodySm" tone="secondary">
                  {f.body}
                </Text>
                {mine ? (
                  <View style={{ gap: 2, marginTop: space.xxs }}>
                    <Text variant="label" tone="secondary">
                      {t(demo ? 'guide.demoData' : 'guide.yourData')}
                    </Text>
                    <Text variant="bodySm">
                      {t(`insights.pattern.${mine.direction}`, {
                        variable: mine.variable in LIFESTYLE_NOUN ? t(LIFESTYLE_NOUN[mine.variable as keyof typeof LIFESTYLE_NOUN]) : mine.variable,
                        domain: lower(t(`domains.${mine.domain}`)),
                      })}
                    </Text>
                    <Text variant="caption" tone="tertiary">
                      {t('insights.caveat', { n: mine.n })}
                    </Text>
                  </View>
                ) : null}
                <RefLine ids={f.refs} refs={g.references} />
              </View>
            </View>
          );
        })}
      </Section>

      <Section title={t('guide.actions')}>
        {d.actions.map((a, i) => (
          <View key={a.id}>
            {i > 0 ? <Divider /> : null}
            <View style={{ paddingVertical: space.md, gap: space.xs }}>
              <Text variant="subheading">{a.title}</Text>
              <EvidenceTag level={a.evidence} />
              <Text variant="bodySm" tone="secondary">
                {a.body}
              </Text>
              <RefLine ids={a.refs} refs={g.references} />
              {a.experimentKind && !demo ? (
                <Button
                  kind="secondary"
                  block={false}
                  label={t('guide.tryIt')}
                  onPress={() => router.push({ pathname: '/experiments/new', params: { kind: a.experimentKind! } })}
                  style={{ marginTop: space.xs }}
                />
              ) : null}
            </View>
          </View>
        ))}
      </Section>

      <Section title={t('guide.weakEvidence')}>
        <Text variant="bodySm" tone="secondary" style={{ paddingVertical: space.xs }}>
          {d.weakEvidence}
        </Text>
      </Section>
    </Screen>
  );
}
