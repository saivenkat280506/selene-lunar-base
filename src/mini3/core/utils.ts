/** Small numeric helpers shared across the module. */

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Round to the nearest 0.001 - keeps generated geometry cache keys stable. */
export function r3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

/**
 * Deterministic PRNG (mulberry32). Every procedural detail in the module is
 * seeded so the base looks identical on every load and on every machine.
 */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random float in [min, max) from a seeded rng. */
export function rand(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

/** Random integer in [min, max] from a seeded rng. */
export function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(min + rng() * (max - min + 1));
}

/** Pick one element of an array from a seeded rng. */
export function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
}
