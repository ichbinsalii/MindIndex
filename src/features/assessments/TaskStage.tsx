import { Pressable, View, useWindowDimensions } from 'react-native';

import type { RunnerSnapshot } from '@/core/assessment-engine/runner';
import type { AttentionStimulus } from '@/core/assessment-engine/tasks/sustainedAttention';
import type { SymbolStimulus } from '@/core/assessment-engine/tasks/symbolMatch';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { Text, radius, space, useTheme } from '@/design-system';
import { t } from '@/i18n';

import { Glyph } from './Glyph';

/**
 * Stimulus presentation for each task. Visual rules:
 *  - Stimuli differ by shape/position as well as colour (colour-vision safe).
 *  - Nothing animates during a trial: animation would blur stimulus onset.
 *  - Responses use onPressIn (touch-down), the earliest event available in JS.
 */
interface StageProps<T> {
  snap: RunnerSnapshot<T>;
  respond: (r: string) => void;
}

export function TaskStage({ id, mapping, ...props }: { id: AssessmentId; mapping?: number[] } & StageProps<any>) {
  switch (id) {
    case 'reaction_time':
      return <ReactionStage {...props} />;
    case 'sustained_attention':
      return <AttentionStage {...props} />;
    case 'working_memory_nback':
      return <NBackStage {...props} />;
    case 'symbol_match':
      return <SymbolStage mapping={mapping ?? []} {...props} />;
  }
}

function FeedbackLine({ snap }: { snap: RunnerSnapshot<unknown> }) {
  if (!snap.feedback) return <View style={{ height: 24 }} />;
  const label =
    snap.feedback === 'too_early'
      ? t('tasks.reaction_time.tooEarly')
      : snap.feedback === 'correct'
        ? snap.lastRtMs !== null
          ? `${t('tasks.correct')} · ${t('common.ms', { n: snap.lastRtMs })}`
          : t('tasks.correct')
        : snap.feedback === 'missed'
          ? t('tasks.missed')
          : t('tasks.incorrect');
  return (
    <Text variant="subheading" tone={snap.feedback === 'correct' ? 'signal' : 'secondary'} align="center" accessibilityLiveRegion="polite">
      {label}
    </Text>
  );
}

function ReactionStage({ snap, respond }: StageProps<unknown>) {
  const { color } = useTheme();
  const lit = snap.stimulusVisible;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={lit ? t('tasks.reaction_time.tapNow') : t('tasks.reaction_time.wait')}
      onPressIn={() => respond('tap')}
      style={{
        flex: 1,
        borderRadius: radius.lg,
        backgroundColor: lit ? color.signal : color.surface,
        borderWidth: 1,
        borderColor: lit ? color.signal : color.hairline,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.md,
      }}
    >
      {lit ? (
        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: color.onAccent }} />
      ) : snap.feedback ? (
        <>
          <FeedbackLine snap={snap} />
          {snap.feedback === 'too_early' ? (
            <Text variant="bodySm" tone="secondary" align="center" style={{ maxWidth: 260 }}>
              {t('tasks.reaction_time.tooEarlyBody')}
            </Text>
          ) : null}
        </>
      ) : (
        <Text variant="subheading" tone="tertiary">
          {t('tasks.reaction_time.wait')}
        </Text>
      )}
    </Pressable>
  );
}

function AttentionStage({ snap, respond }: StageProps<AttentionStimulus>) {
  const { color } = useTheme();
  const stim = snap.stimulusVisible ? snap.trial?.stimulus : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={stim === 'go' ? t('tasks.sustained_attention.goLabel') : stim === 'nogo' ? t('tasks.sustained_attention.nogoLabel') : '+'}
      onPressIn={() => respond('tap')}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}
    >
      <View style={{ width: 150, height: 150, alignItems: 'center', justifyContent: 'center' }}>
        {stim === 'go' ? (
          <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: color.accent }} />
        ) : stim === 'nogo' ? (
          <View
            style={{
              width: 92,
              height: 92,
              borderWidth: 6,
              borderColor: color.text,
              transform: [{ rotate: '45deg' }],
            }}
          />
        ) : (
          <Text variant="title" tone="tertiary">
            +
          </Text>
        )}
      </View>
      <FeedbackLine snap={snap} />
    </Pressable>
  );
}

function NBackStage({ snap, respond }: StageProps<string>) {
  const { color } = useTheme();
  const accepting = snap.stage === 'stim';
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
        <View style={{ height: 140, justifyContent: 'center' }}>
          <Text
            variant="figure"
            style={{ fontSize: 120, lineHeight: 132 }}
            accessibilityLiveRegion="assertive"
          >
            {snap.stimulusVisible ? snap.trial?.stimulus : ' '}
          </Text>
        </View>
        <FeedbackLine snap={snap} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('tasks.working_memory_nback.match')}
        onPressIn={() => respond('match')}
        style={({ pressed }) => ({
          minHeight: 88,
          borderRadius: radius.lg,
          borderWidth: 1.5,
          borderColor: color.outline,
          backgroundColor: pressed && accepting ? color.accentSoft : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        <Text variant="heading">{t('tasks.working_memory_nback.match')}</Text>
      </Pressable>
    </View>
  );
}

export function SymbolKey({ mapping }: { mapping: number[] }) {
  const { color } = useTheme();
  const { width } = useWindowDimensions();
  const cell = Math.min(40, (width - 40) / 9 - 4);
  return (
    <View
      accessibilityLabel={t('tasks.symbol_match.key')}
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: color.hairline,
        paddingVertical: space.xs,
      }}
    >
      {mapping.map((digit, glyph) => (
        <View key={glyph} style={{ alignItems: 'center', gap: 2 }}>
          <Glyph index={glyph} size={cell} color={color.text} />
          <Text variant="metric" tone="secondary">
            {digit}
          </Text>
        </View>
      ))}
    </View>
  );
}

function SymbolStage({ snap, respond, mapping }: StageProps<SymbolStimulus> & { mapping: number[] }) {
  const { color } = useTheme();
  const stim = snap.stimulusVisible ? snap.trial?.stimulus : null;
  const btn = (label: string, value: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => respond(value)}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 88,
        borderRadius: radius.lg,
        borderWidth: 1.5,
        borderColor: color.outline,
        backgroundColor: pressed ? color.accentSoft : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      })}
    >
      <Text variant="heading">{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1 }}>
      {mapping.length ? <SymbolKey mapping={mapping} /> : null}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xl, height: 110 }}>
          {stim ? (
            <>
              <Glyph index={stim.glyph} size={88} color={color.text} />
              <Text variant="figure" style={{ fontSize: 80, lineHeight: 92 }}>
                {stim.digit}
              </Text>
            </>
          ) : null}
        </View>
        <FeedbackLine snap={snap} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {btn(t('tasks.symbol_match.yes'), 'match')}
        {btn(t('tasks.symbol_match.no'), 'nomatch')}
      </View>
    </View>
  );
}
