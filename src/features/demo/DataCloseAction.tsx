import { View } from 'react-native';

import { CloseAction } from '@/components/CloseAction';
import { space } from '@/design-system';

import { DemoBadge } from './DemoBadge';

/** Header of a modal that can show sample data: the label for it, then Close. */
export function DataCloseAction() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <DemoBadge />
      <CloseAction />
    </View>
  );
}
