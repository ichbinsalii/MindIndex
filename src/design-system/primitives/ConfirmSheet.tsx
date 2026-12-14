import { Modal, Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../themes/ThemeProvider';
import { gutter, space } from '../tokens/space';
import { Button } from './Button';
import { Text } from './Text';

/** Bottom confirmation sheet for consequential actions. Destructive confirm is a quiet text button. */
export function ConfirmSheet({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  destructive,
}: {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}) {
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  return (
    <Modal transparent visible={visible} animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onCancel}>
      {/* Tap-outside to cancel; hidden from screen readers, which use the explicit Cancel button. */}
      <Pressable
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        onPress={onCancel}
        style={{ flex: 1, backgroundColor: color.overlay }}
      />
      <View
        accessibilityViewIsModal
        style={{
          backgroundColor: color.surface,
          padding: gutter,
          paddingBottom: insets.bottom + gutter,
          gap: space.sm,
          borderTopWidth: 1,
          borderColor: color.hairline,
        }}
      >
        <Text variant="heading">{title}</Text>
        <Text variant="bodySm" tone="secondary">
          {body}
        </Text>
        <View style={{ height: space.xs }} />
        {destructive ? (
          <>
            <Button label={cancelLabel} onPress={onCancel} />
            <Button kind="secondary" label={confirmLabel} onPress={onConfirm} />
          </>
        ) : (
          <>
            <Button label={confirmLabel} onPress={onConfirm} />
            <Button kind="quiet" label={cancelLabel} onPress={onCancel} />
          </>
        )}
      </View>
    </Modal>
  );
}
