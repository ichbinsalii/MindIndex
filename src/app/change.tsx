import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { CloseAction } from '@/components/CloseAction';
import { markerPeriods } from '@/core/experiments';
import { Button, Divider, ErrorState, LoadingState, Row, Screen, Text, space, touchTarget, useTheme } from '@/design-system';
import { FocusPressable } from '@/design-system/primitives/Focus';
import { buildChanges } from '@/features/changes/buildChanges';
import { CHANGE_KINDS, isChangeKind, type ChangeKind } from '@/features/changes/kinds';
import { useExperiments, useLocalToday } from '@/features/data/hooks';
import { PersonalOnly } from '@/features/demo/PersonalOnly';
import { formatDate, t } from '@/i18n';
import { experimentsRepo } from '@/services/database/repositories';
import { newId } from '@/services/device';
import { todayLocal } from '@/utils/time';

export default function MarkChange() {
  return <PersonalOnly><MarkChangeContent /></PersonalOnly>;
}

/** Marks today as the day a habit changes. The marker has no date field: it cannot be placed or moved later. */
function MarkChangeContent() {
  const { color } = useTheme();
  const qc = useQueryClient();
  const records = useExperiments();
  const today = useLocalToday();
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState<ChangeKind | null>(() => (isChangeKind(params.kind) ? params.kind : null));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const write = async (action: () => Promise<unknown>) => {
    if (saving) return;
    setSaving(true);
    setFailed(false);
    try {
      await action();
      await qc.invalidateQueries();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  // The day can have changed since the last render, so both use the day of the press.
  const mark = (chosen: ChangeKind) => write(() => experimentsRepo.mark({
    id: newId(),
    kind: chosen,
    ...markerPeriods(todayLocal()),
    status: 'active',
    createdAtUtc: new Date().toISOString(),
    endedAtUtc: null,
    ifThenPlan: null,
    setupDone: [],
    isDemo: false,
  }, CHANGE_KINDS.map((x) => x.kind)));
  const takeBack = (id: string) => write(() => experimentsRepo.takeBack(id, todayLocal()));

  const error = failed ? (
    <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" variant="bodySm" tone="warning" style={{ marginTop: space.sm }}>
      {t('common.errorBody')}
    </Text>
  ) : null;

  if (records.isError || !records.data) {
    return (
      <Screen title={t('changes.add')} accessory={<CloseAction />}>
        {records.isError ? <ErrorState onRetry={() => void records.refetch()} /> : <LoadingState />}
      </Screen>
    );
  }

  const marked = buildChanges(records.data, today).find((c) => c.date === today);
  if (marked) {
    return (
      <Screen title={t('changes.today')} accessory={<CloseAction />}>
        <Text variant="heading">{t(`changes.kinds.${marked.kind}`)}</Text>
        <Text variant="body" tone="secondary" accessibilityLiveRegion="polite" style={{ marginTop: space.xs }}>
          {t('changes.placed', { date: formatDate(today, { day: 'numeric', month: 'long', year: 'numeric' }) })}
        </Text>
        <View style={{ marginTop: space.lg }}>
          <Row label={t('changes.seeTrends')} onPress={() => router.dismissTo('/(tabs)/trends')} />
        </View>
        {error}
        <Button kind="secondary" label={t('changes.takeBack')} loading={saving} onPress={() => void takeBack(marked.id)} style={{ marginTop: space.md }} />
      </Screen>
    );
  }

  return (
    <Screen title={t('changes.add')} accessory={<CloseAction />}>
      <Text variant="body" tone="secondary">{t('changes.choose')}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('changes.choose')} style={{ marginTop: space.sm }}>
        {CHANGE_KINDS.map(({ kind: option }, i) => {
          const on = kind === option;
          return (
            <View key={option}>
              {i > 0 ? <Divider /> : null}
              <FocusPressable
                accessibilityRole="radio"
                accessibilityState={{ selected: on, checked: on }}
                accessibilityLabel={t(`changes.kinds.${option}`)}
                onPress={() => setKind(option)}
                style={({ pressed }) => ({
                  flexDirection: 'row', alignItems: 'center', gap: space.sm,
                  minHeight: touchTarget + 8, paddingVertical: space.sm,
                  backgroundColor: pressed ? color.surfaceAlt : 'transparent',
                })}
              >
                <Text variant="body" style={{ flex: 1 }}>{t(`changes.kinds.${option}`)}</Text>
                <View
                  style={{
                    width: 24, height: 24, borderRadius: 12, borderWidth: 1.5,
                    borderColor: on ? color.accent : color.outline,
                    backgroundColor: on ? color.accent : 'transparent',
                    alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  {on ? <Check size={14} color={color.onAccent} strokeWidth={3} /> : null}
                </View>
              </FocusPressable>
            </View>
          );
        })}
      </View>
      <Text variant="bodySm" tone="secondary" style={{ marginTop: space.md }}>{t('changes.rule')}</Text>
      {error}
      <Button
        label={t('changes.confirm')}
        disabled={!kind}
        loading={saving}
        onPress={() => { if (kind) void mark(kind); }}
        style={{ marginTop: space.md }}
      />
    </Screen>
  );
}
