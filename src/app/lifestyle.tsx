import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  Button,
  Divider,
  ErrorState,
  LoadingState,
  Screen,
  Scrubber,
  Text,
  minTarget,
  space,
} from '@/design-system';
import { LIFESTYLE_LABEL } from '@/features/analytics/format';
import { PersonalOnly } from '@/features/demo/PersonalOnly';
import { durationControl, ratingControl } from '@/features/rhythm/logControls';
import { formatDate, t } from '@/i18n';
import { lifestyleRepo } from '@/services/database/repositories';
import { reviewActivityChanged } from '@/services/notifications/reviewActivity';
import {
  DAILY_LOG_KEYS,
  emptyLog,
  type DailyLogKey,
  type LifestylePatch,
} from '@/types/lifestyle';
import { todayLocal } from '@/utils/time';

function controlFor(key: DailyLogKey) {
  switch (key) {
    case 'sleepHours':
      return durationControl(14, 30);
    case 'screenTimeMin':
      return durationControl(20, 30);
    case 'shortVideoMin':
      return durationControl(12, 15, true);
    case 'workHours':
      return durationControl(16, 30);
    default:
      return ratingControl(key);
  }
}

function usesHours(key: DailyLogKey) {
  return key === 'sleepHours' || key === 'workHours';
}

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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const edits = draft.date === date ? draft.fields : {};
  const stored = q.data ?? emptyLog(date, '');
  const log = { ...stored, ...edits };
  const dirty = Object.keys(edits).length > 0;

  const edit = (key: DailyLogKey, input: number | null) => {
    if (saving) return;
    const value = input !== null && usesHours(key) ? input / 60 : input;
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
          {DAILY_LOG_KEYS.map((key) => {
            const raw = log[key];
            const value = raw !== null && usesHours(key) ? raw * 60 : raw;
            return (
              <View key={key}>
                {key === 'sleepHours' ? (
                  <View style={{ paddingVertical: space.sm }}>
                    <Divider />
                  </View>
                ) : null}
                <Scrubber
                  {...controlFor(key)}
                  label={t(LIFESTYLE_LABEL[key])}
                  value={value}
                  disabled={saving}
                  onChange={(next) => edit(key, next)}
                />
              </View>
            );
          })}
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
            style={{ marginTop: space.lg }}
          />
        </View>
      )}
    </Screen>
  );
}
