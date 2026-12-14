/**
 * SELENE — First Light · Typed event catalogue (mini 4)
 * ---------------------------------------------------------------------------
 * One bus, two directions:
 *
 *   INBOUND  host -> mission.  Emitted by minis 1-3 (or the dev harness) to
 *            drive the HUD and the mission state machine.  Type: MissionEventMap.
 *
 *   OUTBOUND mission -> host.  Emitted by mini 4 whenever the player interacts
 *            with the HUD, so the host can react (skip a cinematic, open a
 *            panel in 3D, move the camera, ...).  Type: MissionOutboundEventMap.
 *
 * Every event name is a namespaced string literal, so the contract can be
 * checked at compile time and searched for by name.
 */

import type {
  Analyte,
  CommsState,
  ConstructionItem,
  LifeSupportState,
  LogLevel,
  ModuleId,
  MissionPhase,
  Objective,
  PanelId,
  PowerState,
  RoverState,
  SampleRecord,
  SampleStatus,
} from './types';

/** A payload with no data, used as a signal only. */
export type EmptyPayload = Record<string, never>;

/**
 * INBOUND events — the host tells the mission what is happening.
 * All payloads are partial-by-design: sending a partial telemetry state only
 * updates the keys present.
 */
export interface MissionEventMap {
  /* -------------------------------------------------------- lifecycle */

  /** A scene module has finished loading and can report telemetry. */
  'host:ready': { module: ModuleId; build?: string };
  /** Begin the mission. The host will normally follow with mission:phase. */
  'mission:begin': EmptyPayload;
  /** Declare the current mission state. Host-authoritative. */
  'mission:phase': { phase: MissionPhase; reason?: string };
  /** Mission finished; closes the session. */
  'mission:complete': { summary?: string };
  /** Reset the whole session back to the title overlay. */
  'mission:reset': EmptyPayload;
  /** Host-authoritative mission elapsed time, in seconds. */
  'mission:clock': { metSeconds: number };

  /* ------------------------------------------------------- cinematic */

  /** Cinematic playback progress, 0-1, plus optional chapter title. */
  'cinematic:progress': { progress: number; title?: string; skippable?: boolean };
  /** Host confirms the cinematic was skipped and the mission should continue. */
  'cinematic:skipped': EmptyPayload;
  /** Host confirms a replay of the cinematic started. */
  'cinematic:replayed': EmptyPayload;

  /* ------------------------------------------------------ telemetry */

  /** Partial life-support telemetry. */
  'life_support:state': Partial<LifeSupportState>;
  /** Partial power telemetry. */
  'power:state': Partial<PowerState>;
  /** Partial rover telemetry. */
  'rover:state': Partial<RoverState>;
  /** Partial comms telemetry. */
  'comms:state': Partial<CommsState>;

  /* --------------------------------------------------------- samples */

  /** A regolith sample was collected. */
  'sample:collected': {
    id: string;
    label: string;
    site: string;
    collectedAtMet?: number;
    analytes?: Analyte[];
  };
  /** Instrument results for a sample; replaces the previous analyte list. */
  'sample:analysis': { id: string; analytes: Analyte[]; status?: SampleStatus };
  /** A sample was sealed and moved into storage. */
  'sample:secured': { id: string; storage?: string };

  /* ----------------------------------------------------- mission plan */

  /** Replace the objective list (host owns the mission plan). */
  'objectives:update': { objectives: Objective[] };
  /** Replace or update the construction work packages. */
  'construction:progress': { items: ConstructionItem[] };
  /** Append a line to the systems log. */
  'log': { level: LogLevel; message: string; source?: string };

  /* ------------------------------------------------------------- ui */

  /** Host asks the HUD to open or close a panel. */
  'ui:toggle_panel': { panel: PanelId; open?: boolean };
  /** Host asks the HUD to show or hide all chrome. */
  'ui:visibility': { visible: boolean };
  /** Host asks the title overlay to appear. */
  'ui:overlay': { visible: boolean };
}

/**
 * OUTBOUND events — the mission tells the host what the player wants.
 */
export interface MissionOutboundEventMap {
  /** The player pressed Start on the title overlay. */
  'mission:start_requested': EmptyPayload;
  /** The player asked to skip the current cinematic. */
  'mission:skip_requested': EmptyPayload;
  /** The player asked to replay the mission from the title. */
  'mission:replay_requested': EmptyPayload;
  /** The mission state changed (payload carries the new and previous state). */
  'mission:phase_changed': { phase: MissionPhase; previous: MissionPhase };
  /** A panel opened or closed. */
  'ui:panel_changed': { panel: PanelId; open: boolean };
  /** The player toggled HUD chrome. */
  'ui:visibility_changed': { visible: boolean };
  /** A sample was marked as secured by the player-side UI. */
  'sample:secure_requested': { id: string };
}

/** Every inbound event name, as a runtime constant list. */
export const MISSION_EVENT_NAMES = [
  'host:ready',
  'mission:begin',
  'mission:phase',
  'mission:complete',
  'mission:reset',
  'mission:clock',
  'cinematic:progress',
  'cinematic:skipped',
  'cinematic:replayed',
  'sample:collected',
  'sample:analysis',
  'sample:secured',
  'objectives:update',
  'construction:progress',
  'life_support:state',
  'power:state',
  'rover:state',
  'comms:state',
  'log',
  'ui:toggle_panel',
  'ui:visibility',
  'ui:overlay',
] as const;

/** Every outbound event name, as a runtime constant list. */
export const MISSION_OUTBOUND_EVENT_NAMES = [
  'mission:start_requested',
  'mission:skip_requested',
  'mission:replay_requested',
  'mission:phase_changed',
  'ui:panel_changed',
  'ui:visibility_changed',
  'sample:secure_requested',
] as const;

/** Union of every event name the bus understands. */
export type MissionEventName = keyof MissionEventMap | keyof MissionOutboundEventMap;

/** Typed listener signature for an inbound event. */
export type MissionEventHandler<K extends keyof MissionEventMap> = (
  payload: MissionEventMap[K],
) => void;

/** Typed listener signature for an outbound event. */
export type MissionOutboundEventHandler<K extends keyof MissionOutboundEventMap> = (
  payload: MissionOutboundEventMap[K],
) => void;

/** Anything that can emit or observe mission events. */
export interface EventBus {
  /** Subscribe to an inbound event. Returns an unsubscribe function. */
  on<K extends keyof MissionEventMap>(
    event: K,
    handler: MissionEventHandler<K>,
  ): () => void;
  /** Subscribe to an outbound event. Returns an unsubscribe function. */
  onOut<K extends keyof MissionOutboundEventMap>(
    event: K,
    handler: MissionOutboundEventHandler<K>,
  ): () => void;
  /** Emit an inbound event into the mission. */
  emit<K extends keyof MissionEventMap>(
    event: K,
    payload: MissionEventMap[K],
  ): void;
  /** Publish an outbound event to the host. */
  publish<K extends keyof MissionOutboundEventMap>(
    event: K,
    payload: MissionOutboundEventMap[K],
  ): void;
  /** Remove every listener (used by tests and by unmounting a host). */
  clear(): void;
}

/**
 * Creates a small typed event bus.
 * Listener errors are isolated so one bad handler cannot break the mission.
 */
export function createEventBus(): EventBus {
  const inbound = new Map<string, Set<(payload: never) => void>>();
  const outbound = new Map<string, Set<(payload: never) => void>>();

  const subscribe = (
    map: Map<string, Set<(payload: never) => void>>,
    event: string,
    handler: (payload: never) => void,
  ): (() => void) => {
    let set = map.get(event);
    if (!set) {
      set = new Set();
      map.set(event, set);
    }
    set.add(handler);
    return () => {
      set!.delete(handler);
    };
  };

  const publishTo = (
    map: Map<string, Set<(payload: never) => void>>,
    event: string,
    payload: unknown,
  ): void => {
    const set = map.get(event);
    if (!set) return;
    for (const handler of Array.from(set)) {
      try {
        (handler as (p: unknown) => void)(payload);
      } catch (error) {
        // A misbehaving host listener must not take the mission down.
        console.error(`[selene] listener for "${event}" threw`, error);
      }
    }
  };

  return {
    on: (event, handler) => subscribe(inbound, event, handler as (payload: never) => void),
    onOut: (event, handler) =>
      subscribe(outbound, event, handler as (payload: never) => void),
    emit: (event, payload) => publishTo(inbound, event, payload),
    publish: (event, payload) => publishTo(outbound, event, payload),
    clear: () => {
      inbound.clear();
      outbound.clear();
    },
  };
}

/** Build a sample record from the fields a host is expected to send. */
export function toSampleRecord(
  event: MissionEventMap['sample:collected'],
  metSeconds: number,
): SampleRecord {
  return {
    id: event.id,
    label: event.label,
    site: event.site,
    collectedAtMet: event.collectedAtMet ?? metSeconds,
    status: 'collected',
    analytes: event.analytes ?? [],
  };
}
