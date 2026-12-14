/**
 * SELENE — First Light · Public integration surface (mini 4)
 * ---------------------------------------------------------------------------
 * Minis 1-3 should import from this module only, so the internal shape of the
 * HUD can change without breaking the other modules.
 *
 *   import {
 *     MissionProvider,
 *     MissionHUD,
 *     createMissionStore,
 *     createBusAdapter,
 *     useMissionSelector,
 *   } from './mission/integration';
 *
 * See README.md for the full event and prop contracts.
 */

/* State and types. */
export type {
  Analyte,
  CommsState,
  ConstructionItem,
  ConstructionStatus,
  LifeSupportState,
  LogEntry,
  LogLevel,
  MissionPhase,
  MissionState,
  ModuleId,
  Objective,
  ObjectiveStatus,
  PanelId,
  PowerState,
  RoverState,
  SampleRecord,
  SampleStatus,
  ToggleablePanelId,
} from './types';

export { TRACKED_MODULES } from './types';

/* Events. */
export {
  createEventBus,
  MISSION_EVENT_NAMES,
  MISSION_OUTBOUND_EVENT_NAMES,
  toSampleRecord,
} from './events';
export type {
  EventBus,
  MissionEventHandler,
  MissionEventMap,
  MissionEventName,
  MissionOutboundEventHandler,
  MissionOutboundEventMap,
} from './events';

/* Phase machine. */
export {
  PHASE_HINTS,
  PHASE_LABELS,
  PHASE_ORDER,
  canTransition,
  isTerminal,
  missionDay,
  nextPhase,
  phaseIndex,
  phaseProgress,
} from './machine';

/* Store. */
export {
  createInitialState,
  createMissionStore,
  missionReducer,
  tickLocalClock,
} from './store';
export type { MissionAction, MissionStore, MissionStoreOptions } from './store';

/* Adapters. */
export {
  createBusAdapter,
  createNullAdapter,
  createPhaseJump,
} from './adapters';
export type { MissionAdapterContext, MissionHostAdapter } from './adapters';

/* React bindings. */
export {
  MissionProvider,
  useMissionSelector,
  useMissionState,
  useMissionStore,
} from './MissionProvider';
export type { MissionProviderProps } from './MissionProvider';

/* Derived values. */
export {
  formatClock,
  formatMet,
  selectActiveObjective,
  selectConstructionCompletion,
  selectConsumablePressure,
  selectLastLog,
  selectLatestSample,
  selectMet,
  selectNextConstructionItem,
  selectObjectiveCompletion,
  selectOpenObjectives,
  selectPanelOpen,
  selectPhaseHint,
  selectPhaseLabel,
  selectPhaseProgress,
  selectSecuredSamples,
  selectStandalone,
} from './selectors';

/* HUD surface. */
export { MissionHUD } from '../hud/MissionHUD';
export { TitleOverlay } from '../hud/TitleOverlay';
export { SampleAnalysisPanel } from '../hud/panels/SampleAnalysisPanel';
export { LifeSupportPanel } from '../hud/panels/LifeSupportPanel';
export { ObjectivesPanel } from '../hud/panels/ObjectivesPanel';
export { ConstructionPanel } from '../hud/panels/ConstructionPanel';
export { SystemsLogPanel } from '../hud/panels/SystemsLogPanel';
export { PanelStack } from '../hud/PanelStack';
export { PANEL_TITLES } from '../hud/panels/panelMeta';
