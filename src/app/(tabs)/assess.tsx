import { router } from 'expo-router';
import { View } from 'react-native';

import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId, AssessmentMode } from '@/core/assessment-engine/types';
import { Button, Divider, Row, Screen, Section, Text, space } from '@/design-system';
import { TaskMark } from '@/features/dashboard/TaskMark';
import { useAnalytics } from '@/features/data/hooks';
import { t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';

export default function Assess() {
  const { data: a } = useAnalytics();
  const demo = usePreferences((s) => s.demoMode);
  const start = (mode: AssessmentMode, task?: AssessmentId) =>
    router.push({ pathname: '/assessment/[mode]', params: task ? { mode, task } : { mode } });

  return (
    <Screen title={t('assess.title')} bottomInset={false}>
      {demo ? (
        <Text variant="caption" tone="secondary" style={{ marginBottom: space.md }}>
          {t('common.demoNote')}
        </Text>
      ) : null}

      <Divider />
      <View style={{ gap: space.xs, paddingTop: space.md }}>
        <Text variant="statement">{t('assess.dailyTitle')}</Text>
        <Text variant="bodySm" tone="secondary">
          {t('assess.dailyBody')}
        </Text>
        {a?.dailyDoneToday ? (
          <Text variant="caption" tone="tertiary">
            {t('assess.doneTodayNote')}
          </Text>
        ) : null}
        <Button
          label={t('today.ctaDaily')}
          meta={t('today.ctaDailyMeta')}
          onPress={() => start('daily')}
          disabled={demo}
          style={{ marginTop: space.sm }}
        />
      </View>

      <Section title={t('assess.fullTitle')}>
        <Text variant="bodySm" tone="secondary" style={{ marginBottom: space.sm }}>
          {t('assess.fullBody')}
        </Text>
        <Button kind="secondary" label={t('assess.fullTitle')} onPress={() => start('full')} disabled={demo} />
      </Section>

      <Section title={t('assess.singleTitle')}>
        <Text variant="bodySm" tone="secondary" style={{ marginBottom: space.xs }}>
          {t('assess.singleBody')}
        </Text>
        {BATTERY_ORDER.map((id, i) => (
          <View key={id}>
            {i > 0 && <Divider inset={44} />}
            <Row
              leading={<TaskMark id={id} />}
              label={t(`tasks.${id}.name`)}
              detail={t(`tasks.${id}.short`)}
              onPress={demo ? undefined : () => start('single', id)}
            />
          </View>
        ))}
      </Section>

      <Section title={t('assess.tips')}>
        {(['tip1', 'tip2', 'tip3'] as const).map((k) => (
          <View key={k} style={{ flexDirection: 'row', gap: space.sm, paddingVertical: space.xxs }}>
            <Text variant="bodySm" tone="tertiary">
              —
            </Text>
            <Text variant="bodySm" tone="secondary" style={{ flex: 1 }}>
              {t(`assess.${k}`)}
            </Text>
          </View>
        ))}
      </Section>
    </Screen>
  );
}
