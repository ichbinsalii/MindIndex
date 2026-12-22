import { useMemo, useState } from 'react';
import { View } from 'react-native';

import type { DayComparison } from '@/core/scoring-engine';
import { Divider, Row, Section, Text, space, touchTarget, useTheme } from '@/design-system';
import { FocusPressable } from '@/design-system/primitives/Focus';
import { formatDate, t } from '@/i18n';
import type { ActiveLifestyleVariable } from '@/types/lifestyle';

import { DayComparisonView } from './DayComparisonView';
import {
  COMPARISON_VARIABLES,
  domainComparisons,
  logPairComparisons,
  type ComparisonSource,
} from './dayComparisons';
import { LIFESTYLE_LABEL } from './format';

export function variableLabel(variable: ActiveLifestyleVariable): string {
  return t(`lifestyle.short.${variable}`);
}

/** Window, "as of" date and the fixed explanation, shown once above a group of comparisons. */
export function ComparisonPreamble({ comparison, task = false }: { comparison: DayComparison | null; task?: boolean }) {
  return (
    <View style={{ gap: space.xs, paddingBottom: space.xs }}>
      <Text variant="bodySm" tone="secondary">{t('compare.fixed')}</Text>
      <Text variant="caption" tone="secondary">{t('compare.sameDay')}</Text>
      {task ? <Text variant="caption" tone="secondary">{t('compare.pointsNote')}</Text> : null}
      {comparison ? (
        <Text variant="caption" tone="tertiary">
          {t('compare.window', {
            start: formatDate(comparison.windowStart, { day: 'numeric', month: 'short' }),
            end: formatDate(comparison.windowEnd, { day: 'numeric', month: 'short' }),
            n: comparison.windowDays,
          })}
          {' · '}
          {t('compare.asOf', { date: formatDate(comparison.windowEnd, { day: 'numeric', month: 'long' }) })}
        </Text>
      ) : null}
    </View>
  );
}

function VariablePicker({ value, onChange }: {
  value: ActiveLifestyleVariable;
  onChange: (v: ActiveLifestyleVariable) => void;
}) {
  const { color } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Row
        label={t('compare.habit')}
        value={variableLabel(value)}
        accessibilityHint={t('compare.choose')}
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <View accessibilityRole="radiogroup" accessibilityLabel={t('compare.choose')}>
          {COMPARISON_VARIABLES.map((v) => {
            const selected = v === value;
            return (
              <View key={v}>
                <Divider />
                <FocusPressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected, checked: selected }}
                  accessibilityLabel={t(LIFESTYLE_LABEL[v])}
                  onPress={() => { onChange(v); setOpen(false); }}
                  style={({ pressed }) => ({
                    minHeight: touchTarget,
                    justifyContent: 'center',
                    paddingHorizontal: space.sm,
                    borderLeftWidth: 3,
                    borderLeftColor: selected ? color.accent : 'transparent',
                    backgroundColor: pressed ? color.surfaceAlt : selected ? color.accentSoft : 'transparent',
                  })}
                >
                  <Text tone={selected ? 'accent' : 'primary'}>{t(LIFESTYLE_LABEL[v])}</Text>
                </FocusPressable>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

/**
 * "Compare your days": one habit, all four tasks in battery order. The person chooses the habit;
 * nothing is ranked or selected by its result.
 */
export function CompareSection({ source, initial }: { source: ComparisonSource; initial: ActiveLifestyleVariable }) {
  const [variable, setVariable] = useState<ActiveLifestyleVariable>(initial);
  const rows = useMemo(() => domainComparisons(source, variable), [source, variable]);
  const label = variableLabel(variable);
  return (
    <Section title={t('compare.title')}>
      <Text variant="bodySm" tone="secondary" style={{ paddingBottom: space.xs }}>{t('compare.intro')}</Text>
      <VariablePicker value={variable} onChange={setVariable} />
      <Divider />
      <ComparisonPreamble comparison={rows[0]?.comparison ?? null} task />
      {rows.map(({ domain, comparison, mixed }, i) => (
        <View key={domain}>
          {i > 0 ? <Divider /> : null}
          <DayComparisonView
            title={t('compare.pairTitle', { variable: label, outcome: t(`domains.${domain}`) })}
            comparison={comparison}
            variable={variable}
            variableLabel={label}
            outcome={{ kind: 'task', label: t(`domains.${domain}`) }}
            mixed={mixed}
          />
        </View>
      ))}
    </Section>
  );
}

/** The four fixed log pairs, always all shown, in the fixed order. */
export function LogPairsSection({ source }: { source: ComparisonSource }) {
  const rows = useMemo(() => logPairComparisons(source), [source]);
  return (
    <Section title={t('compare.logsTitle')}>
      <Text variant="bodySm" tone="secondary" style={{ paddingBottom: space.xs }}>{t('compare.logsIntro')}</Text>
      <ComparisonPreamble comparison={rows[0]?.comparison ?? null} />
      {rows.map(({ variable, outcome, comparison }, i) => (
        <View key={`${variable}-${outcome}`}>
          {i > 0 ? <Divider /> : null}
          <DayComparisonView
            title={t('compare.pairTitle', { variable: variableLabel(variable), outcome: variableLabel(outcome) })}
            comparison={comparison}
            variable={variable}
            variableLabel={variableLabel(variable)}
            outcome={{ kind: 'log', label: variableLabel(outcome), variable: outcome }}
          />
        </View>
      ))}
    </Section>
  );
}
