import { router } from 'expo-router';
import { View } from 'react-native';

import { BATTERY_ORDER } from '@/core/assessment-engine/registry';
import type { AssessmentId, AssessmentMode } from '@/core/assessment-engine/types';
import { Button, Divider, Row, Screen, Section, Text, space } from '@/design-system';
import { lengthNote } from '@/features/dashboard/noIndexReason';
import { TaskMark } from '@/features/dashboard/TaskMark';
import { DemoBadge } from '@/features/demo/DemoBadge';
import { useAnalytics } from '@/features/data/hooks';
import { t } from '@/i18n';
import { usePreferences } from '@/stores/preferences';

export default function Assess() {
  const { data: a } = useAnalytics();
  const demo = usePreferences((s) => s.demoMode);
  const setDemoMode = usePreferences((s) => s.setDemoMode);
  const start = (mode: AssessmentMode, task?: AssessmentId) =>
    router.push({ pathname: '/assessment/[mode]', params: task ? { mode, task } : { mode } });

  return (
    <Screen title={t('assess.title')} accessory={<DemoBadge />} bottomInset={false}>
      {demo ? (
        <View style={{ marginBottom: space.md }}>
          <Text variant="caption" tone="secondary">{t('common.demoNote')}</Text>
          <Button kind="quiet" block={false} label={t('common.useMyData')} onPress={() => setDemoMode(false)} />
        </View>
      ) : null}

      <Divider />
      <View style={{ gap: space.xs, paddingTop: space.md }}>
        <Text variant="statement">{t('assess.dailyTitle')}</Text>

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

      <Section>
        <Button
          kind="secondary"
          label={t('assess.fullTitle')}
          meta={t('assess.fullBody')}
          onPress={() => start('full')}
          disabled={demo}
          style={{ marginTop: space.md }}
        />
        <Text variant="caption" tone="tertiary" style={{ marginTop: space.xs }}>
          {[
            a?.progress.full.status === 'calibrating' ? lengthNote(a, 'full') : t('runLength.separate.full'),
            a?.dailyDoneToday ? null : t('assess.doneTodayNote'),
          ].filter(Boolean).join(' ')}
        </Text>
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

              onPress={demo ? undefined : () => start('single', id)}
            />
          </View>
        ))}
      </Section>

      <Section>
        <Row
          label={t('assess.guideLink')}
          detail={t('assess.guideLinkDetail')}
          onPress={() => router.navigate({ pathname: '/insights', params: { view: 'guide' } })}
        />
      </Section>
    </Screen>
  );
}
