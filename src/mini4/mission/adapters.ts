/**
 * SELENE — First Light · Host adapters (mini 4)
 * ---------------------------------------------------------------------------
 * Player intent has exactly one channel: the host adapter. The HUD never
 * guesses what the host should do; it asks the adapter, and the adapter
 * decides how to answer (move a camera, jump the cinematic, open a 3D panel).
 *
 * Two integration styles are supported, and a host should pick exactly one:
 *
 *   1. Direct adapter — implement {@link MissionHostAdapter} and pass it to
 *      {@link createMissionStore}. Simple, typed, no bus plumbing.
 *
 *   2. Bus adapter — call {@link createBusAdapter} to get an adapter that
 *      republishes intent as bus events; the host then listens on the bus.
 *
 * Never implement both for the same action, or the intent will be handled
 * twice.
 */

import type { EventBus, MissionOutboundEventMap } from './events';
import type { MissionPhase, PanelId } from './types';
import type { MissionStore } from './store';

/** Context handed to every adapter callback. */
export interface MissionAdapterContext {
  /** The mission store, for reading state and emitting events. */
  readonly store: MissionStore;
  /** The shared event bus. */
  readonly bus: EventBus;
}

/**
 * The contract minis 1-3 implement.
 * Every callback is optional: a missing callback simply means the host does
 * not handle that intent, and the HUD still updates its own state.
 */
export interface MissionHostAdapter {
  /** Identifies the adapter, e.g. "shell" or "dev-harness". */
  readonly id: string;
  /** The player started the mission from the title overlay. */
  onStart?(ctx: MissionAdapterContext): void;
  /** The player asked to skip the current cinematic sequence. */
  onSkip?(ctx: MissionAdapterContext): void;
  /** The player asked to replay the mission from the beginning. */
  onReplay?(ctx: MissionAdapterContext): void;
  /** A panel opened or closed. */
  onPanelChange?(panel: PanelId, open: boolean, ctx: MissionAdapterContext): void;
  /** HUD chrome was shown or hidden. */
  onHudVisibility?(visible: boolean, ctx: MissionAdapterContext): void;
  /** The player asked to move a sample into the custody chain.
   *  The sample and custody modules own the actual sealing; the HUD only asks. */
  onSampleSecure?(sampleId: string, ctx: MissionAdapterContext): void;
}

/**
 * The adapter used when no host is present (fallback mode).
 * It performs no host-side action but keeps the HUD fully functional.
 */
export function createNullAdapter(id = 'absent'): MissionHostAdapter {
  return { id };
}

/**
 * Builds an adapter that republishes player intent as bus events, so a host
 * that prefers to observe the bus can do so without implementing callbacks.
 */
export function createBusAdapter(bus: EventBus, id = 'bus'): MissionHostAdapter {
  const publish = <K extends keyof MissionOutboundEventMap>(
    event: K,
    payload: MissionOutboundEventMap[K],
  ): void => {
    bus.publish(event, payload);
  };

  // Only the three intent events are republished here. Panel and visibility
  // changes are notifications the store publishes itself, so republishing
  // them would fire them twice.
  return {
    id,
    onStart: () => publish('mission:start_requested', {}),
    onSkip: () => publish('mission:skip_requested', {}),
    onReplay: () => publish('mission:replay_requested', {}),
    onSampleSecure: (sampleId) => publish('sample:secure_requested', { id: sampleId }),
  };
}

/**
 * A helper for hosts that expose a phase-change entry point, e.g. to jump
 * straight to a mission state for testing. Returns a function that emits the
 * inbound phase event on the shared bus.
 */
export function createPhaseJump(bus: EventBus) {
  return (phase: MissionPhase, reason = 'host request'): void => {
    bus.emit('mission:phase', { phase, reason });
  };
}
