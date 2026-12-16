import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import {
  Button,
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
  const date = todayLocal();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['lifestyle-day', date],
    queryFn: () => lifestyleRepo.get(date),
  });
  const [draft, setDraft] = useState<{ date: string; fields: LifestylePatch }>({
    date,
    fields: {},
  });
  // undefined: not chosen yet, so the first empty field opens; null: the person closed it.
  const [open, setOpen] = useState<LogKey | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const edits = draft.date === date ? draft.fields : {};
  const stored = q.data ?? emptyLog(date, '');
  const log = { ...stored, ...edits };
  const dirty = Object.keys(edits).length > 0;
  const openKey = open === undefined
    ? q.isSuccess ? LOG_KEYS.find((key) => stored[key] === null) ?? null : null
    : open;

  const edit = (key: LogKey, input: number | null) => {
    if (saving) return;
    const value = input !== null && storedInHours(key) ? input / 60 : input;
    setError(false);
    setDraft((previous) => {
      const fields: LifestylePatch = {
        ...(previous.date === date ? previous.fields : {}),
      };
      // Returning to the original value should not overwrite a later external edit.
      if (value === stored[key]) delete fields[key];
      else fields[key] = value;
      return { date, fields };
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
      kicker={formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
      accessory={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          accessibilityState={{ disabled: saving }}
          disabled={saving}
          onPress={() => router.back()}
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
          {LOG_GROUPS.map((group, g) => (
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
        <View style={{ paddingBottom: space.sm }}>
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
        </View>
      ) : null}
    </View>
  );
}
