import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * True while VoiceOver / TalkBack is running. Follows changes made while the screen is open.
 * react-native-web cannot detect a screen reader and always reports true, so on web the
 * screen-reader note is always shown (the cautious default).
 */
export function useScreenReaderEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((on) => {
        if (active) setEnabled(on);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setEnabled);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return enabled;
}
