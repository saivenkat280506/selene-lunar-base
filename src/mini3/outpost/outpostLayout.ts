/**
 * Authored layout of the SELENE first-light base.
 *
 * The base is centred on (0, 0, 0) with the ground at Y = 0, Y up.
 * +X is east, +Z is north. The habitat spine runs west to east:
 *
 *   berm - COMMON-01 - corridor - GEO-01
 *          |  \
 *        AL-01  corridor - BIO-01
 *
 * Equipment rings the pressurised volumes: the solar field west (clear of
 * the landing zone and the berm), the power unit east, the comms dish
 * north-west, the monitoring mast south-east, and the work deck plus
 * vehicle bay to the north where the crew and the rover work.
 */
export const OUTPOST_LAYOUT = {
  habitat: { position: [-2.4, 0, 0] as [number, number, number], radius: 2.2, length: 6.4, name: 'COMMON-01' },
  airlock: { position: [-3.4, 0, 3.3] as [number, number, number], radius: 1.15, length: 2.2, name: 'AL-01' },
  corridorGeo: { position: [1.7, 0, 0] as [number, number, number], radius: 0.95, length: 1.8 },
  labGeo: { position: [4.5, 0, 0] as [number, number, number], radius: 1.65, length: 4.0, name: 'GEO-01', domain: 'GEOLOGY LAB' },
  corridorBio: { position: [-1.6, 0, -3.0] as [number, number, number], radius: 0.95, length: 1.8 },
  labBio: { position: [-1.6, 0, -5.4] as [number, number, number], radius: 1.5, length: 3.4, name: 'BIO-01', domain: 'BIOLOGY LAB' },

  /** Radiation berm piled against the habitat's west end. */
  berm: { position: [-6.9, 0, 0] as [number, number, number], size: [4.4, 8.0] as [number, number], height: 2.6 },

  /** Work deck, sample station and vehicle bay to the north. */
  workPad: { position: [0.2, 0, 6.4] as [number, number, number], size: [7.0, 4.6] as [number, number] },
  sampleStation: { position: [-4.9, 0, 6.3] as [number, number, number] },
  parking: { position: [7.2, 0, 6.4] as [number, number, number], size: [6.4, 3.6] as [number, number] },

  /** Power and communications. */
  solar: { position: [-11.6, 0, 0] as [number, number, number] },
  dish: { position: [-7.6, 0, 7.6] as [number, number, number] },
  envMast: { position: [3.2, 0, -6.6] as [number, number, number] },
  power: { position: [7.4, 0, -3.4] as [number, number, number], rotation: -0.22 },
} as const;

/** Parking pose for the rover in the vehicle bay. */
export const ROVER_PARKING_POSE = {
  position: [7.2, 0, 6.4] as [number, number, number],
  rotation: Math.PI / 2,
};
