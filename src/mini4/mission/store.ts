/**
 * SELENE — First Light · Mission store (mini 4)
 * ---------------------------------------------------------------------------
 * A small framework-agnostic store holding the whole mission state. It is
 * intentionally independent of React and of any 3D framework so that minis
 * 1-3 can drive it from plain TypeScript, from a React component, or from a
 * Three.js animation callback.
 *
 * Data flow
 *   host --(inbound bus events)--> store --(state)--> HUD
 *   HUD  --(adapter callbacks)--> host
 *   store --(notification events)--> host observers
 */

import {
  createEventBus,
  MISSION_EVENT_NAMES,
  toSampleRecord,
  type EventBus,
  type MissionEventMap,
  type MissionOutboundEventMap,
} from './events';
import { isTerminal, missionDay } from './machine';
import {
  createNullAdapter,
  type MissionAdapterContext,
  type MissionHostAdapter,
} from './adapters';
import type {
  LogEntry,
  MissionState,
  ModuleId,
  PanelId,
  ToggleablePanelId,
} from './types';

/* ------------------------------------------------------------- seed state */

const SEED_OBJECTIVES = [
  {
    id: 'obj-site',
    label: 'Confirm landing site and mark a safe traverse corridor',
    detail: 'Visual survey plus rover lidar pass within 300 m of the lander.',
    status: 'pending' as const,
  },
  {
    id: 'obj-rover',
    label: 'Deploy the crewed rover and traverse to the sampling zone',
    detail: 'Apex region, ~1.4 km from the lander.',
    status: 'pending' as const,
  },
  {
    id: 'obj-sample',
    label: 'Collect and characterise two regolith samples',
    detail: 'One bulk scoop and one drilled core.',
    status: 'pending' as const,
  },
  {
    id: 'obj-custody',
    label: 'Seal samples in the return capsule and log chain of custody',
    detail: 'Log ids, seals and storage location for each sample.',
    status: 'pending' as const,
  },
  {
    id: 'obj-base',
    label: 'Establish power, life support and comms for a 14-day stay',
    detail: 'Habitat, solar array, water and Ka-band relay.',
    status: 'pending' as const,
  },
  {
    id: 'obj-handover',
    label: 'Complete first-light outpost handover',
    detail: 'Close the construction log and hand the base to the surface team.',
    status: 'pending' as const,
  },
];

const SEED_CONSTRUCTION = [
  {
    id: 'con-habitat',
    label: 'Habitat dome',
    stage: 'inflation',
    progress: 0.18,
    status: 'building' as const,
    crew: 'EVA-1',
    note: 'Regolith berm half complete',
  },
  {
    id: 'con-array',
    label: 'Solar array, 6 kW',
    stage: 'deployment',
    progress: 0,
    status: 'planned' as const,
    crew: 'EVA-2',
  },
  {
    id: 'con-relay',
    label: 'Ka-band relay',
    stage: 'mast assembly',
    progress: 0,
    status: 'planned' as const,
    crew: 'Rover crew',
  },
  {
    id: 'con-pad',
    label: 'Regolith berm and landing pad',
    stage: 'grading',
    progress: 0,
    status: 'planned' as const,
    crew: 'Rover crew',
  },
  {
    id: 'con-rack',
    label: 'Suit charging rack',
    stage: 'wiring',
    progress: 0,
    status: 'planned' as const,
  },
];

/** The mission state before anything has been reported by a host. */
export function createInitialState(): MissionState {
  return {
    phase: 'cinematic',
    host: {
      connected: false,
      modules: [],
      metSeconds: 0,
      localMetSeconds: 0,
      clockSource: 'local',
      day: 1,
      status: 'title',
    },
    cinematic: { active: false, progress: 0, skippable: true, skipPending: false },
    lifeSupport: {
      o2Pct: 100,
      co2Ppm: 320,
      waterL: 420,
      cabinTempC: 21.5,
      cabinPressureKpa: 70.3,
      consumablesMarginPct: 100,
      status: 'stowed',
    },
    power: {
      batteryKwh: 18.4,
      solarKw: 0,
      generatorKw: 0,
      loadKw: 1.2,
      batteryPct: 100,
      status: 'pre-deploy',
    },
    rover: null,
    comms: { signalPct: 0, delayS: 1.28, status: 'pre-deploy' },
    samples: [],
    objectives: SEED_OBJECTIVES,
    construction: SEED_CONSTRUCTION,
    log: [],
    openPanels: [],
    hudVisible: true,
    overlayVisible: true,
    reducedMotion: false,
  };
}

/* ---------------------------------------------------------------- actions */

/** Internal actions the reducer understands. */
export type MissionAction =
  | { type: 'inbound'; name: keyof MissionEventMap; payload: unknown }
  | { type: 'togglePanel'; panel: PanelId; open?: boolean }
  | { type: 'setHudVisible'; visible: boolean }
  | { type: 'setOverlayVisible'; visible: boolean }
  | { type: 'setReducedMotion'; value: boolean }
  | { type: 'setLocalClock'; metSeconds: number }
  | { type: 'appendLog'; entry: LogEntry }
  | { type: 'resetSession' };

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * The mission reducer. Pure: same state + action always yields the same state.
 */
export function missionReducer(state: MissionState, action: MissionAction): MissionState {
  switch (action.type) {
    case 'inbound':
      return reduceInbound(state, action.name, action.payload);
    case 'togglePanel': {
      // One panel at a time: the rail is a tab list, so opening a panel closes
      // the previous one and the viewport stays compact over the 3D scene.
      const isOpen = state.openPanels.includes(action.panel);
      const open = action.open ?? !isOpen;
      if (open === isOpen) return state;
      return {
        ...state,
        openPanels: open ? [action.panel] : [],
      };
    }
    case 'setHudVisible':
      return state.hudVisible === action.visible
        ? state
        : { ...state, hudVisible: action.visible };
    case 'setOverlayVisible':
      return state.overlayVisible === action.visible
        ? state
        : { ...state, overlayVisible: action.visible };
    case 'setReducedMotion':
      return state.reducedMotion === action.value
        ? state
        : { ...state, reducedMotion: action.value };
    case 'setLocalClock': {
      const met = Math.max(0, action.metSeconds);
      return {
        ...state,
        host: {
          ...state.host,
          localMetSeconds: met,
          day: missionDay(met),
        },
      };
    }
    case 'appendLog': {
      const log = [...state.log, action.entry];
      // Keep the log bounded; the HUD only ever shows the tail.
      return { ...state, log: log.length > 120 ? log.slice(log.length - 120) : log };
    }
    case 'resetSession':
      return { ...createInitialState(), reducedMotion: state.reducedMotion };
    default:
      return state;
  }
}

function reduceInbound(
  state: MissionState,
  name: keyof MissionEventMap,
  payload: unknown,
): MissionState {
  switch (name) {
    case 'host:ready': {
      const event = payload as MissionEventMap['host:ready'];
      const modules: readonly ModuleId[] = state.host.modules.includes(event.module)
        ? state.host.modules
        : [...state.host.modules, event.module];
      return {
        ...state,
        host: { ...state.host, connected: true, modules },
      };
    }

    case 'mission:begin': {
      if (state.host.status === 'running') return state;
      // Fallback: with no scene module connected there is no cinematic to
      // play, so the mission starts at the landed state instead of faking one.
      const standalone = !state.host.connected;
      const met = state.host.clockSource === 'host' ? state.host.metSeconds : 0;
      const log: LogEntry[] = standalone
        ? [
            {
              id: 'log-standalone',
              met,
              level: 'warn',
              message: 'HUD-only mode — no scene module has reported in.',
              source: 'mission',
            },
          ]
        : [];
      return {
        ...state,
        overlayVisible: false,
        phase: standalone ? 'landed' : 'cinematic',
        cinematic: { ...state.cinematic, active: !standalone, progress: 0, skipPending: false },
        log: [...state.log, ...log],
        host: { ...state.host, status: 'running' },
      };
    }

    case 'mission:phase': {
      const event = payload as MissionEventMap['mission:phase'];
      if (event.phase === state.phase) {
        // Same phase, but a reason may still matter for the log.
        return state;
      }
      const leavingCinematic = state.phase === 'cinematic' && event.phase !== 'cinematic';
      const finished = event.phase === 'mission_complete';
      // A host that declares a phase without a begin event is starting the
      // session, so the title card has to come down.
      const starting = state.host.status === 'title';
      return {
        ...state,
        phase: event.phase,
        // The handover card carries the replay control, so it must come up.
        overlayVisible: finished ? true : starting ? false : state.overlayVisible,
        cinematic: leavingCinematic
          ? { ...state.cinematic, active: false, skipPending: false }
          : state.cinematic,
        host: {
          ...state.host,
          status: isTerminal(event.phase)
            ? 'complete'
            : state.host.status === 'title'
              ? 'running'
              : state.host.status,
        },
      };
    }

    case 'mission:complete': {
      return {
        ...state,
        phase: 'mission_complete',
        overlayVisible: true,
        cinematic: { ...state.cinematic, active: false },
        host: { ...state.host, status: 'complete' },
      };
    }

    case 'mission:reset':
      return { ...createInitialState(), reducedMotion: state.reducedMotion };

    case 'mission:clock': {
      const event = payload as MissionEventMap['mission:clock'];
      const met = Math.max(0, event.metSeconds);
      return {
        ...state,
        host: {
          ...state.host,
          metSeconds: met,
          localMetSeconds: met,
          day: missionDay(met),
          clockSource: 'host',
        },
      };
    }

    case 'cinematic:progress': {
      const event = payload as MissionEventMap['cinematic:progress'];
      // A progress packet that arrives after the sequence has been left (the
      // mission finished, say) must not bring the cinematic back.
      const inSequence = state.phase === 'cinematic';
      return {
        ...state,
        cinematic: {
          active: inSequence ? true : state.cinematic.active,
          progress: clamp01(event.progress),
          title: event.title,
          skippable: event.skippable ?? state.cinematic.skippable,
          skipPending: false,
        },
      };
    }

    case 'cinematic:skipped': {
      // Without a host there is nobody to confirm the skip, so the mission
      // continues locally. With a host the phase stays put until the host
      // declares the next state.
      const standalone = !state.host.connected;
      return {
        ...state,
        phase: standalone ? 'landed' : state.phase,
        cinematic: {
          ...state.cinematic,
          active: false,
          skipPending: !standalone,
        },
      };
    }

    case 'cinematic:replayed': {
      return {
        ...state,
        phase: 'cinematic',
        overlayVisible: false,
        cinematic: { ...state.cinematic, active: true, progress: 0 },
        host: { ...state.host, status: 'running' },
      };
    }

    case 'life_support:state': {
      const patch = payload as Partial<MissionState['lifeSupport']>;
      return { ...state, lifeSupport: { ...state.lifeSupport, ...patch } };
    }

    case 'power:state': {
      const patch = payload as Partial<MissionState['power']>;
      return { ...state, power: { ...state.power, ...patch } };
    }

    case 'rover:state': {
      const patch = payload as Partial<MissionState['rover']>;
      const base = state.rover ?? {
        batteryPct: 0,
        rangeKm: 0,
        speedKmh: 0,
        mode: 'docked' as const,
        status: 'offline',
      };
      return { ...state, rover: { ...base, ...patch } };
    }

    case 'comms:state': {
      const patch = payload as Partial<MissionState['comms']>;
      return { ...state, comms: { ...state.comms, ...patch } };
    }

    case 'sample:collected': {
      const event = payload as MissionEventMap['sample:collected'];
      if (state.samples.some((s) => s.id === event.id)) return state;
      const met =
        event.collectedAtMet ??
        (state.host.clockSource === 'host'
          ? state.host.metSeconds
          : state.host.localMetSeconds);
      const record = toSampleRecord(event, met);
      return { ...state, samples: [...state.samples, record] };
    }

    case 'sample:analysis': {
      const event = payload as MissionEventMap['sample:analysis'];
      let found = false;
      const samples = state.samples.map((sample) => {
        if (sample.id !== event.id) return sample;
        found = true;
        return {
          ...sample,
          analytes: event.analytes,
          status: event.status ?? sample.status,
        };
      });
      return found ? { ...state, samples } : state;
    }

    case 'sample:secured': {
      const event = payload as MissionEventMap['sample:secured'];
      let found = false;
      const samples = state.samples.map((sample) => {
        if (sample.id !== event.id) return sample;
        found = true;
        return { ...sample, status: 'secured' as const, storage: event.storage };
      });
      return found ? { ...state, samples } : state;
    }

    case 'objectives:update': {
      const event = payload as MissionEventMap['objectives:update'];
      return { ...state, objectives: event.objectives };
    }

    case 'construction:progress': {
      const event = payload as MissionEventMap['construction:progress'];
      return { ...state, construction: event.items };
    }

    case 'log': {
      const event = payload as MissionEventMap['log'];
      const met =
        state.host.clockSource === 'host'
          ? state.host.metSeconds
          : state.host.localMetSeconds;
      const entry: LogEntry = {
        id: `log-${state.log.length + 1}-${Math.round(met)}`,
        met,
        level: event.level,
        message: event.message,
        source: event.source,
      };
      return { ...state, log: [...state.log, entry] };
    }

    case 'ui:toggle_panel': {
      const event = payload as MissionEventMap['ui:toggle_panel'];
      const isOpen = state.openPanels.includes(event.panel);
      const open = event.open ?? !isOpen;
      if (open === isOpen) return state;
      return {
        ...state,
        openPanels: open ? [event.panel] : [],
      };
    }

    case 'ui:visibility':
      return { ...state, hudVisible: (payload as { visible: boolean }).visible };

    case 'ui:overlay':
      return {
        ...state,
        overlayVisible: (payload as { visible: boolean }).visible,
      };

    default:
      return state;
  }
}

/* ------------------------------------------------------------------ store */

export interface MissionStore {
  /** Current mission state. */
  getState(): MissionState;
  /** Subscribe to state changes. Returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Dispatch an internal action. */
  dispatch(action: MissionAction): void;
  /** Emit an inbound event into the mission (host -> mission). */
  emit<K extends keyof MissionEventMap>(
    event: K,
    payload: MissionEventMap[K],
  ): void;
  /** Subscribe to inbound events (host -> mission). */
  on<K extends keyof MissionEventMap>(
    event: K,
    handler: (payload: MissionEventMap[K]) => void,
  ): () => void;
  /** Subscribe to outbound notifications (mission -> host). */
  onOut<K extends keyof MissionOutboundEventMap>(
    event: K,
    handler: (payload: MissionOutboundEventMap[K]) => void,
  ): () => void;
  /** Publish an outbound notification (mission -> host). */
  publish<K extends keyof MissionOutboundEventMap>(
    event: K,
    payload: MissionOutboundEventMap[K],
  ): void;
  /** The shared event bus backing this store. */
  readonly bus: EventBus;
  /** The host adapter used for player intent. */
  readonly adapter: MissionHostAdapter;

  /* player intent helpers — each one updates state or calls the host */
  startMission(): void;
  skipCinematic(): void;
  replayMission(): void;
  togglePanel(panel: ToggleablePanelId, open?: boolean): void;
  setHudVisible(visible: boolean): void;
  setOverlayVisible(visible: boolean): void;
  setReducedMotion(value: boolean): void;
  /** Ask the host to move a sample into the custody chain. */
  markSampleSecured(sampleId: string): void;
  /**
   * Ticks the fallback clock by one second and returns the new elapsed time.
   * Does nothing once a host clock has taken over.
   */
  tickClock(): number;
  resetSession(): void;
  /** Dispose listeners created by this store. */
  dispose(): void;
}

/** Options accepted by {@link createMissionStore}. */
export interface MissionStoreOptions {
  /** Existing bus to share with the host. A new one is created when omitted. */
  bus?: EventBus;
  /** Host adapter for player intent. Defaults to a no-op adapter. */
  adapter?: MissionHostAdapter;
  /** Initial state overrides, e.g. to restore a saved mission. */
  initialState?: Partial<MissionState>;
}

/**
 * Creates the mission store. The store owns the reducer, the clock and the
 * adapter wiring; it has no dependency on React or on a renderer.
 */
export function createMissionStore(options: MissionStoreOptions = {}): MissionStore {
  const bus = options.bus ?? createEventBus();
  const adapter = options.adapter ?? createNullAdapter();
  const listeners = new Set<() => void>();
  const disposers: Array<() => void> = [];

  let state: MissionState = { ...createInitialState(), ...options.initialState };
  let clockStartedAt: number | null = null;

  const notify = () => {
    for (const listener of Array.from(listeners)) listener();
  };

  const dispatch = (action: MissionAction): void => {
    const next = missionReducer(state, action);
    if (next === state) return;
    const previousPhase = state.phase;
    state = next;

    if (action.type === 'inbound' && action.name === 'mission:begin') {
      clockStartedAt = Date.now();
    }
    if (action.type === 'resetSession') {
      clockStartedAt = null;
    }

    if (previousPhase !== state.phase) {
      bus.publish('mission:phase_changed', {
        phase: state.phase,
        previous: previousPhase,
      });
    }

    notify();
  };

  // The store listens to every inbound event on the shared bus.
  for (const name of MISSION_EVENT_NAMES) {
    disposers.push(
      bus.on(name, (payload) => {
        dispatch({ type: 'inbound', name, payload });
      }),
    );
  }

  const store: MissionStore = {
    bus,
    adapter,

    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    dispatch,

    emit(event, payload) {
      bus.emit(event, payload);
    },

    on(event, handler) {
      return bus.on(event, handler);
    },

    onOut(event, handler) {
      return bus.onOut(event, handler);
    },

    publish(event, payload) {
      bus.publish(event, payload);
    },

    startMission() {
      dispatch({ type: 'inbound', name: 'mission:begin', payload: {} });
      // Player intent travels on the adapter only, so it can never be handled twice.
      adapter.onStart?.(context());
    },

    skipCinematic() {
      dispatch({ type: 'inbound', name: 'cinematic:skipped', payload: {} });
      adapter.onSkip?.(context());
    },

    replayMission() {
      dispatch({ type: 'resetSession' });
      dispatch({ type: 'inbound', name: 'mission:begin', payload: {} });
      adapter.onReplay?.(context());
    },

    markSampleSecured(sampleId) {
      adapter.onSampleSecure?.(sampleId, context());
    },

    tickClock() {
      if (state.host.clockSource === 'host') return state.host.metSeconds;
      if (state.host.status !== 'running') return state.host.localMetSeconds;
      if (clockStartedAt === null) clockStartedAt = Date.now();
      const met = Math.floor((Date.now() - clockStartedAt) / 1000);
      dispatch({ type: 'setLocalClock', metSeconds: met });
      return met;
    },

    togglePanel(panel, open) {
      const wasOpen = state.openPanels.includes(panel);
      const next = open ?? !wasOpen;
      if (next === wasOpen) return;
      dispatch({ type: 'togglePanel', panel, open: next });
      bus.publish('ui:panel_changed', { panel, open: next });
      adapter.onPanelChange?.(panel, next, context());
    },

    setHudVisible(visible) {
      dispatch({ type: 'setHudVisible', visible });
      bus.publish('ui:visibility_changed', { visible });
      adapter.onHudVisibility?.(visible, context());
    },

    setOverlayVisible(visible) {
      dispatch({ type: 'setOverlayVisible', visible });
    },

    setReducedMotion(value) {
      dispatch({ type: 'setReducedMotion', value });
    },

    resetSession() {
      dispatch({ type: 'resetSession' });
    },

    dispose() {
      disposers.forEach((dispose) => dispose());
      disposers.length = 0;
      listeners.clear();
    },
  };

  function context(): MissionAdapterContext {
    return { store, bus };
  }

  return store;
}

/**
 * Ticks the fallback clock. Called by the React provider once per second when
 * no host clock is present. Returns the new elapsed seconds.
 */
export function tickLocalClock(store: MissionStore): number {
  return store.tickClock();
}
