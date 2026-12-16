import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button, Disclosure, Segmented, Text, space } from '@/design-system';
import { t } from '@/i18n';
import type { CheckFocus, CheckSetting } from '@/services/database/repositories';

const FOCUS: readonly CheckFocus[] = ['focused', 'some', 'distracted'];
const SETTING: readonly CheckSetting[] = ['quiet', 'some', 'noisy'];

/** Optional two-question self-check before a battery. Answers are context only. */
export function PreCheck({
  onDone,
}: {
  onDone: (answers: { focus: CheckFocus | null; setting: CheckSetting | null } | null) => void;
}) {
  const [focus, setFocus] = useState<CheckFocus | null>(null);
  const [setting, setSetting] = useState<CheckSetting | null>(null);
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: space.lg }}>
      <View style={{ gap: space.xs }}>
        <Text variant="title">{t('check.title')}</Text>
        <Text variant="body" tone="secondary">
          {t('check.body')}
        </Text>
      </View>
      <Disclosure title={t('assess.tips')}>
        {(['tip1', 'tip2', 'tip3'] as const).map((key) => (
          <Text key={key} variant="bodySm" tone="secondary">
            {t(`assess.${key}`)}
          </Text>
        ))}
      </Disclosure>
      <View style={{ gap: space.sm }}>
        <Text variant="subheading">{t('check.focus')}</Text>
        <Segmented
          accessibilityLabel={t('check.focus')}
          value={focus}
          onChange={setFocus}
          options={FOCUS.map((v) => ({ value: v, label: t(`check.focusOptions.${v}`) }))}
        />
      </View>
      <View style={{ gap: space.sm }}>
        <Text variant="subheading">{t('check.setting')}</Text>
        <Segmented
          accessibilityLabel={t('check.setting')}
          value={setting}
          onChange={setSetting}
          options={SETTING.map((v) => ({ value: v, label: t(`check.settingOptions.${v}`) }))}
        />
      </View>
      <View style={{ gap: space.xs, marginTop: space.md }}>
        <Button
          label={t('check.continue')}
          onPress={() => onDone(focus || setting ? { focus, setting } : null)}
        />
        <Button kind="quiet" label={t('check.skip')} onPress={() => onDone(null)} />
      </View>
    </ScrollView>
  );
}
