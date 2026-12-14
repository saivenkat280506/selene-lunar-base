/**
 * SELENE — First Light · Mission phase machine (mini 4)
 * ---------------------------------------------------------------------------
 * The seven mission states and the rules for moving between them. The machine
 * is deliberately small and pure so it can be unit tested and reused by the
 * dev harness, the HUD and any host module.
 */

import type { MissionPhase } from './types';

/** Mission states in chronological order. */
export const PHASE_ORDER: readonly MissionPhase[] = [
  'cinematic',
  'landed',
  'eva',
  'sampling',
  'sample_secured',
  'base_construction',
  'mission_complete',
] as const;

/** Short label shown in the HUD spine and the phase readout. */
export const PHASE_LABELS: Record<MissionPhase, string> = {
  cinematic: 'Cinematic',
  landed: 'Landed',
  eva: 'EVA',
  sampling: 'Sampling',
  sample_secured: 'Sample secured',
  base_construction: 'Base construction',
  mission_complete: 'Mission complete',
};

/**
 * One-line description of what the player should be doing in each state.
 * Kept short so it can sit under the phase label without crowding the HUD.
 */
export const PHASE_HINTS: Record<MissionPhase, string> = {
  cinematic: 'Launch and transit sequence in progress.',
  landed: 'Crew on the surface. Survey the landing zone.',
  eva: 'Crew outside the habitat on an excursion.',
  sampling: 'Regolith sampling task under way.',
  sample_secured: 'Sample sealed and logged to the custody chain.',
  base_construction: 'Establishing the outpost at the landing site.',
  mission_complete: 'First-light handover complete. Outpost operational.',
};

/**
 * Which phases may be followed by which.
 * The host is authoritative over the mission state, so this table is used for
 * guidance and warnings, never to silently discard a host declaration.
 */
const ALLOWED_NEXT: Record<MissionPhase, readonly MissionPhase[]> = {
  cinematic: ['landed'],
  landed: ['eva', 'sampling', 'base_construction'],
  eva: ['sampling', 'sample_secured', 'landed', 'base_construction'],
  sampling: ['sample_secured', 'eva', 'landed'],
  sample_secured: ['base_construction', 'eva', 'sampling'],
  base_construction: ['mission_complete', 'eva', 'sampling'],
  mission_complete: [],
};

/** True when moving from `from` to `to` follows the mission plan. */
export function canTransition(from: MissionPhase, to: MissionPhase): boolean {
  if (from === to) return true;
  return ALLOWED_NEXT[from].includes(to);
}

/** Index of a phase in the mission timeline, 0-based. */
export function phaseIndex(phase: MissionPhase): number {
  return PHASE_ORDER.indexOf(phase);
}

/** The phase that follows `phase`, or null at the end of the mission. */
export function nextPhase(phase: MissionPhase): MissionPhase | null {
  const index = phaseIndex(phase);
  if (index < 0 || index >= PHASE_ORDER.length - 1) return null;
  return PHASE_ORDER[index + 1];
}

/** Fraction of the mission timeline completed, 0-1. */
export function phaseProgress(phase: MissionPhase): number {
  const index = phaseIndex(phase);
  if (index <= 0) return 0;
  return index / (PHASE_ORDER.length - 1);
}

/** True when the mission has reached its terminal state. */
export function isTerminal(phase: MissionPhase): boolean {
  return phase === 'mission_complete';
}

/**
 * Mission day number from mission elapsed time.
 * A lunar surface stay is planned at 14 days; day 1 starts at T+0.
 */
export function missionDay(metSeconds: number): number {
  return Math.floor(metSeconds / 86400) + 1;
}
