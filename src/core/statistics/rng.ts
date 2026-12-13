/**
 * Seeded, deterministic pseudo-random utilities.
 *
 * Scoring and stimulus generation must be reproducible from a stored seed, so
 * nothing in `src/core` may call `Math.random()`. These helpers are not
 * cryptographically secure and must never be used for secrets or identifiers.
 */
import type { Rng } from '@/core/assessment-engine/types';

export type { Rng };

/**
 * Mulberry32: a tiny 32-bit generator with good statistical quality for
 * stimulus shuffling. Chosen because it is trivially portable (same output in
 * Hermes, V8, JSC and a future Edge Function) and needs only 32-bit integer ops.
 * Returns floats in [0, 1).
 */
export function mulberry32(seed: number): Rng {
  // Coerce any number (including non-integers / non-finite) to a uint32 state
  // so a bad seed still yields a deterministic, valid generator.
  let state = Number.isFinite(seed) ? seed >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * FNV-1a 32-bit hash of a string's UTF-16 code units. Used to derive seeds
 * from stable identifiers (e.g. session id) and for config fingerprints.
 * Returns an unsigned 32-bit integer.
 */
export function hashStringToSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Uniform integer in [minIncl, maxIncl]. Throws on an invalid range because
 * that is a programming error, not a data condition, and silently returning a
 * value would hide it.
 */
export function randInt(rng: Rng, minIncl: number, maxIncl: number): number {
  if (!Number.isInteger(minIncl) || !Number.isInteger(maxIncl) || minIncl > maxIncl) {
    throw new RangeError(`randInt: invalid range [${minIncl}, ${maxIncl}]`);
  }
  const span = maxIncl - minIncl + 1;
  // Guard against an rng returning exactly 1 (out of contract) to keep the bound inclusive.
  const r = Math.min(rng(), 1 - Number.EPSILON);
  return minIncl + Math.floor(r * span);
}

/** Non-mutating Fisher–Yates shuffle. */
export function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(rng, 0, i);
    const tmp = out[i] as T;
    out[i] = out[j] as T;
    out[j] = tmp;
  }
  return out;
}

/** Uniformly pick one element; undefined for an empty array. */
export function pick<T>(arr: readonly T[], rng: Rng): T | undefined {
  if (arr.length === 0) return undefined;
  return arr[randInt(rng, 0, arr.length - 1)];
}
