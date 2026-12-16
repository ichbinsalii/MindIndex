import { useRef } from 'react';
import { View } from 'react-native';

export default { View };

export const useReducedMotion = () => true;

export function useSharedValue<T>(initial: T) {
  const ref = useRef<{ value: T; set: (v: T) => void } | null>(null);
  if (!ref.current) {
    const box = { value: initial, set: (v: T) => { box.value = v; } };
    ref.current = box;
  }
  return ref.current;
}

export function useAnimatedStyle<T>(style: () => T) {
  return style();
}

export function withTiming<T>(value: T) {
  return value;
}

const identity = (t: number) => t;
export const Easing = { out: () => identity, cubic: identity };
