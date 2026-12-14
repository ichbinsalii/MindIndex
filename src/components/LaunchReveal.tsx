import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Text, useTheme } from '@/design-system';
import { t } from '@/i18n';
import { BrandMark, Imprint } from './BrandMark';

const durationMs = 880;
const markSize = 120;

/** Mounted beside the navigator once. Storage and routing can resolve during the reveal. */
export function LaunchReveal({ skip = false }: { skip?: boolean }) {
  const { color } = useTheme();
  const reduced = useReducedMotion() || skip;
  const [done, setDone] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [laidOut, setLaidOut] = useState(false);
  const [phase] = useState(() => new Animated.Value(0));
  const started = useRef(false);
  const ready = reduced || (loaded && laidOut);

  useEffect(() => {
    if (done) return;
    if (!ready) {
      // Missing image/layout events must never strand the user on the OS splash.
      const timer = setTimeout(() => {
        SplashScreen.hide();
        setDone(true);
      }, 500);
      return () => clearTimeout(timer);
    }
    if (!started.current) {
      started.current = true;
      SplashScreen.hide();
    }
    if (reduced) return;
    const reveal = Animated.timing(phase, {
      toValue: 1, duration: durationMs, easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    });
    let active = true;
    const finish = () => { if (active) setDone(true); };
    const guard = setTimeout(finish, durationMs + 250);
    reveal.start(finish);
    return () => {
      active = false;
      clearTimeout(guard);
      reveal.stop();
    };
  }, [ready, reduced, done, phase]);

  if (done || reduced) return null;
  const curve = (inputRange: number[], outputRange: number[]) =>
    phase.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });

  return (
    <Animated.View
      testID="launch-reveal"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={() => setLaidOut(true)}
      onTouchStart={() => { if (started.current) setDone(true); }}
      style={[StyleSheet.absoluteFill, {
        backgroundColor: color.bg, justifyContent: 'center', alignItems: 'center',
        opacity: curve([0, 0.77, 1], [1, 1, 0]),
      }]}
    >
      <Animated.View style={{
        position: 'absolute', width: '100%', maxWidth: 540,
        opacity: curve([0, 0.32, 0.57, 0.77], [0, 1, 1, 0]),
        transform: [
          { translateY: curve([0, 0.45, 1], [92, 114, 121]) },
          { scaleY: curve([0, 0.2, 0.45, 0.7, 1], [0.01, 0.19, 0.38, 0.42, 0.35]) },
        ],
      }}>
        <Imprint compact />
      </Animated.View>
      <Animated.View style={{
        opacity: curve([0.58, 0.77], [1, 0]),
        transform: [{ translateY: curve([0, 0.48, 1], [0, -12, -12]) }],
      }}>
        <BrandMark size={markSize} onReady={() => setLoaded(true)} />
      </Animated.View>
      <Animated.View style={{
        position: 'absolute', opacity: curve([0.1, 0.42, 0.58, 0.77], [0, 1, 1, 0]),
        transform: [{ translateY: curve([0, 0.48], [55, 41]) }],
      }}>
        <Text variant="label" allowFontScaling={false} style={{ letterSpacing: 4 }}>{t('brand.name').toUpperCase()}</Text>
      </Animated.View>
    </Animated.View>
  );
}
