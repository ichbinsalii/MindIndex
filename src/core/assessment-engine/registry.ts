import type { AssessmentId, AssessmentMode, TaskDefinition } from './types';
import { reactionTime } from './tasks/reactionTime';
import { sustainedAttention } from './tasks/sustainedAttention';
import { symbolMatch } from './tasks/symbolMatch';
import { workingMemory } from './tasks/workingMemory';

export const TASKS: Record<AssessmentId, TaskDefinition<any>> = {
  reaction_time: reactionTime,
  sustained_attention: sustainedAttention,
  working_memory_nback: workingMemory,
  symbol_match: symbolMatch,
};

/** Order of tasks in a battery: simple → complex, so the easiest task also serves as warm-up. */
export const BATTERY_ORDER: readonly AssessmentId[] = [
  'reaction_time',
  'sustained_attention',
  'working_memory_nback',
  'symbol_match',
];

export function batteryFor(mode: AssessmentMode, single?: AssessmentId): AssessmentId[] {
  if (mode === 'single') return single ? [single] : [];
  return [...BATTERY_ORDER];
}
