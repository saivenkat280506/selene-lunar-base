/**
 * SELENE :: First Light - Mini 2 module
 * Sculpted EVA astronauts, lunar movement and surface science gameplay.
 *
 * Public surface of the module. The host app only needs:
 *
 *   import { EVAController } from './mini2/src';
 *
 * inside a react-three-fiber <Canvas>, plus optional callbacks.
 */

export {
  EVAController,
  DEFAULT_CHARACTERS,
} from './components/EVAController.jsx';

export { Astronaut } from './components/Astronaut.jsx';
export { SampleSite } from './components/SampleSite.jsx';
export { LabStation } from './components/LabStation.jsx';
export { FootprintTrail } from './components/FootprintTrail.jsx';
export { FloatingLabel } from './components/FloatingLabel.jsx';
export { EVAInputOverlay } from './components/EVAInputOverlay.jsx';

export { AstronautController, EVA_STATES } from './rig/AstronautController.js';
export { buildAstronautRig, applyAstronautPose } from './rig/buildRig.js';
export { solveTwoBone, boneQuaternion } from './rig/ik.js';

export {
  buildAstronautParts,
  astronautProportions,
  REFERENCE_HEIGHT,
} from './geom/astronautGeometry.js';
export { suitMaterials, crewNameTape, disposeMaterialCache } from './geom/materials.js';
export { createLunarEnvironment, createLunarLights } from './geom/environment.js';
export { disposeTextureCache } from './geom/textures.js';

export { EVAQuest } from './core/evaQuest.js';
export {
  makeSiteProfile,
  analyseProfile,
  defaultSites,
  SITE_TYPES,
  hashString,
} from './core/sites.js';
export {
  SELENE_EVENTS,
  missionBus,
  createMissionBus,
  subscribeMissionEvents,
  onMissionEvent,
  emitMissionEvent,
} from './core/events.js';
export { useEVAInput, readMove } from './core/useEVAInput.js';
export { evaInput, readEVAInput, resetEVAInput } from './core/inputState.js';
export { useReducedMotion } from './core/useReducedMotion.js';

export { SELENE_PALETTE, SUIT_VARIANTS } from './theme/palette.js';
