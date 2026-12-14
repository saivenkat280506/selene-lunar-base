/**
 * SELENE — First Light · Mission domain types (mini 4)
 * ---------------------------------------------------------------------------
 * These types are the shared contract between mini 4 (HUD / mission state) and
 * minis 1-3 (shell & cinematic, astronauts & EVA, rover & outpost hardware).
 *
 * Coordinate / scale conventions for the whole project (agreed contract):
 *   - Y is up, lunar ground sits at Y ~= 0, units are approximate metres.
 *   - World origin (0, 0, 0) is the centre of the landing site.
 *   - Palette: graphite/navy, warm white, restrained amber, regolith gray, Earth blue.
 *
 * Nothing in this file touches 3D scene geometry — it is pure state shape so
 * that any module may own its own rendering and simply report into the store.
 */

/* ------------------------------------------------------------------ phases */

/**
 * The seven mission states, in mission order.
 *
 * cinematic        launch, transit and landing sequence is playing (host-owned).
 * landed           crew is on the surface, mission clock running, idle window.
 * eva              crew is outside the habitat performing an EVA.
 * sampling         a regolith sampling task is in progress.
 * sample_secured   a sample has been logged, sealed and moved to storage.
 * base_construction the outpost is being established.
 * mission_complete  all objectives closed; handover recorded.
 */
export type MissionPhase =
  | 'cinematic'
  | 'landed'
  | 'eva'
  | 'sampling'
  | 'sample_secured'
  | 'base_construction'
  | 'mission_complete';

/** Identifier of an optional scene module that can report into the mission. */
export type ModuleId =
  | 'shell'
  | 'cinematic'
  | 'environment'
  | 'eva'
  | 'rover'
  | 'outpost'
  | 'science';

/** Modules mini 4 can display a connection badge for. */
export const TRACKED_MODULES: readonly ModuleId[] = [
  'cinematic',
  'eva',
  'rover',
] as const;

/* ------------------------------------------------------------------ panels */

/** The four interactive panels plus the auxiliary systems log. */
export type PanelId = 'samples' | 'life_support' | 'objectives' | 'construction' | 'log';

/** Panels the player can toggle from the HUD. The log panel is host-driven. */
export type ToggleablePanelId = Exclude<PanelId, 'log'>;

/* --------------------------------------------------------------- resources */

export interface LifeSupportState {
  /** Suit/rover oxygen remaining, percent of capacity. */
  readonly o2Pct: number;
  /** Cabin carbon dioxide concentration, parts per million. */
  readonly co2Ppm: number;
  /** Potable water remaining, litres. */
  readonly waterL: number;
  /** Cabin temperature, degrees Celsius. */
  readonly cabinTempC: number;
  /** Cabin pressure, kilopascals. */
  readonly cabinPressureKpa: number;
  /** Nominal consumables margin for the planned stay, percent. */
  readonly consumablesMarginPct: number;
  /** Free-form status tag from the life-support module, e.g. "nominal". */
  readonly status: string;
}

export interface PowerState {
  /** Battery bank state of charge, kilowatt-hours remaining. */
  readonly batteryKwh: number;
  /** Installed solar array output, kilowatts. */
  readonly solarKw: number;
  /** Diesel/fuel-cell generator output, kilowatts. */
  readonly generatorKw: number;
  /** Current base load drawn by the camp, kilowatts. */
  readonly loadKw: number;
  /** Battery state of charge, percent. */
  readonly batteryPct: number;
  /** How the supply is currently balanced, e.g. "solar dominant". */
  readonly status: string;
}

export interface RoverState {
  /** Rover battery state of charge, percent. */
  readonly batteryPct: number;
  /** Distance travelled since landing, kilometres. */
  readonly rangeKm: number;
  /** Current speed, kilometres per hour. */
  readonly speedKmh: number;
  /** Crewed or remote mode. */
  readonly mode: 'crewed' | 'remote' | 'docked';
  /** Free-form status tag, e.g. "nominal". */
  readonly status: string;
}

export interface CommsState {
  /** Earth link signal strength, percent. */
  readonly signalPct: number;
  /** One-way light time to Earth, seconds. */
  readonly delayS: number;
  /** Free-form status tag, e.g. "nominal". */
  readonly status: string;
}

/* ----------------------------------------------------------------- samples */

export type SampleStatus = 'collected' | 'analysing' | 'analysed' | 'secured' | 'rejected';

export interface Analyte {
  /** Instrument-derived quantity, e.g. "FeO". */
  readonly name: string;
  /** Measured value. */
  readonly value: number;
  /** Unit of measure; empty string for dimensionless ratios. */
  readonly unit: string;
  /** Method used, e.g. "XRF", "SIMS". */
  readonly method: string;
  /** Confidence in the reading, 0-100. */
  readonly confidence: number;
  /** Optional one-line interpretation shown under the value. */
  readonly note?: string;
}

export interface SampleRecord {
  /** Stable id, e.g. "S-01". Unique across the mission. */
  readonly id: string;
  /** Short human label, e.g. "Apex 2 regolith". */
  readonly label: string;
  /** Collection site, e.g. "Apex 2, +2.1 m from rim". */
  readonly site: string;
  /** Mission elapsed time at collection, seconds. */
  readonly collectedAtMet: number;
  /** Current status of the sample in the custody chain. */
  readonly status: SampleStatus;
  /** Analysis results, empty until an analysis event arrives. */
  readonly analytes: readonly Analyte[];
  /** Where the sample ended up once secured, e.g. "glovebox 1". */
  readonly storage?: string;
}

/* -------------------------------------------------------------- objectives */

export type ObjectiveStatus = 'pending' | 'active' | 'done' | 'blocked';

export interface Objective {
  /** Stable id. */
  readonly id: string;
  /** Short imperative label. */
  readonly label: string;
  /** Optional one-line clarification. */
  readonly detail?: string;
  /** Progress 0-1 for the active objective only. */
  readonly progress?: number;
  /** Status in the mission plan. */
  readonly status: ObjectiveStatus;
}

/* ------------------------------------------------------------ construction */

export type ConstructionStatus = 'planned' | 'building' | 'ready' | 'delayed';

export interface ConstructionItem {
  /** Stable id. */
  readonly id: string;
  /** Structure name, e.g. "Habitat dome". */
  readonly label: string;
  /** Assembly stage name, e.g. "inflation". */
  readonly stage: string;
  /** Completion 0-1. */
  readonly progress: number;
  /** Status of the work package. */
  readonly status: ConstructionStatus;
  /** Crew responsible, when relevant. */
  readonly crew?: string;
  /** Short note such as a dependency or delay reason. */
  readonly note?: string;
}

/* -------------------------------------------------------------- messaging */

export type LogLevel = 'info' | 'warn' | 'good';

export interface LogEntry {
  /** Monotonic id, unique per entry. */
  readonly id: string;
  /** Mission elapsed time, seconds. */
  readonly met: number;
  /** Severity band. */
  readonly level: LogLevel;
  /** One-line message. */
  readonly message: string;
  /** Originating module, when known. */
  readonly source?: string;
}

export interface Toast {
  readonly id: string;
  readonly message: string;
  readonly level: LogLevel;
}

/* ------------------------------------------------------------------- state */

export interface CinematicState {
  /** True while a host-owned launch/landing sequence is playing. */
  readonly active: boolean;
  /** Normalised sequence progress 0-1, as reported by the host. */
  readonly progress: number;
  /** Optional chapter title, e.g. "Trans-lunar injection". */
  readonly title?: string;
  /** True when the host says the sequence may be skipped. */
  readonly skippable: boolean;
  /** True while a skip request is waiting for the host to confirm. */
  readonly skipPending: boolean;
}

export interface HostState {
  /** True once at least one module has reported ready. */
  readonly connected: boolean;
  /** Modules that have reported in. */
  readonly modules: readonly ModuleId[];
  /** Mission elapsed time in seconds; authoritative clock. */
  readonly metSeconds: number;
  /** Mission elapsed time in seconds; locally extrapolated fallback clock. */
  readonly localMetSeconds: number;
  /** Source of the displayed clock: "host" or "local". */
  readonly clockSource: 'host' | 'local';
  /** Mission day number, 1-based. */
  readonly day: number;
  /** Session status. */
  readonly status: 'title' | 'running' | 'complete';
}

export interface MissionState {
  /** Current mission state. */
  readonly phase: MissionPhase;
  /** Session / clock / module connectivity. */
  readonly host: HostState;
  /** Cinematic playback state. */
  readonly cinematic: CinematicState;
  /** Life support telemetry. */
  readonly lifeSupport: LifeSupportState;
  /** Power telemetry. */
  readonly power: PowerState;
  /** Rover telemetry; null until the rover module reports in. */
  readonly rover: RoverState | null;
  /** Comms telemetry. */
  readonly comms: CommsState;
  /** Sample custody chain. */
  readonly samples: readonly SampleRecord[];
  /** Mission objectives. */
  readonly objectives: readonly Objective[];
  /** Outpost construction work packages. */
  readonly construction: readonly ConstructionItem[];
  /** Systems log, newest last. */
  readonly log: readonly LogEntry[];
  /** Open panel ids. */
  readonly openPanels: readonly PanelId[];
  /** Whether the HUD chrome is visible. */
  readonly hudVisible: boolean;
  /** Whether the title / start overlay is showing. */
  readonly overlayVisible: boolean;
  /** Whether reduced-motion preferences are honoured. */
  readonly reducedMotion: boolean;
}

/** Deep-partial patch used by telemetry updates (only the given keys change). */
export type PartialState<K extends keyof MissionState> = Partial<MissionState[K]>;
