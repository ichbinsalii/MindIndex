import type { ColorTokens } from './color';

/** Zero-based position and number of completed steps. */
export function progressColor(color: ColorTokens, position: number, completed: number): string {
  if (position < completed) return color.progressComplete;
  if (position === completed) return color.progressCurrent;
  return color.progressPending;
}
