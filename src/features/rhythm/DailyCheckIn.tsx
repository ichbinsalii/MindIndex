import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Section, Text, minTarget, radius, space, useTheme } from '@/design-system';
import { t } from '@/i18n';
import { reviewActivityChanged } from '@/services/notifications/reviewActivity';
import { lifestyleRepo } from '@/services/database/repositories';
import { emptyLog, type LifestyleLog } from '@/types/lifestyle';

import { CHECK_IN_KEYS, compareWithYesterday, type CheckInKey } from './checkin';

const VALUES = [1, 2, 3, 4, 5] as const;

/**
 * Ten-second check-in on Today: energy and mood, 1–5, rated on their own. The comparison with
 * yesterday is shown after answering. Self-report only; it never changes a score.
 */
export function DailyCheckIn({
  today,
  todayLog,
  yesterdayLog,
}: {
  today: string;
  todayLog: LifestyleLog | null;
  yesterdayLog: LifestyleLog | null;
}) {
  const qc = useQueryClient();
  const [failed, setFailed] = useState(false);
  const answered = CHECK_IN_KEYS.filter((k) => todayLog?.[k] != null);
  const complete = answered.length === CHECK_IN_KEYS.length;

  const rate = async (key: CheckInKey, value: number) => {
    setFailed(false);
    const now = new Date().toISOString();
    const base = todayLog ?? emptyLog(today, now);
    try {
      await lifestyleRepo.upsert({ ...base, [key]: value, updatedAtUtc: now, isDemo: false });
      reviewActivityChanged();
      await qc.invalidateQueries();
    } catch {
      setFailed(true);
    }
  };

  const comparisons = CHECK_IN_KEYS.map((k) => {
    const c = compareWithYesterday(todayLog?.[k] ?? null, yesterdayLog?.[k] ?? null);
    return c ? t(`rhythm.compare.${k}.${c}`) : null;
  }).filter((x): x is string => x !== null);

  return (
    <Section title={t('rhythm.checkInTitle')}>
      {!complete ? (
        <Text variant="bodySm" tone="secondary" style={{ paddingBottom: space.xs }}>
          {t('rhythm.checkInBody')}
        </Text>
      ) : null}
      {CHECK_IN_KEYS.map((k) => (
        <RatingRow key={k} label={t(`lifestyle.${k}`)} value={todayLog?.[k] ?? null} onRate={(v) => void rate(k, v)} />
      ))}
      {complete ? (
        <View style={{ gap: 2, paddingTop: space.xs }} accessibilityLiveRegion="polite">
          <Text variant="bodySm">{comparisons.length ? comparisons.join(' ') : t('rhythm.saved')}</Text>
          <Text variant="caption" tone="tertiary">
            {t('rhythm.oneDay')}
          </Text>
        </View>
      ) : null}
      {complete && todayLog?.sleepHours == null ? (
        <Button
          kind="quiet"
          block={false}
          label={t('rhythm.addSleep')}
          onPress={() => router.push('/lifestyle')}
          style={{ marginTop: space.xs, alignSelf: 'flex-start' }}
        />
      ) : null}
      {failed ? (
        <Text variant="bodySm" tone="secondary" accessibilityLiveRegion="polite">
          {t('common.errorBody')}
        </Text>
      ) : null}
    </Section>
  );
}

function RatingRow({ label, value, onRate }: { label: string; value: number | null; onRate: (v: number) => void }) {
  const { color } = useTheme();
  return (
    <View style={{ paddingVertical: space.sm, gap: space.xs }}>
      <Text variant="body">{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
        {VALUES.map((v) => {
          const on = value === v;
          return (
            <Pressable
              key={v}
              accessibilityRole="radio"
              accessibilityState={{ selected: on, checked: on }}
              accessibilityLabel={`${label}: ${v}, ${t(`lifestyle.scale.v${v}`)}`}
              onPress={() => onRate(v)}
              style={{
                flexGrow: 1,
                flexBasis: minTarget,
                minWidth: minTarget,
                minHeight: minTarget,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: on ? color.text : color.outline,
                backgroundColor: on ? color.text : 'transparent',
              }}
            >
              <Text variant="metricSm" style={{ color: on ? color.bg : color.text }}>
                {v}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} aria-hidden>
        <Text variant="caption" tone="tertiary">
          {t('lifestyle.scale.v1')}
        </Text>
        <Text variant="caption" tone="tertiary">
          {t('lifestyle.scale.v5')}
        </Text>
      </View>
    </View>
  );
}
