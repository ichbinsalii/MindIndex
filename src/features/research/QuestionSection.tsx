import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { FocusPressable as Pressable } from '@/design-system/primitives/Focus';

import { Divider, ErrorState, LoadingState, Row, Section, Text, space, touchTarget, useTheme } from '@/design-system';
import { ComparisonPreamble, variableLabel } from '@/features/analytics/CompareSections';
import { DayComparisonView } from '@/features/analytics/DayComparisonView';
import { domainComparison, mixedSetups, type ComparisonSource } from '@/features/analytics/dayComparisons';
import { LIFESTYLE_LABEL } from '@/features/analytics/format';
import { t } from '@/i18n';
import { missingInput, questions, type Question } from './questions';
import { useQuestion } from './useQuestion';

function Evidence({ question, source }: { question: Question; source: ComparisonSource }) {
  const comparison = domainComparison(source, question.variable, question.domain);
  const labels = {
    variable: t(LIFESTYLE_LABEL[question.variable]),
    domain: t(`domains.${question.domain}`),
  };
  const missing = comparison && comparison.status === 'insufficient'
    ? missingInput(question, source, { start: comparison.windowStart, end: comparison.windowEnd })
    : null;
  return (
    <View style={{ gap: space.xs }} accessibilityLiveRegion="polite">
      <Text variant="heading">{t(`research.${question.id}`)}</Text>
      <ComparisonPreamble comparison={comparison} task />
      <DayComparisonView
        title={t('compare.pairTitle', { variable: variableLabel(question.variable), outcome: labels.domain })}
        comparison={comparison}
        variable={question.variable}
        variableLabel={variableLabel(question.variable)}
        outcome={{ kind: 'task', label: labels.domain }}
        mixed={comparison !== null && mixedSetups(source, question.variable, question.domain, comparison)}
      />
      {missing ? (
        <Text variant="bodySm" tone="secondary">{t(`research.missing.${missing}`, labels)}</Text>
      ) : null}
    </View>
  );
}

export function QuestionSection({ source, pin }: { source: ComparisonSource; pin: ReturnType<typeof useQuestion> }) {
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
                accessibilityState={{ selected: selected === option, disabled: mutation.isPending }}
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
          <Evidence source={source} question={selected} />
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
              <Evidence source={source} question={suggested} />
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
            disabled={mutation.isPending}
            onPress={() => setEditing(true)}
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
