import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import {
  Button,
  ConfirmSheet,
  ErrorState,
  HourRuler,
  LoadingState,
  Screen,
  Scrubber,
  Text,
  minTarget,
  space,
  useTheme,
} from '@/design-system';
import { Reveal } from '@/design-system/primitives/Motion';
import { FocusPressable } from '@/design-system/primitives/Focus';
import { LIFESTYLE_LABEL } from '@/features/analytics/format';
import { PersonalOnly } from '@/features/demo/PersonalOnly';
import {
  LOG_GROUPS,
  LOG_KEYS,
  controlValue,
  durationFor,
  durationLimitFor,
  durationLimitNote,
  formatLogValue,
  isDuration,
  ratingFor,
  storedInHours,
  type LogKey,
} from '@/features/rhythm/logGroups';
import { formatDate, t } from '@/i18n';
import { lifestyleRepo } from '@/services/database/repositories';
import { reviewActivityChanged } from '@/services/notifications/reviewActivity';
import { emptyLog, type LifestyleLog, type LifestylePatch } from '@/types/lifestyle';
import { todayLocal } from '@/utils/time';

export default function LifestyleScreen() {
  return (
    <PersonalOnly>
      <LifestyleScreenContent />
    </PersonalOnly>
  );
}

function LifestyleScreenContent() {
  // Bind a draft to the day on which the log was opened, even across midnight.
  const [date] = useState(todayLocal);
  const { field } = useLocalSearchParams<{ field?: string }>();
  const priority = LOG_KEYS.find((key) => key === field);
  // Keep the linked field in view without scrolling past unrelated sliders.
  const orderedGroups = priority ? LOG_GROUPS.map((group) => ({
    ...group,
    keys: [...group.keys].sort((a, b) => Number(b === priority) - Number(a === priority)),
  })).sort((a, b) => Number(b.keys[0] === priority) - Number(a.keys[0] === priority)) : LOG_GROUPS;
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['lifestyle-day', date],
    queryFn: () => lifestyleRepo.get(date),
  });
  const [edits, setEdits] = useState<LifestylePatch>({});
  // undefined: not chosen yet, so the first empty field opens; null: the person closed it.
  const [open, setOpen] = useState<LogKey | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const stored = q.data ?? emptyLog(date, '');
  const log = { ...stored, ...edits };
  const dirty = Object.keys(edits).length > 0;
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const [leaving, setLeaving] = useState(false);
  const disablePrevention = usePreventRemove(!leaving && (dirty || saving), ({ repeat }) => {
    if (!saving) setLeave(() => repeat);
  });
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/today');
  };
  const close = () => {
    if (dirty) setLeave(() => goBack);
    else goBack();
  };
  const openKey = open === undefined
    ? q.isSuccess ? priority ?? LOG_KEYS.find((key) => stored[key] === null) ?? null : null
    : open;

  const edit = (key: LogKey, input: number | null) => {
    if (saving) return;
    const value = input !== null && storedInHours(key) ? input / 60 : input;
    setError(false);
    setEdits((previous) => {
      const fields = { ...previous };
      // Returning to the original value should not overwrite a later external edit.
      if (value === stored[key]) delete fields[key];
      else fields[key] = value;
      return fields;
    });
  };

  const save = async () => {
    if (!q.isSuccess || saving || !dirty) return;
    setSaving(true);
    setError(false);
    try {
      await lifestyleRepo.upsert({
        localDate: date,
        ...edits,
        updatedAtUtc: new Date().toISOString(),
        isDemo: false,
      });
      reviewActivityChanged();
      await qc.invalidateQueries();
      setLeaving(true);
      disablePrevention();
      goBack();
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title={t('lifestyle.title')}
      kicker={formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
      accessory={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          accessibilityState={{ disabled: saving }}
          disabled={saving}
          onPress={close}
          style={{
            minWidth: minTarget,
            minHeight: minTarget,
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <Text variant="label" tone="secondary">{t('common.close')}</Text>
        </Pressable>
      }
    >
      {q.isError ? (
        <ErrorState onRetry={() => void q.refetch()} />
      ) : !q.isSuccess ? (
        <LoadingState />
      ) : (
        <View>
          {orderedGroups.map((group, g) => (
            <View key={group.id} style={{ marginTop: g === 0 ? 0 : space.xl }}>
              <Text variant="label" tone="secondary" accessibilityRole="header" style={{ paddingBottom: space.xxs }}>
                {t(`lifestyle.groups.${group.id}`)}
              </Text>
              {group.keys.map((key) => (
                <LedgerRow
                  key={key}
                  field={key}
                  log={log}
                  value={controlValue(key, log)}
                  open={openKey === key}
                  disabled={saving}
                  onToggle={() => setOpen(openKey === key ? null : key)}
                  onChange={(next) => edit(key, next)}
                />
              ))}
            </View>
          ))}
          {error ? (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="assertive"
              variant="bodySm"
              tone="warning"
              style={{ marginTop: space.md }}
            >
              {t('common.errorBody')}
            </Text>
          ) : null}
          <Button
            label={error ? t('common.retry') : t('common.save')}
            onPress={() => void save()}
            disabled={!dirty}
            loading={saving}
            style={{ marginTop: space.xl }}
          />
        </View>
      )}
      <ConfirmSheet
        visible={leave !== null}
        title={t('lifestyle.discardTitle')}
        body={t('lifestyle.discardBody')}
        confirmLabel={t('lifestyle.discard')}
        cancelLabel={t('lifestyle.keepEditing')}
        destructive
        onCancel={() => setLeave(null)}
        onConfirm={() => {
          setLeaving(true);
          disablePrevention();
          leave?.();
        }}
      />
    </Screen>
  );
}

/** One ledger line: name and value; tapping it opens only that field's control. */
function LedgerRow({
  field,
  log,
  value,
  open,
  disabled,
  onToggle,
  onChange,
}: {
  field: LogKey;
  log: Pick<LifestyleLog, LogKey>;
  value: number | null;
  open: boolean;
  disabled: boolean;
  onToggle: () => void;
  onChange: (value: number | null) => void;
}) {
  const { color } = useTheme();
  const label = t(LIFESTYLE_LABEL[field]);
  const shown = value === null ? null : formatLogValue(field, value);

  let control: ReactNode = null;
  if (open) {
    if (isDuration(field)) {
      const range = durationLimitFor(field, log);
      const note = durationLimitNote(field, range);
      control = (
        <>
          <HourRuler
            {...durationFor(field)}
            min={range.min}
            max={range.max}
            label={label}
            value={value}
            disabled={disabled}
            onChange={onChange}
          />
          {note ? (
            <Text variant="caption" tone="secondary" style={{ marginTop: space.xs }}>
              {note}
            </Text>
          ) : null}
        </>
      );
    } else control = (
      <Scrubber
        {...ratingFor(field)}
        label={label}
        value={value}
        disabled={disabled}
        showHeader={false}
        onChange={onChange}
      />
    );
  }

  return (
    <View>
      <FocusPressable
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${shown ?? t('common.notRecorded')}`}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={onToggle}
        style={({ pressed }) => ({
          minHeight: minTarget + 4,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space.sm,
          backgroundColor: pressed ? color.surfaceAlt : 'transparent',
        })}
      >
        <Text variant="body" style={{ flexShrink: 1 }}>{label}</Text>
        {shown === null ? (
          <Text variant="subheading" tone={disabled ? 'disabled' : 'accent'}>{t('lifestyle.add')}</Text>
        ) : (
          <Text variant="metric" tone={open ? 'accent' : 'primary'}>{shown}</Text>
        )}
      </FocusPressable>
      {open ? (
        <Reveal style={{ paddingBottom: space.sm }}>
          {control}
          {value !== null ? (
            <FocusPressable
              accessibilityRole="button"
              accessibilityLabel={t('lifestyle.clearField', { field: label })}
              disabled={disabled}
              onPress={() => onChange(null)}
              style={{ alignSelf: 'flex-end', minHeight: minTarget, minWidth: minTarget, justifyContent: 'center' }}
            >
              <Text variant="label" tone="secondary">{t('lifestyle.clear')}</Text>
            </FocusPressable>
          ) : null}
        </Reveal>
      ) : null}
    </View>
  );
}
