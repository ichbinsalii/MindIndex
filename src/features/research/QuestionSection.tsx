import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Divider, ErrorState, LoadingState, Row, Section, Text, space, touchTarget } from '@/design-system';
import type { AssociationSummary } from '@/features/analytics/associations';
import { remainingDays } from '@/features/analytics/insightRows';
import { LIFESTYLE_NOUN } from '@/features/analytics/format';
import { formatNumber, lower, t } from '@/i18n';
import { evidenceFor, questions, type Question } from './questions';
import { useQuestion } from './useQuestion';

function Evidence({ question, summary }: { question: Question; summary: AssociationSummary }) {
  const { state, n, tested } = evidenceFor(question, summary);
  const remaining = remainingDays(n, summary.minPairs);
  return (
    <View style={{ gap: space.xs }} accessibilityLiveRegion="polite">
      <Text variant="heading">{t(`research.${question.id}`)}</Text>
      <Text variant="metricSm" tone="accent">{t('research.matched', { n })}</Text>
      <Text variant="bodySm" tone="secondary">
        {state === 'insufficient_pairs'
          ? t(remaining === 1 ? 'insights.oneRemaining' : 'insights.remaining', { n, remaining })
          : t(`research.${state}`, { min: summary.minPairs })}
      </Text>
      {tested?.reportable ? (
        <>
          <Text variant="body">{t(`insights.pattern.${tested.direction}`, {
            variable: t(LIFESTYLE_NOUN[question.variable]), domain: lower(t(`domains.${question.domain}`)),
          })}</Text>
          <Text variant="metricSm" tone="secondary">
            {t('insights.evidence', {
              n: tested.n,
              rho: formatNumber(tested.rho, 2),
              q: formatNumber(tested.q, 3),
            })}
          </Text>
          <Text variant="caption" tone="secondary">{t('insights.limitations')}</Text>
        </>
      ) : null}
    </View>
  );
}

export function QuestionSection({ summary, pin }: { summary: AssociationSummary; pin: ReturnType<typeof useQuestion> }) {
  const [editing, setEditing] = useState(false);
  const { demo, selected, query, choose, mutation } = pin;
  const save = async (id: Question['id'] | null) => {
    try {
      await choose(id);
      setEditing(false);
    } catch { /* The inline error preserves the previous selection. */ }
  };
  if (!demo && query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  if (!demo && query.isPending) return <LoadingState />;
  return (
    <Section title={t('research.title')}>
      {editing ? (
        <>
          <Text variant="bodySm" tone="secondary">{t(demo ? 'research.sample' : 'research.detail')}</Text>
          {questions.map((option) => (
            <View key={option.id}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(`research.${option.id}`)}
                accessibilityState={{ selected: selected === option, disabled: mutation.isPending }}
                disabled={mutation.isPending}
                onPress={() => void save(option.id)}
                style={({ pressed }) => ({ minHeight: touchTarget, paddingVertical: space.sm, opacity: pressed ? 0.65 : 1 })}
              >
                <Text tone={selected === option ? 'accent' : 'primary'}>{t(`research.${option.id}`)}</Text>
              </Pressable>
              <Divider />
            </View>
          ))}
        </>
      ) : selected ? (
        <>
          <Evidence summary={summary} question={selected} />
          {demo ? <Text variant="caption" tone="secondary">{t('research.sample')}</Text> :
            <Row label={t('research.log')} onPress={() => router.push('/lifestyle')} />}
        </>
      ) : (
        <Row label={t('research.choose')} detail={t('research.detail')} onPress={() => setEditing(true)} />
      )}
      {editing || selected ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.md }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t(editing ? 'common.cancel' : 'research.change')} disabled={mutation.isPending}
            onPress={() => { mutation.reset(); setEditing(!editing); }}
            style={{ minHeight: touchTarget, justifyContent: 'center' }}>
            <Text variant="subheading" tone="accent">{t(editing ? 'common.cancel' : 'research.change')}</Text>
          </Pressable>
          {selected ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('research.remove')} disabled={mutation.isPending}
              onPress={() => void save(null)} style={{ minHeight: touchTarget, justifyContent: 'center' }}>
              <Text variant="bodySm" tone="secondary">{t('research.remove')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {mutation.isError ? <Text accessibilityRole="alert" tone="warning">{t('common.errorBody')}</Text> : null}
    </Section>
  );
}
