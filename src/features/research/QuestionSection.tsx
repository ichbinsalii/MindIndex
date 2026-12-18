import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { FocusPressable as Pressable } from '@/design-system/primitives/Focus';

import { Divider, ErrorState, LoadingState, Row, Section, Text, space, touchTarget, useTheme } from '@/design-system';
import { FindingDetails } from '@/features/analytics/FindingDetails';
import type { AssociationSummary } from '@/features/analytics/associations';
import { LIFESTYLE_LABEL, LIFESTYLE_NOUN } from '@/features/analytics/format';
import { useLocalToday } from '@/features/data/hooks';
import { formatDate, lower, t } from '@/i18n';
import { questionReadiness, questionReviewDate, questions, type Question } from './questions';
import { useQuestion } from './useQuestion';

function Evidence({ question, summary }: { question: Question; summary: AssociationSummary }) {
  const { state, n, tested, missing } = questionReadiness(question, summary);
  const today = useLocalToday();
  const review = questionReviewDate(question, summary, today);
  const labels = {
    variable: t(LIFESTYLE_LABEL[question.variable]),
    domain: t(`domains.${question.domain}`),
  };
  return (
    <View style={{ gap: space.xs }} accessibilityLiveRegion="polite">
      <Text variant="heading">{t(`research.${question.id}`)}</Text>
      {state === 'insufficient_pairs' ? (
        <>
          <Text variant="metricSm" tone="secondary">
            {t('research.matched', { n, min: summary.minPairs })}
          </Text>
          <Text variant="bodySm" tone="secondary">
            {missing && (missing !== 'both' || n === 0)
              ? t(`research.missing.${missing}`, labels)
              : t('research.calibration')}
          </Text>
          {review ? (
            <Text variant="caption" tone="secondary">
              {t('research.estimate', { date: formatDate(review, { day: 'numeric', month: 'long' }) })}
            </Text>
          ) : null}
        </>
      ) : !tested?.reportable ? (
        <>
          <Text variant="metricSm" tone="secondary">
            {t('research.sampleSize', { n })}
          </Text>
          <Text variant="bodySm" tone="secondary">
            {t(state === 'no_variation' ? 'research.variation.insufficient' : 'research.unclear')}
          </Text>
        </>
      ) : null}
      {tested?.reportable ? (
        <>
          <Text variant="body">{t(`insights.pattern.${tested.direction}`, {
            variable: t(LIFESTYLE_NOUN[question.variable]), domain: lower(t(`domains.${question.domain}`)),
          })}</Text>
          <Text variant="caption" tone="secondary">{t('insights.limitations')}</Text>
          <FindingDetails row={tested} />
        </>
      ) : null}
    </View>
  );
}

export function QuestionSection({ summary, pin }: { summary: AssociationSummary; pin: ReturnType<typeof useQuestion> }) {
  const { color } = useTheme();
  const [editing, setEditing] = useState(false);
  const { demo, selected, suggested, suggestion, query, choose, mutation } = pin;
  const actionStyle = ({ pressed }: { pressed: boolean }) => ({
    minHeight: touchTarget,
    justifyContent: 'center' as const,
    backgroundColor: pressed && !mutation.isPending ? color.accentSoft : 'transparent',
  });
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
    <Section title={t('research.title')} style={{ marginTop: 0 }}>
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
                style={({ pressed }) => ({
                  minHeight: touchTarget,
                  paddingVertical: space.sm,
                  paddingHorizontal: space.sm,
                  justifyContent: 'center',
                  borderLeftWidth: 3,
                  borderLeftColor: highlighted === option
                    ? mutation.isPending ? color.disabledOutline : color.accent
                    : 'transparent',
                  backgroundColor: pressed && !mutation.isPending
                    ? color.surfaceAlt
                    : highlighted === option ? color.accentSoft : 'transparent',
                })}
              >
                {!selected && suggested === option ? (
                  <Text variant="caption" tone="secondary">{t('research.suggested')}</Text>
                ) : null}
                <Text tone={mutation.isPending ? 'disabled' : highlighted === option ? 'accent' : 'primary'}>
                  {t(`research.${option.id}`)}
                </Text>
              </Pressable>
              <Divider />
            </View>
          ))}
        </>
      ) : selected ? (
        <>
          <Evidence summary={summary} question={selected} />
          {demo ? <Text variant="caption" tone="secondary">{t('research.sample')}</Text> :
            <Row label={t('research.log')} onPress={() => router.push({ pathname: '/lifestyle', params: { field: selected.variable } })} />}
        </>
      ) : (
        <>
          {!demo && suggestion.isPending ? <LoadingState /> : null}
          {!demo && suggestion.isError ? (
            <ErrorState onRetry={() => void suggestion.refetch()} />
          ) : null}
          {suggested ? (
            <View style={{ gap: space.xs, paddingVertical: space.sm }}>
              <Text variant="label" tone="secondary">{t('research.suggested')}</Text>
              <Evidence summary={summary} question={suggested} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('research.pinSuggestion')}
                accessibilityState={{ disabled: mutation.isPending }}
                disabled={mutation.isPending}
                onPress={() => void save(suggested.id)}
                style={actionStyle}
              >
                <Text variant="subheading" tone={mutation.isPending ? 'disabled' : 'accent'}>{t('research.pinSuggestion')}</Text>
              </Pressable>
            </View>
          ) : null}
          <Row
            label={t('research.choose')}
            detail={suggested ? undefined : t('research.detail')}
            onPress={() => { if (!mutation.isPending) setEditing(true); }}
          />
        </>
      )}
      {editing || selected ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.md }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t(editing ? 'common.cancel' : 'research.change')} disabled={mutation.isPending}
            accessibilityState={{ disabled: mutation.isPending }}
            onPress={() => { mutation.reset(); setEditing(!editing); }}
            style={actionStyle}>
            <Text variant="subheading" tone={mutation.isPending ? 'disabled' : 'accent'}>{t(editing ? 'common.cancel' : 'research.change')}</Text>
          </Pressable>
          {selected ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('research.remove')} disabled={mutation.isPending}
              accessibilityState={{ disabled: mutation.isPending }}
              onPress={() => void save(null)} style={actionStyle}>
              <Text variant="bodySm" tone={mutation.isPending ? 'disabled' : 'accent'}>{t('research.remove')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {mutation.isError ? <Text accessibilityRole="alert" tone="warning">{t('common.errorBody')}</Text> : null}
    </Section>
  );
}
