import { Check } from 'lucide-react-native';
import { View } from 'react-native';
import { FocusPressable as Pressable } from '@/design-system/primitives/Focus';

import { Divider, Text, space, touchTarget, useTheme } from '@/design-system';
import { t } from '@/i18n';

import { SETUP_STEP_IDS, type ExperimentKind } from './templates';

/** The template's set-up steps as checkboxes. Ticking is optional and never scored. */
export function SetupChecklist({
  kind,
  done,
  onChange,
}: {
  kind: ExperimentKind;
  done: readonly string[];
  onChange: (next: string[]) => void;
}) {
  const { color } = useTheme();
  return (
    <View>
      {SETUP_STEP_IDS.map((id, i) => {
        const on = done.includes(id);
        const label = t(`experiments.kinds.${kind}.setup.${id}`);
        return (
          <View key={id}>
            {i > 0 ? <Divider /> : null}
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              aria-checked={on}
              accessibilityLabel={label}
              onPress={() => onChange(on ? done.filter((x) => x !== id) : SETUP_STEP_IDS.filter((x) => x === id || done.includes(x)))}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: space.sm,
                minHeight: touchTarget, paddingVertical: space.xs,
                backgroundColor: pressed ? color.surfaceAlt : 'transparent',
              })}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  borderWidth: 1.5,
                  borderColor: on ? color.accent : color.outline,
                  backgroundColor: on ? color.accent : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {on ? <Check size={14} color={color.onAccent} strokeWidth={3} /> : null}
              </View>
              <Text variant="body" tone={on ? 'secondary' : 'primary'} style={{ flex: 1 }}>
                {label}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
