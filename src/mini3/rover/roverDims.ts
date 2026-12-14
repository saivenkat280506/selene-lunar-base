/**
 * Canonical rover dimensions, in metres.
 *
 * The rover is deliberately car-sized, not truck-sized: it is 4.62 m long,
 * 2.20 m across the tyres and 2.34 m to the top of the instrument mast, so a
 * 1.80 m suited astronaut stands slightly below the camera head. Every part
 * of the rover reads from this table so the assembly can never disagree.
 */
export const ROVER = {
  /** Tyre outer radius. */
  wheelRadius: 0.43,
  /** Tyre width. */
  tyreWidth: 0.3,
  /** Half track - |z| of a wheel centre. */
  trackHalf: 0.95,
  /** Front / rear axle x positions. */
  frontAxle: 1.45,
  rearAxle: -1.45,
  /** Chassis floor height above the ground. */
  floorY: 0.47,
  /** Top of the armoured tub. */
  tubTopY: 0.95,
  /** Top of the roll cage. */
  cageTopY: 1.92,
  /** Overall length including bumpers. */
  length: 4.58,
  /** Overall width across the tyres. */
  width: 2.2,
  /** |z| of a seat centre. */
  seatZ: 0.38,
  /** x of the front and rear seat rows. */
  frontSeatX: 0.32,
  rearSeatX: -0.68,
  /** Seat pan height. */
  seatY: 0.72,
} as const;

/** Wheel centres, front-left first (driver side is -Z). */
export const WHEEL_POSITIONS: ReadonlyArray<{
  position: [number, number, number];
  steerable: boolean;
}> = [
  { position: [ROVER.frontAxle, ROVER.wheelRadius, -ROVER.trackHalf], steerable: true },
  { position: [ROVER.frontAxle, ROVER.wheelRadius, ROVER.trackHalf], steerable: true },
  { position: [ROVER.rearAxle, ROVER.wheelRadius, -ROVER.trackHalf], steerable: false },
  { position: [ROVER.rearAxle, ROVER.wheelRadius, ROVER.trackHalf], steerable: false },
];
