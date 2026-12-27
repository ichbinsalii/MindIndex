import { View, useWindowDimensions } from 'react-native';

import type { RunnerSnapshot } from '@/core/assessment-engine/runner';
import { REACTION_CONFIG } from '@/core/assessment-engine/tasks/reactionTime';
import type { AttentionStimulus } from '@/core/assessment-engine/tasks/sustainedAttention';
import type { SymbolStimulus } from '@/core/assessment-engine/tasks/symbolMatch';
import type { AssessmentId } from '@/core/assessment-engine/types';
import { Text, radius, space, useTheme } from '@/design-system';
import { t } from '@/i18n';

import { glyphPair } from './glyphPair';
import { Glyph } from './Glyph';
import { ResponseSurface } from './ResponseSurface';

/**
 * Stimulus presentation for each task. Visual rules:
 *  - Stimuli differ by shape/position as well as colour (colour-vision safe).
 *  - Nothing animates during a trial: animation would blur stimulus onset.
 *  - Responses use onPressIn (touch-down), the earliest event available in JS.
 */
interface StageProps<T> {
  snap: RunnerSnapshot<T>;
  /** `touchedMs`: Android's own time of the touch. */
  respond: (r: string, touchedMs?: number) => void;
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
  if (!snap.feedback) return <View style={{ minHeight: 24 }} />;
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
    <Text variant="subheading" tone="secondary" align="center" accessibilityLiveRegion="polite">
      {label}
    </Text>
  );
}

function ReactionStage({ snap, respond }: StageProps<unknown>) {
  const { color } = useTheme();
  const lit = snap.stimulusVisible;
  return (
    <ResponseSurface
      accessibilityLabel={lit ? t('tasks.reaction_time.tapNow') : t('tasks.reaction_time.wait')}
      onRespond={(touchedMs) => respond('tap', touchedMs)}
      style={{
        flex: 1,
        borderRadius: radius.lg,
        backgroundColor: lit ? color.stimulusLit : color.stimulusSurface,
        borderWidth: 1,
        borderColor: lit ? color.stimulusLit : color.stimulusHairline,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.md,
      }}
    >
      {lit ? (
        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: color.onStimulus }} />
      ) : snap.feedback ? (
        <>
          <FeedbackLine snap={snap} />
          {snap.feedback === 'too_early' ? (
            <Text variant="bodySm" align="center" style={{ maxWidth: 260, color: color.stimulusSecondary }}>
              {t('tasks.reaction_time.tooEarlyBody')}
            </Text>
          ) : null}
        </>
      ) : (
        <Text variant="subheading" style={{ color: color.stimulusTertiary }}>
          {t('tasks.reaction_time.wait')}
        </Text>
      )}
    </ResponseSurface>
  );
}

function AttentionStage({ snap, respond }: StageProps<AttentionStimulus>) {
  const { color } = useTheme();
  const stim = snap.stimulusVisible ? snap.trial?.stimulus : null;
  return (
    <ResponseSurface
      accessibilityLabel={stim === 'go' ? t('tasks.sustained_attention.goLabel') : stim === 'nogo' ? t('tasks.sustained_attention.nogoLabel') : t('tasks.sustained_attention.fixationLabel')}
      onRespond={() => respond('tap')}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}
    >
      <View style={{ width: 150, height: 150, alignItems: 'center', justifyContent: 'center' }}>
        {stim === 'go' ? (
          <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: color.stimulusGo }} />
        ) : stim === 'nogo' ? (
          <View
            style={{
              width: 92,
              height: 92,
              borderWidth: 6,
              borderColor: color.stimulusInk,
              transform: [{ rotate: '45deg' }],
            }}
          />
        ) : (
          <Text variant="title" style={{ color: color.stimulusTertiary }}>
            +
          </Text>
        )}
      </View>
      <FeedbackLine snap={snap} />
    </ResponseSurface>
  );
}

function NBackStage({ snap, respond }: StageProps<string>) {
  const { color } = useTheme();
  const accepting = snap.stage === 'stim';
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
        <View style={{ minHeight: 140, justifyContent: 'center' }}>
          <Text
            variant="figure"
            style={{ fontSize: 120, lineHeight: 132, color: color.stimulusInk }}
            accessibilityLiveRegion="assertive"
          >
            {snap.stimulusVisible ? snap.trial?.stimulus : ' '}
          </Text>
        </View>
        <FeedbackLine snap={snap} />
      </View>
      <ResponseSurface
        accessibilityLabel={t('tasks.working_memory_nback.match')}
        onRespond={() => respond('match')}
        style={{
          minHeight: 88,
          borderRadius: radius.lg,
          borderWidth: 1.5,
          borderColor: accepting ? color.stimulusOutline : color.stimulusHairline,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text variant="heading" style={{ color: color.stimulusInk }}>{t('tasks.working_memory_nback.match')}</Text>
      </ResponseSurface>
    </View>
  );
}

function SymbolKey({ mapping }: { mapping: number[] }) {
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
        borderColor: color.stimulusHairline,
        paddingVertical: space.xs,
      }}
    >
      {mapping.map((digit, glyph) => (
        <View key={glyph} accessible accessibilityLabel={glyphPair(glyph, digit)} style={{ alignItems: 'center', gap: 2 }}>
          <Glyph index={glyph} size={cell} color={color.stimulusInk} />
          <Text variant="metric" style={{ color: color.stimulusSecondary }}>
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
    <ResponseSurface
      accessibilityLabel={label}
      onRespond={() => respond(value)}
      style={{
        flex: 1,
        minHeight: 88,
        borderRadius: radius.lg,
        borderWidth: 1.5,
        borderColor: color.stimulusOutline,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="heading" style={{ color: color.stimulusInk }}>{label}</Text>
    </ResponseSurface>
  );
  return (
    <View style={{ flex: 1 }}>
      {mapping.length ? <SymbolKey mapping={mapping} /> : null}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
        <View accessible={!!stim} accessibilityLabel={stim ? glyphPair(stim.glyph, stim.digit) : undefined}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.xl, minHeight: 110 }}>
          {stim ? (
            <>
              <Glyph index={stim.glyph} size={88} color={color.stimulusInk} />
              <Text variant="figure" style={{ fontSize: 80, lineHeight: 92, color: color.stimulusInk }}>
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

const foreperiodRange = `${REACTION_CONFIG.foreperiodMinMs / 1000}–${REACTION_CONFIG.foreperiodMaxMs / 1000}`;

/** Static explanation drawn with the same shapes as the task itself (no stock illustration). */
export function TaskIntroVisual({ id, mapping }: { id: AssessmentId; mapping?: number[] }) {
  const { color } = useTheme();
  const caption = (s: string) => (
    <Text variant="caption" tone="tertiary" align="center" style={{ marginTop: space.xs }}>
      {s}
    </Text>
  );
  switch (id) {
    case 'reaction_time':
      return (
        <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }} aria-hidden>
          <View style={{ flex: 1 }}>
            <View style={{ minHeight: 120, borderRadius: radius.lg, backgroundColor: color.stimulusSurface, borderWidth: 1, borderColor: color.stimulusHairline, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="label" style={{ color: color.stimulusTertiary }}>
                {t('tasks.reaction_time.wait')}
              </Text>
            </View>
            {caption(t('common.seconds', { n: foreperiodRange }))}
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ minHeight: 120, borderRadius: radius.lg, backgroundColor: color.stimulusLit, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color.onStimulus }} />
            </View>
            {caption(t('tasks.reaction_time.tapNow'))}
          </View>
        </View>
      );
    case 'sustained_attention':
      return (
        <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }} aria-hidden>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height: 96, justifyContent: 'center' }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: color.stimulusGo }} />
            </View>
            {caption(t('tasks.sustained_attention.goLabel'))}
          </View>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height: 96, justifyContent: 'center' }}>
              <View style={{ width: 48, height: 48, borderWidth: 4, borderColor: color.stimulusInk, transform: [{ rotate: '45deg' }] }} />
            </View>
            {caption(t('tasks.sustained_attention.nogoLabel'))}
          </View>
        </View>
      );
    case 'working_memory_nback': {
      const seq = ['K', 'R', 'K'];
      return (
        <View style={{ marginTop: space.xl }} aria-hidden>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.xl }}>
            {seq.map((l, i) => (
              <View key={i} style={{ alignItems: 'center', gap: space.xs }}>
                <Text variant="figureSm" style={{ color: i === 1 ? color.stimulusTertiary : color.stimulusInk }}>
                  {l}
                </Text>
                <View style={{ width: 28, height: 2, backgroundColor: i === 1 ? color.stimulusHairline : color.accent }} />
              </View>
            ))}
          </View>
          {caption(t('tasks.working_memory_nback.example'))}
        </View>
      );
    }
    case 'symbol_match':
      return mapping ? (
        <View style={{ marginTop: space.xl, gap: space.md }}>
          <SymbolKey mapping={mapping} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.lg }} aria-hidden>
            <Glyph index={0} size={40} color={color.stimulusInk} />
            <Text variant="figureSm" style={{ color: color.stimulusInk }}>{mapping[0]}</Text>
            <Text variant="label" tone="secondary">
              {t('tasks.symbol_match.yes')}
            </Text>
          </View>
        </View>
      ) : null;
  }
}
