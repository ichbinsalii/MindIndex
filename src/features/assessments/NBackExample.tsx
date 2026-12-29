import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, ScrollView, View } from 'react-native';

import { Button, Text, space, useTheme } from '@/design-system';
import { t } from '@/i18n';

/** Two matches in a row, a letter that does not match, and at the end a repeat that is only one back. */
const LETTERS = ['M', 'R', 'M', 'R', 'K', 'R', 'T', 'T'] as const;

/** The untimed 2-back example: the person answers each letter and reads why. Nothing is timed or stored. */
export function NBackExample({ onClose }: { onClose: () => void }) {
  const { color } = useTheme();
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState<'match' | 'wait' | null>(null);

  const now = LETTERS[step]!;
  const oneBack = LETTERS[step - 1];
  const twoBack = LETTERS[step - 2];
  const isMatch = twoBack === now;
  const last = step === LETTERS.length - 1;

  const progress = t('common.of', { a: step + 1, b: LETTERS.length });
  const slots = [
    { label: t('nbackExample.twoBack'), letter: twoBack, compared: true },
    { label: t('nbackExample.oneBack'), letter: oneBack, compared: false },
    { label: t('nbackExample.now'), letter: now, compared: true },
  ];
  const spoken = [progress, ...slots.map((s) => `${s.label}: ${s.letter ?? t('nbackExample.none')}`)].join('. ');
  const why = twoBack === undefined ? t('nbackExample.whyEarly')
    : isMatch ? t('nbackExample.whyMatch', { a: twoBack })
    : oneBack === now ? t('nbackExample.whyOneBack', { a: twoBack, b: now })
    : t('nbackExample.whyWait', { a: twoBack, b: now });
  const feedback = answer && [
    `${t((answer === 'match') === isMatch ? 'tasks.correct' : 'tasks.incorrect')}. ${why}`,
    // From the second letter on there are two letters to carry to the next one.
    oneBack && !last ? t('nbackExample.keep', { a: oneBack, b: now }) : null,
  ].filter(Boolean).join(' ');

  const announcement = feedback ?? spoken;
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);

  const go = (to: number) => { setStep(to); setAnswer(null); };

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', gap: space.lg }}>
      <View style={{ gap: space.sm, paddingTop: space.xl }}>
        <Text accessibilityRole="header" variant="title">{t('walkthrough.title')}</Text>
        <Text variant="bodySm" tone="secondary">{t('nbackExample.about')}</Text>
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={spoken} style={{ gap: space.md, paddingVertical: space.md }}>
          <Text variant="metricSm" tone="secondary">{progress}</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {slots.map(({ label, letter, compared }) => (
              <View key={label} style={{ flex: 1, alignItems: 'center', gap: space.xs }}>
                <Text variant="caption" tone="secondary" align="center">{label}</Text>
                <Text variant="figureSm" style={{ color: compared && letter ? color.stimulusInk : color.stimulusTertiary }}>{letter ?? '–'}</Text>
                <View style={{ width: 28, height: 2, backgroundColor: compared ? color.accent : color.stimulusHairline }} />
              </View>
            ))}
          </View>
        </View>
        <Text variant="body" accessibilityLiveRegion="polite">{feedback ?? t('nbackExample.question')}</Text>
      </View>
      <View style={{ gap: space.xs }}>
        {answer ? (
          <Button label={t(last ? 'common.done' : 'common.continue')} onPress={() => (last ? onClose() : go(step + 1))} />
        ) : (
          <>
            <Button kind="secondary" label={t('tasks.working_memory_nback.match')} onPress={() => setAnswer('match')} />
            <Button kind="secondary" label={t('nbackExample.wait')} onPress={() => setAnswer('wait')} />
          </>
        )}
        <Button kind="quiet" label={t('common.back')} onPress={() => (step ? go(step - 1) : onClose())} />
      </View>
    </ScrollView>
  );
}
