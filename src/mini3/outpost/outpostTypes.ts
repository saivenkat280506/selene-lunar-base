import type { InteractCallback, LightingMode, QualityTier, Vec3 } from '../core/types';

export type { InteractCallback, LightingMode, QualityTier, Vec3 };

/** Props for the `<LunarOutpost />` component. */
export interface LunarOutpostProps {
  /** Offset of the whole base. The base is authored around (0, 0, 0). */
  position?: Vec3;
  /** Y rotation of the whole base, radians. */
  rotation?: number;
  /** Uniform scale multiplier. 1 = the authored 22 m base. */
  scale?: number;
  /** Highlights the base and raises its beacons. */
  active?: boolean;
  /** Cables, crates, beacons, markers and footprints. */
  showProps?: boolean;
  /** Tyre tracks and compacted paths on the regolith. */
  showGround?: boolean;
  /** Detail budget. */
  quality?: QualityTier;
  /** Shadow map resolution used when `lights="self"`. Defaults to 2048. */
  shadowMapSize?: number;
  /**
   * `inherit` (default) uses the host scene lighting - Mini1 owns the sun.
   * `self` adds a local key/fill rig so the base can be reviewed in isolation.
   */
  lights?: LightingMode;
  /** Fired when a structure or piece of equipment is clicked. */
  onInteract?: InteractCallback;
}

export type {
  ModuleShellProps,
  HabitatProps,
  LaboratoryProps,
  AirlockProps,
  CorridorProps,
} from './structures';
export type {
  SolarArrayProps,
  CommsDishProps,
  EnvMastProps,
  PowerUnitProps,
  SampleStationProps,
  WorkPadProps,
  ParkingPadProps,
} from './equipment';
export type {
  RegolithBermProps,
  CompactedPathProps,
  TrackMarksProps,
} from './ground';
