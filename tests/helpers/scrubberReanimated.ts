import { useRef } from 'react';
import { View } from 'react-native';

export default { View };

export const useReducedMotion = () => true;

export function useSharedValue<T>(initial: T) {
  return useRef({ value: initial }).current;
}

export function useAnimatedStyle<T>(style: () => T) {
  return style();
}

export function withTiming<T>(value: T) {
  return value;
}
