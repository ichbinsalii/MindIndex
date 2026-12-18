import { View } from 'react-native';

import { Disclosure, Divider, Section, Tag, Text, space } from '@/design-system';
import { lower, t } from '@/i18n';

import { FindingDetails } from './FindingDetails';
import type { AssociationSummary } from './associations';
import { LIFESTYLE_LABEL, LIFESTYLE_NOUN } from './format';
import {
  insightRows,
  type InsightRow,
  type PendingRow,
} from './insightRows';

type Props = {
  summary: AssociationSummary;
  pin?: Parameters<typeof insightRows>[1];
};

function resultKey(row: InsightRow | PendingRow) {
  return 'domain' in row
    ? `domain-${row.variable}-${row.domain}`
    : `log-${row.variable}-${row.outcome}`;
}

function Result({ row }: { row: InsightRow }) {
  const variable = t(LIFESTYLE_NOUN[row.variable]);
  const sentence = 'domain' in row
    ? t(`insights.pattern.${row.direction}`, {
        variable,
        domain: lower(t(`domains.${row.domain}`)),
      })
    : row.outcome === 'sleepHours'
    ? t(`insights.sleepPattern.${row.direction}`, { variable })
    : t(`insights.loggedPattern.${row.direction}`, {
        variable,
        outcome: lower(t(`lifestyle.short.${row.outcome}`)),
      });

  return (
    <View style={{ paddingVertical: space.md, gap: space.xs }}>
      <Tag label={t(`insights.strength.${row.strength}`)} tone="info" />
      <Text variant="body">{sentence}</Text>
      <FindingDetails row={row} />
    </View>
  );
}

function Pending({ row, minPairs }: { row: PendingRow; minPairs: number }) {
  const outcome = 'domain' in row
    ? t(`domains.${row.domain}`)
    : t(`lifestyle.short.${row.outcome}`);
  const variable = row.variable === 'sleepHours' || row.variable === 'shortVideoMin' ||
    row.variable === 'screenTimeMin' || row.variable === 'stress'
    ? t(`chartText.${row.variable}`)
    : t(LIFESTYLE_LABEL[row.variable]);
  const pair = t('insights.pair', { variable, outcome });
  const insufficientVariation = row.reason === 'no_variation';

  return (
    <View style={{ paddingVertical: space.sm, gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
        <Text variant="bodySm" style={{ flex: 1 }}>{pair}</Text>
        <Text
          variant="metricSm"
          tone="secondary"
          accessibilityLabel={insufficientVariation
            ? t('research.sampleSize', { n: row.n })
            : t('research.matched', { n: row.n, min: minPairs })}
        >
          {insufficientVariation
            ? t('research.sampleSize', { n: row.n })
            : t('insights.count', { n: row.n, min: minPairs })}
        </Text>
      </View>
      {insufficientVariation ? (
        <Text variant="caption" tone="secondary">
          {t('research.variation.insufficient')}
        </Text>
      ) : null}
    </View>
  );
}

export function AssociationResults({ summary, pin }: Props) {
  const { reportable, pending, tested } = insightRows(summary, pin);
  const started = pending.filter((row) => row.n > 0);
  const unstarted = pending.filter((row) => row.n === 0);
  const count = pending.length;
  const label = t(pin ? 'research.other' : 'insights.comparisons');
  const title = count ? t('insights.listTitle', { label, n: count }) : label;

  if (!reportable.length && !pending.length && !tested) return null;

  return (
    <Section title={reportable.length ? t('insights.findings') : undefined}>
      {/* The limitation comes first, so it is read before the findings, not after a long list. */}
      {reportable.length ? (
        <Text variant="caption" tone="secondary">{t('insights.limitations')}</Text>
      ) : null}
      {reportable.map((row, index) => (
        <View key={resultKey(row)}>
          {index > 0 ? <Divider /> : null}
          <Result row={row} />
        </View>
      ))}
      {pending.length || !reportable.length ? (
        <Disclosure title={title}>
          {!reportable.length && tested ? (
            <Text variant="bodySm" tone="secondary">{t('insights.noneFound')}</Text>
          ) : null}

          {pending.length ? (
            <View style={{ gap: space.xs }}>
              {reportable.length || tested ? <Divider /> : null}
              <Text variant="subheading">{t('insights.pendingTitle')}</Text>
              {started.map((row) => (
                <View key={resultKey(row)}>
                  <Divider />
                  <Pending row={row} minPairs={summary.minPairs} />
                </View>
              ))}
              {unstarted.length ? (
                <Disclosure title={t('insights.showUnstarted', { n: unstarted.length })}>
                  {unstarted.map((row) => (
                    <View key={resultKey(row)}>
                      <Divider />
                      <Pending row={row} minPairs={summary.minPairs} />
                    </View>
                  ))}
                </Disclosure>
              ) : null}
            </View>
          ) : null}
        </Disclosure>
      ) : null}
    </Section>
  );
}
