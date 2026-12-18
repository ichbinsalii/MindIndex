import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Animated, Easing, Platform, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { motion } from '../tokens';

/** Only opacity and transforms. Never animate measured values or delay an action. */
export function useTransitionValue(target: number, duration: number, initial = target) {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Value(reduced ? target : initial));
  const previous = useRef(reduced ? target : initial);
  useEffect(() => {
    const changed = previous.current !== target;
    previous.current = target;
    if (reduced || !changed) {
      value.setValue(target);
      return;
    }
    const transition = Animated.timing(value, {
      toValue: target,
      duration,
      easing: Easing.out(Easing.cubic),
      isInteraction: false,
      useNativeDriver: Platform.OS !== 'web',
    });
    transition.start();
    return () => transition.stop();
  }, [duration, reduced, target, value]);
  return value;
}

export function Reveal({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  const phase = useTransitionValue(1, motion.reveal, 0);
  return (
    <Animated.View style={[style, {
      opacity: phase.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
      transform: [{ translateY: phase.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) }],
    }]}>
      {children}
    </Animated.View>
  );
}
