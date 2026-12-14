import type { InteractCallback, QualityTier, Vec3 } from '../core/types';

export type { InteractCallback, QualityTier, Vec3 };

/**
 * Imperative handle exposed by `<Rover ref={...} />`.
 *
 * The module never owns a player controller: the host decides how the rover
 * moves and calls these methods. Nothing here is required - a rover placed
 * with `position`/`rotation` works fine as a static prop.
 */
export interface RoverHandle {
  /** Teleport the rover. `yaw` is in radians. */
  setPose(position: Vec3, yaw?: number): void;
  /** Current pose of the rover root. */
  getPose(): { position: Vec3; yaw: number };
  /**
   * Drive the rover. `speed` is metres per second along the rover's heading,
   * `steer` is the front-axle steering angle in radians.
   * Steering is applied to the front wheels; the rover itself does not
   * auto-steer - the host owns the trajectory.
   */
  setDrive(speed: number, steer?: number): void;
  /** Stop all wheel motion. */
  stop(): void;
  /** Toggle the lamps and cabin screens. */
  setLights(on: boolean): void;
  /** Toggle the highlight / active state. */
  setActive(active: boolean): void;
  /** Toggle the tyre track trail left behind while driving. */
  setTrackTrail(on: boolean): void;
  /** Release any runtime resources held by the rover. */
  dispose(): void;
}

/** Props for the `<Rover />` component. */
export interface RoverProps {
  /** World position of the rover origin (centre of the chassis, ground level). */
  position?: Vec3;
  /** Heading in radians. 0 faces +X. */
  rotation?: number;
  /** Uniform scale multiplier. 1 = the documented 4.62 m rover. */
  scale?: number;
  /** Highlights the rover and raises its beacons. */
  active?: boolean;
  /** Lamps and cabin screens on. */
  headlights?: boolean;
  /** Leave tyre impressions on the ground while driving. */
  showTracks?: boolean;
  /** Detail budget. */
  quality?: QualityTier;
  /** Fired when the crew or the player interacts with a part of the rover. */
  onInteract?: InteractCallback;
  /** Optional static wheel angle, radians, for parked poses. */
  steer?: number;
  /** Optional static wheel spin, radians. */
  wheelSpin?: number;
}
