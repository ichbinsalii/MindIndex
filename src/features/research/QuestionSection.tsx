import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Divider, ErrorState, LoadingState, Row, Section, Text, space, touchTarget } from '@/design-system';
import type { AssociationSummary } from '@/features/analytics/associations';
import { LIFESTYLE_LABEL, LIFESTYLE_NOUN } from '@/features/analytics/format';
import { formatNumber, lower, t } from '@/i18n';
import { questionReadiness, questions, type Question } from './questions';
import { useQuestion } from './useQuestion';

function Evidence({ question, summary }: { question: Question; summary: AssociationSummary }) {
  const { state, n, tested, remaining, missing, variation } = questionReadiness(question, summary);
  const labels = {
    variable: t(LIFESTYLE_LABEL[question.variable]),
    domain: t(`domains.${question.domain}`),
  };
  return (
    <View style={{ gap: space.xs }} accessibilityLiveRegion="polite">
      <Text variant="heading">{t(`research.${question.id}`)}</Text>
      <Text variant="metricSm" tone="accent">
        {t('research.matched', { n, min: summary.minPairs })}
      </Text>
      <Text variant="bodySm" tone="secondary">
        {t('insights.pair', { variable: labels.variable, outcome: labels.domain })}
      </Text>
      {state === 'insufficient_pairs' ? (
        <>
          <Text variant="bodySm" tone="secondary">
            {t(remaining === 1 ? 'research.oneMore' : 'research.more', { remaining })}
          </Text>
          {missing ? (
            <Text variant="bodySm">{t(`research.missing.${missing}`, labels)}</Text>
          ) : null}
          <Text variant="caption" tone="secondary">{t('research.calibration')}</Text>
        </>
      ) : state !== 'no_variation' ? (
        <Text variant="bodySm" tone="secondary">{t(`research.${state}`)}</Text>
      ) : null}
      <Text variant="bodySm" tone="secondary">
        {t(`research.variation.${variation}`)}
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
  const { demo, selected, suggested, suggestion, query, choose, mutation } = pin;
  const highlighted = selected ?? suggested;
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
                accessibilityState={{ selected: highlighted === option, disabled: mutation.isPending }}
                accessibilityHint={!selected && suggested === option ? t('research.suggested') : undefined}
                disabled={mutation.isPending}
                onPress={() => void save(option.id)}
                style={({ pressed }) => ({ minHeight: touchTarget, paddingVertical: space.sm, opacity: pressed ? 0.65 : 1 })}
              >
                {!selected && suggested === option ? (
                  <Text variant="caption" tone="accent">{t('research.suggested')}</Text>
                ) : null}
                <Text tone={highlighted === option ? 'accent' : 'primary'}>{t(`research.${option.id}`)}</Text>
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
        <>
          {!demo && suggestion.isPending ? <LoadingState /> : null}
          {!demo && suggestion.isError ? (
            <ErrorState onRetry={() => void suggestion.refetch()} />
          ) : null}
          {suggested ? (
            <View style={{ gap: space.xs, paddingVertical: space.sm }}>
              <Text variant="label" tone="accent">{t('research.suggested')}</Text>
              <Text variant="heading">{t(`research.${suggested.id}`)}</Text>
              <Text variant="bodySm" tone="secondary">
                {t('research.suggestedLog', { variable: t(LIFESTYLE_LABEL[suggested.variable]) })}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('research.pinSuggestion')}
                accessibilityState={{ disabled: mutation.isPending }}
                disabled={mutation.isPending}
                onPress={() => void save(suggested.id)}
                style={{ minHeight: touchTarget, justifyContent: 'center' }}
              >
                <Text variant="subheading" tone="accent">{t('research.pinSuggestion')}</Text>
              </Pressable>
            </View>
          ) : null}
          <Row
            label={t('research.choose')}
            detail={t('research.detail')}
            onPress={() => { if (!mutation.isPending) setEditing(true); }}
          />
        </>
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
