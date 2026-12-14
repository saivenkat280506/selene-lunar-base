/**
 * SELENE - First Light :: mini3 module (lunar rover and lunar outpost).
 *
 * MINI 3/4. Everything in this package is procedural: no meshes, textures or
 * fonts are loaded from disk or the network. The module is authored around
 * the world origin with Y up and the regolith surface at Y = 0.
 */

/* ---------------- core ---------------- */
export { PALETTE, hex } from './core/palette';
export type { PaletteKey } from './core/palette';
export type {
  Vec3,
  InteractKind,
  InteractTarget,
  InteractCallback,
  QualityTier,
  LightingMode,
} from './core/types';
export { Interactive } from './core/interaction';
export { ProceduralEnvironment } from './core/environment';
export type { InteractiveProps } from './core/interaction';
export { M, glow, mapped, signMaterial, disposeMaterials } from './core/materials';
export {
  box,
  cyl,
  sphere,
  torus,
  plane,
  roundedBox,
  merge,
  place,
  alignY,
  grouserSet,
  tyreCarcass,
  wheelHub,
  coilSpring,
  parabolicDish,
  shell,
  vessel,
  latticeMast,
  barBetween,
  disposeGeometries,
} from './core/geometries';
export {
  getLabelTexture,
  getPanelTexture,
  getHazardTexture,
  getGratingTexture,
  getSolarCellTexture,
  getRibbedTexture,
  getCapTexture,
  getSkinTexture,
  getWindowTexture,
  getTreadPrintTexture,
  getBootPrintTexture,
  getRegolithTexture,
  getParkingTexture,
  getMarkerTexture,
  getCrateNumberTexture,
  disposeTextures,
} from './core/textures';
export { TAU, DEG, clamp, lerp, makeRng, rand, randInt, pick } from './core/utils';

/* ---------------- rover ---------------- */
export { Rover } from './rover/Rover';
export { RoverWheel } from './rover/RoverWheel';
export { RoverChassis } from './rover/RoverChassis';
export { RoverCabin } from './rover/RoverCabin';
export { RoverEquipment } from './rover/RoverEquipment';
export { ROVER, WHEEL_POSITIONS } from './rover/roverDims';
export type { RoverHandle, RoverProps } from './rover/roverTypes';

/* ---------------- outpost ---------------- */
export { LunarOutpost } from './outpost/LunarOutpost';
export { Habitat, Laboratory, Airlock, Corridor, ModuleShell } from './outpost/structures';
export {
  SolarArray,
  CommsDish,
  EnvMast,
  PowerUnit,
  SampleStation,
  WorkPad,
  ParkingPad,
} from './outpost/equipment';
export { RegolithBerm, CompactedPath, TrackMarks } from './outpost/ground';
export { OUTPOST_LAYOUT, ROVER_PARKING_POSE } from './outpost/outpostLayout';
export type {
  LunarOutpostProps,
  HabitatProps,
  LaboratoryProps,
  AirlockProps,
  CorridorProps,
  SolarArrayProps,
  CommsDishProps,
  EnvMastProps,
  PowerUnitProps,
  SampleStationProps,
  WorkPadProps,
  ParkingPadProps,
} from './outpost/outpostTypes';

/* ---------------- props ---------------- */
export { Crate, CableRun, WarningLight, SampleMarker, FootprintField, Plate } from './props/props';
export type {
  CrateProps,
  CrateVariant,
  CableRunProps,
  WarningLightProps,
  SampleMarkerProps,
  FootprintFieldProps,
  PlateProps,
} from './props/props';
