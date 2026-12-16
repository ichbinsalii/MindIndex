import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { Scrubber, Section, Text, space } from '@/design-system';
import { t } from '@/i18n';
import { lifestyleRepo } from '@/services/database/repositories';
import { reviewActivityChanged } from '@/services/notifications/reviewActivity';
import type { LifestyleLog } from '@/types/lifestyle';

import { CHECK_IN_KEYS, compareWithYesterday, type CheckInKey } from './checkin';
import { ratingControl } from './logControls';

type Pending = Partial<Record<CheckInKey, number | null>>;

export function DailyCheckIn({
  today,
  todayLog,
  yesterdayLog,
}: {
  today: string;
  todayLog: LifestyleLog | null;
  yesterdayLog: LifestyleLog | null;
}) {
  return (
    <CheckInContent
      key={today}
      today={today}
      todayLog={todayLog}
      yesterdayLog={yesterdayLog}
    />
  );
}

function CheckInContent({
  today,
  todayLog,
  yesterdayLog,
}: {
  today: string;
  todayLog: LifestyleLog | null;
  yesterdayLog: LifestyleLog | null;
}) {
  const qc = useQueryClient();
  const [pending, setPending] = useState<Pending>({});
  const [failed, setFailed] = useState<Partial<Record<CheckInKey, boolean>>>({});

  const rate = async (key: CheckInKey, value: number | null) => {
    if (key in pending || value === (todayLog?.[key] ?? null)) return;
    setPending((previous) => ({ ...previous, [key]: value }));
    setFailed((previous) => ({ ...previous, [key]: false }));
    try {
      await lifestyleRepo.upsert({
        localDate: today,
        [key]: value,
        updatedAtUtc: new Date().toISOString(),
        isDemo: false,
      });
      reviewActivityChanged();
      await qc.invalidateQueries();
    } catch {
      setFailed((previous) => ({ ...previous, [key]: true }));
    } finally {
      setPending((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  };

  const complete = CHECK_IN_KEYS.every((key) => todayLog?.[key] != null);
  const comparisons = CHECK_IN_KEYS.map((key) => {
    const comparison = compareWithYesterday(
      todayLog?.[key] ?? null,
      yesterdayLog?.[key] ?? null,
    );
    return comparison ? t(`rhythm.compare.${key}.${comparison}`) : null;
  }).filter((message): message is string => message !== null);

  return (
    <Section title={t('rhythm.checkInTitle')}>
      {CHECK_IN_KEYS.map((key) => {
        const saving = key in pending;
        return (
          <View key={key}>
            <Scrubber
              {...ratingControl(key)}
              label={t(`lifestyle.${key}`)}
              value={saving ? pending[key] ?? null : todayLog?.[key] ?? null}
              disabled={saving}
              onChange={(value) => void rate(key, value)}
            />
            {failed[key] ? (
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="assertive"
                variant="bodySm"
                tone="warning"
              >
                {t('common.errorBody')}
              </Text>
            ) : null}
          </View>
        );
      })}
      {complete && Object.keys(pending).length === 0 ? (
        <View style={{ paddingTop: space.xs }} accessibilityLiveRegion="polite">
          <Text variant="bodySm">
            {comparisons.length ? comparisons.join(' ') : t('rhythm.saved')}
          </Text>
        </View>
      ) : null}
    </Section>
  );
}
