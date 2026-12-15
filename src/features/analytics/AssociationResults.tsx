import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Divider, Section, Tag, Text, space, touchTarget } from '@/design-system';
import { formatNumber, lower, t } from '@/i18n';

import type { AssociationSummary } from './associations';
import { LIFESTYLE_LABEL, LIFESTYLE_NOUN } from './format';
import {
  insightRows,
  remainingDays,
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
    : t(`insights.loggedPattern.${row.direction}`, {
        variable,
        outcome: lower(t(LIFESTYLE_LABEL[row.outcome])),
      });

  return (
    <View style={{ paddingVertical: space.md, gap: space.xs }}>
      <Tag label={t(`insights.strength.${row.strength}`)} tone="accent" />
      <Text variant="body">{sentence}</Text>
      <Text variant="metricSm" tone="secondary">
        {t('insights.evidence', {
          n: row.n,
          rho: formatNumber(row.rho, 2),
          q: formatNumber(row.q, 3),
        })}
      </Text>
      <Text variant="caption" tone="tertiary">
        {t('insights.limitations')}
      </Text>
    </View>
  );
}

function Pending({ row, minPairs }: { row: PendingRow; minPairs: number }) {
  const outcome = 'domain' in row
    ? t(`domains.${row.domain}`)
    : t(LIFESTYLE_LABEL[row.outcome]);
  const remaining = remainingDays(row.n, minPairs);

  return (
    <View style={{ paddingVertical: space.sm, gap: space.xs }}>
      <Text variant="bodySm">
        {t('insights.pair', {
          variable: t(LIFESTYLE_LABEL[row.variable]),
          outcome,
        })}
      </Text>
      <Text variant="caption" tone="secondary">
        {row.reason === 'no_variation'
          ? t('insights.littleVariation', { n: row.n })
          : t(
              remaining === 1 ? 'insights.oneRemaining' : 'insights.remaining',
              { n: row.n, remaining },
            )}
      </Text>
    </View>
  );
}

export function AssociationResults({ summary, pin }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { reportable, pending, tested } = insightRows(summary, pin);
  const started = pending.filter((row) => row.n > 0);
  const unstarted = pending.filter((row) => row.n === 0);
  const toggle = t(expanded ? 'insights.hideUnstarted' : 'insights.showUnstarted', {
    n: unstarted.length,
  });

  if (!reportable.length && !pending.length && !tested) return null;

  return (
    <Section title={pin ? t('research.other') : t('insights.comparisons')}>
      {reportable.map((row, index) => (
        <View key={resultKey(row)}>
          {index > 0 ? <Divider /> : null}
          <Result row={row} />
        </View>
      ))}

      {!reportable.length && tested ? (
        <View style={{ paddingVertical: space.md, gap: space.xs }}>
          <Text variant="heading">{t('insights.noneFound')}</Text>
          <Text variant="bodySm" tone="secondary">
            {t('insights.noneFoundBody')}
          </Text>
        </View>
      ) : null}

      {pending.length ? (
        <View style={{ gap: space.xs, paddingVertical: space.sm }}>
          {reportable.length || tested ? <Divider /> : null}
          <Text variant="subheading">{t('insights.pendingTitle')}</Text>
          <Text variant="bodySm" tone="secondary">
            {t('insights.pairedExplanation', { n: summary.minPairs })}
          </Text>
          {started.map((row) => (
            <View key={resultKey(row)}>
              <Divider />
              <Pending row={row} minPairs={summary.minPairs} />
            </View>
          ))}
          {unstarted.length ? (
            <>
              <Text variant="caption" tone="secondary">
                {t('insights.unstarted', { remaining: summary.minPairs })}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={toggle}
                accessibilityState={{ expanded }}
                onPress={() => setExpanded((value) => !value)}
                style={{ minHeight: touchTarget, justifyContent: 'center' }}
              >
                <Text variant="bodySm" tone="accent">{toggle}</Text>
              </Pressable>
              {expanded ? unstarted.map((row) => (
                <View key={resultKey(row)}>
                  <Divider />
                  <Pending row={row} minPairs={summary.minPairs} />
                </View>
              )) : null}
            </>
          ) : null}
        </View>
      ) : null}
    </Section>
  );
}
