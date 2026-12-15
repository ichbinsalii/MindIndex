import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import {
  Button,
  Divider,
  ErrorState,
  LoadingState,
  Screen,
  Segmented,
  Stepper,
  Text,
  minTarget,
  space,
} from '@/design-system';
import { addDays } from '@/core/scoring-engine';
import { LIFESTYLE_LABEL } from '@/features/analytics/format';
import { useQuestion } from '@/features/research/useQuestion';
import { PersonalOnly } from '@/features/demo/PersonalOnly';
import { t } from '@/i18n';
import { reviewActivityChanged } from '@/services/notifications/reviewActivity';
import { lifestyleRepo } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog, type LifestyleVariable } from '@/types/lifestyle';
import { todayLocal } from '@/utils/time';

type NumericSpec = { kind: 'number'; step: number; min: number; max: number; initial: number; unit: 'h' | 'min' | 'cups'; displayHours?: boolean };
type ScaleSpec = { kind: 'scale'; scale: 'scale' | 'sleepScale' };

const FIELDS: { key: LifestyleVariable; spec: NumericSpec | ScaleSpec }[] = [
  { key: 'sleepHours', spec: { kind: 'number', step: 0.5, min: 0, max: 14, initial: 7, unit: 'h' } },
  { key: 'sleepQuality', spec: { kind: 'scale', scale: 'sleepScale' } },
  { key: 'shortVideoMin', spec: { kind: 'number', step: 15, min: 0, max: 720, initial: 60, unit: 'min' } },
  { key: 'longVideoMin', spec: { kind: 'number', step: 15, min: 0, max: 720, initial: 30, unit: 'min' } },
  { key: 'screenTimeMin', spec: { kind: 'number', step: 30, min: 0, max: 1200, initial: 240, unit: 'min', displayHours: true } },
  { key: 'workHours', spec: { kind: 'number', step: 0.5, min: 0, max: 16, initial: 6, unit: 'h' } },
  { key: 'activityMin', spec: { kind: 'number', step: 10, min: 0, max: 300, initial: 30, unit: 'min' } },
  { key: 'caffeineCups', spec: { kind: 'number', step: 1, min: 0, max: 12, initial: 1, unit: 'cups' } },
  { key: 'stress', spec: { kind: 'scale', scale: 'scale' } },
  { key: 'fatigue', spec: { kind: 'scale', scale: 'scale' } },
  { key: 'focus', spec: { kind: 'scale', scale: 'scale' } },
];

/** Asked every day. Everything else waits under "More" (mood and energy are rated on Today). */
const CORE: readonly LifestyleVariable[] = ['sleepHours', 'shortVideoMin', 'screenTimeMin', 'focus'];
/**
 * Amounts that are often similar from day to day, so a person may copy yesterday's on purpose.
 * Never sleep or ratings, and never without a tap: silent defaults would invent patterns.
 */
const REUSABLE: readonly LifestyleVariable[] = ['shortVideoMin', 'longVideoMin', 'screenTimeMin', 'workHours', 'activityMin', 'caffeineCups'];

const unitLabel = (u: NumericSpec['unit']) =>
  u === 'h' ? t('lifestyle.hoursUnit') : u === 'min' ? t('lifestyle.minutesUnit') : t('lifestyle.cupsUnit');

export default function LifestyleScreen() {
  return <PersonalOnly><LifestyleScreenContent /></PersonalOnly>;
}

function LifestyleScreenContent() {
  const date = todayLocal();
  const yesterday = addDays(date, -1);
  const { selected: pinned, suggested } = useQuestion();
  const selected = pinned ?? suggested;
  const fields = selected
    ? [...FIELDS].sort((a, b) => Number(b.key === selected.variable) - Number(a.key === selected.variable))
    : FIELDS;
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['lifestyle-day', date], queryFn: () => lifestyleRepo.get(date) });
  const prev = useQuery({
    queryKey: ['lifestyle-day', yesterday],
    queryFn: () => (yesterday ? lifestyleRepo.get(yesterday) : null),
  });
  const [showMore, setShowMore] = useState(false);
  const [reused, setReused] = useState(false);
  // Edits start from the stored log (or an empty one) once it has loaded; no effect needed.
  const [edits, setEdits] = useState<LifestyleLog | null>(null);
  const [blank] = useState(() => emptyLog(date, new Date().toISOString()));
  const log: LifestyleLog | null = edits ?? (q.isSuccess ? (q.data ?? blank) : null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const set = (k: LifestyleVariable, v: number | null) => setEdits((l) => {
    const base = l ?? log;
    return base ? { ...base, [k]: v } : base;
  });

  const isMain = (k: LifestyleVariable) => CORE.includes(k) || k === selected?.variable;
  // A detail that already has a value stays in view, so nothing recorded is hidden.
  const visible = fields.filter(({ key }) => isMain(key) || showMore || (log !== null && log[key] !== null));
  const hiddenCount = fields.length - visible.length;
  const reusable = log && prev.data ? REUSABLE.filter((k) => prev.data?.[k] != null && log[k] === null) : [];
  const reuse = () => {
    const from = prev.data;
    if (!from) return;
    setEdits((l) => {
      const base = l ?? log;
      if (!base) return base;
      const next = { ...base };
      for (const k of reusable) next[k] = from[k];
      return next;
    });
    setReused(true);
  };

  const save = async () => {
    if (!log) return;
    setSaving(true);
    setError(false);
    try {
      await lifestyleRepo.upsert({ ...log, updatedAtUtc: new Date().toISOString(), isDemo: false });
      reviewActivityChanged();
      await qc.invalidateQueries();
      router.back();
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title={t('lifestyle.title')}
      accessory={
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => router.back()}
          hitSlop={space.sm}
          style={{ minWidth: minTarget, minHeight: minTarget, alignItems: 'flex-end', justifyContent: 'center' }}>
          <Text variant="label" tone="secondary">
            {t('common.close')}
          </Text>
        </Pressable>
      }
    >
      <Text variant="bodySm" tone="secondary">
        {t('lifestyle.subtitle')}
      </Text>
      {q.isLoading || !log ? (
        q.isError ? <ErrorState onRetry={() => void q.refetch()} /> : <LoadingState />
      ) : (
        <View style={{ marginTop: space.lg }}>
          {reusable.length > 0 && !reused ? (
            <Button kind="secondary" label={t('lifestyle.reuseYesterday')} accessibilityHint={t('lifestyle.reuseHint')} onPress={reuse} />
          ) : null}
          {reused ? (
            <Text variant="bodySm" tone="secondary" accessibilityLiveRegion="polite">
              {t('lifestyle.reusedNote')}
            </Text>
          ) : null}
          {visible.map(({ key, spec }, i) => (
            <View key={key}>
              {i > 0 ? <Divider /> : null}
              {key === selected?.variable ? (
                <Text variant="label" tone="accent">
                  {t(pinned ? 'research.priority' : 'research.suggestedPriority')}
                </Text>
              ) : null}
              <View style={{ paddingVertical: space.md, gap: space.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                  <Text variant="body" style={{ flexShrink: 1 }}>{t(LIFESTYLE_LABEL[key])}</Text>
                  {log[key] !== null ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={`${t('lifestyle.clear')} ${t(LIFESTYLE_LABEL[key])}`} onPress={() => set(key, null)}
                      style={{ minWidth: minTarget, minHeight: minTarget, alignItems: 'flex-end', justifyContent: 'center' }}>
                      <Text variant="caption" tone="tertiary">
                        {t('lifestyle.clear')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                {spec.kind === 'number' ? (
                  <Stepper
                    label={t(LIFESTYLE_LABEL[key])}
                    value={log[key]}
                    onChange={(v) => set(key, v)}
                    step={spec.step}
                    min={spec.min}
                    max={spec.max}
                    initial={spec.initial}
                    emptyLabel={t('common.notRecorded')}
                    format={(v) =>
                      spec.displayHours
                        ? `${Math.floor(v / 60)} ${t('lifestyle.hoursUnit')} ${v % 60 ? `${v % 60} ${t('lifestyle.minutesUnit')}` : ''}`.trim()
                        : `${v} ${unitLabel(spec.unit)}`
                    }
                  />
                ) : (
                  <>
                    <Segmented
                      accessibilityLabel={t(LIFESTYLE_LABEL[key])}
                      value={log[key] === null ? null : (String(log[key]) as '1')}
                      onChange={(v) => set(key, Number(v))}
                      options={(['1', '2', '3', '4', '5'] as const).map((n) => ({
                        value: n,
                        label: n,
                        accessibilityLabel: `${t(LIFESTYLE_LABEL[key])}: ${n}, ${t(`lifestyle.${spec.scale}.v${n}`)}`,
                      }))}
                    />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text variant="caption" tone="tertiary">{`1 · ${t(`lifestyle.${spec.scale}.v1`)}`}</Text>
                      <Text variant="caption" tone="tertiary">
                        {log[key] !== null ? t(`lifestyle.${spec.scale}.v${log[key] as 1}`) : ''}
                      </Text>
                      <Text variant="caption" tone="tertiary">{`${t(`lifestyle.${spec.scale}.v5`)} · 5`}</Text>
                    </View>
                  </>
                )}
              </View>
            </View>
          ))}
          {hiddenCount > 0 ? (
            <MoreRow label={t('lifestyle.more', { n: hiddenCount })} onPress={() => setShowMore(true)} />
          ) : showMore ? (
            <Text variant="caption" tone="tertiary" style={{ paddingVertical: space.sm }}>
              {t('lifestyle.moodOnToday')}
            </Text>
          ) : null}
          {error ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" variant="bodySm" tone="warning" style={{ marginBottom: space.sm }}>
              {t('common.errorBody')}
            </Text>
          ) : null}
          <Button label={t('common.save')} onPress={() => void save()} loading={saving} style={{ marginTop: space.md }} />
        </View>
      )}
    </Screen>
  );
}

function MoreRow({ label, onPress }: { label: string; onPress: () => void }): ReactNode {
  return (
    <>
      <Divider />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={{ minHeight: 48, justifyContent: 'center', paddingVertical: space.sm }}
      >
        <Text variant="label" tone="accent">
          {label}
        </Text>
      </Pressable>
    </>
  );
}
