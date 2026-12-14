import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, ScrollView, View } from 'react-native';

import type { AssessmentId } from '@/core/assessment-engine/types';
import { Button, Divider, Text, space } from '@/design-system';
import { t } from '@/i18n';
import { glyphPair } from './glyphPair';

/** Fixed teaching examples. No timer, trial plan, response capture or database calls. */
export function Walkthrough({ id, onClose }: { id: AssessmentId; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const examples = {
    reaction_time: [t('walkthrough.wait'), t('walkthrough.tap')],
    sustained_attention: [t('tasks.sustained_attention.goLabel'), t('tasks.sustained_attention.nogoLabel')],
    working_memory_nback: [t('walkthrough.k'), t('walkthrough.r'), t('walkthrough.again')],
    symbol_match: [
      t('walkthrough.key', { pair: glyphPair(4, 3) }),
      glyphPair(4, 8) + '. ' + t('tasks.symbol_match.no'),
      glyphPair(4, 3) + '. ' + t('tasks.symbol_match.yes'),
    ],
  }[id];
  const cue = examples[step]!;
  const progress = t('common.of', { a: step + 1, b: examples.length });
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(progress + '. ' + cue);
  }, [progress, cue]);
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: space.lg }}>
      <Text accessibilityRole="header" variant="title">{t('walkthrough.title')}</Text>
      <Text variant="bodySm" tone="secondary">{t('walkthrough.about')}</Text>
      <Divider />
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={progress + '. ' + cue} style={{ gap: space.sm }}>
        <Text variant="metricSm" tone="secondary">{progress}</Text>
        <Text variant="heading">{cue}</Text>
      </View>
      <View>
        <Button label={step === examples.length - 1 ? t('common.done') : t('common.continue')}
          onPress={() => step === examples.length - 1 ? onClose() : setStep(step + 1)} />
        <Button kind="quiet" label={t('common.back')} onPress={() => step ? setStep(step - 1) : onClose()} />
      </View>
    </ScrollView>
  );
}
