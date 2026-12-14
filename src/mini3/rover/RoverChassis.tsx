import { useMemo } from 'react';
import * as THREE from 'three';
import { M } from '../core/materials';
import {
  alignY,
  barBetween,
  box,
  coilSpring,
  cyl,
  merge,
  place,
  torus,
} from '../core/geometries';
import { ROVER, WHEEL_POSITIONS } from './roverDims';

/**
 * A wedge-shaped body section, extruded across the vehicle.
 * The profile is the side view: x is fore/aft, y is up.
 */
function wedge(profile: Array<[number, number]>, width: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  profile.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geo.translate(0, 0, -width / 2);
  return geo;
}

export interface RoverChassisProps {
  castShadow?: boolean;
}

/**
 * The rover's structure: an armoured tub with a wedge nose and a sloping
 * tail, skid plates, bumpers, fenders and four independent coil-over
 * suspensions.
 *
 * The wedge nose and sloping tail are what make this read as a rover car
 * rather than a flat-bed truck: the body volume is continuous from the
 * bumper to the rear deck, with the crew cabin in the middle.
 */
export function RoverChassis({ castShadow = true }: RoverChassisProps) {
  const parts = useMemo(() => {
    const hull: THREE.BufferGeometry[] = [];
    const mli: THREE.BufferGeometry[] = [];
    const steel: THREE.BufferGeometry[] = [];
    const dark: THREE.BufferGeometry[] = [];

    const tubW = 1.36;
    const tubFront = 1.30;
    const tubRear = -1.30;

    // ---- main tub ----
    hull.push(place(box(2.60, 0.10, tubW), [0, ROVER.floorY - 0.05, 0]));
    hull.push(place(box(0.12, 0.52, tubW), [tubFront - 0.06, 0.68, 0]));
    hull.push(place(box(0.12, 0.52, tubW), [tubRear + 0.06, 0.68, 0]));
    hull.push(place(box(2.60, 0.20, 0.11), [0, 0.31, -tubW / 2 + 0.05]));
    hull.push(place(box(2.60, 0.20, 0.11), [0, 0.31, tubW / 2 - 0.05]));

    // ---- wedge nose: hood slopes up toward the cabin ----
    hull.push(
      wedge(
        [
          [tubFront, 0.42],
          [2.10, 0.42],
          [2.10, 0.74],
          [tubFront, 0.95],
        ],
        1.24,
      ),
    );
    // ---- sloping tail: deck falls away toward the rear ----
    hull.push(
      wedge(
        [
          [tubRear, 0.42],
          [-2.04, 0.46],
          [-2.04, 0.68],
          [tubRear, 0.95],
        ],
        1.24,
      ),
    );

    // ---- thermal skins on the armour flanks ----
    mli.push(place(box(2.52, 0.38, 0.045), [0, 0.73, -tubW / 2 - 0.01]));
    mli.push(place(box(2.52, 0.38, 0.045), [0, 0.73, tubW / 2 + 0.01]));
    // small thermal patches on the hood and tail deck, framed in graphite
    mli.push(place(box(0.46, 0.03, 0.70), [1.70, 0.80, 0], [0, 0, -0.28]));
    mli.push(place(box(0.42, 0.03, 0.70), [-1.64, 0.79, 0], [0, 0, 0.30]));
    for (const [px, pz, rot, w] of [
      [1.70, 0, -0.28, 0.50],
      [-1.64, 0, 0.30, 0.46],
    ] as const) {
      hull.push(place(box(w, 0.02, 0.74), [px, pz === 0 ? 0.79 : 0.79, 0], [0, 0, rot]));
    }

    // graphite trim framing the thermal flanks
    for (const s of [-1, 1]) {
      hull.push(place(box(2.58, 0.045, 0.06), [0, 0.935, s * (tubW / 2 + 0.02)]));
      hull.push(place(box(2.58, 0.045, 0.06), [0, 0.525, s * (tubW / 2 + 0.02)]));
      hull.push(place(box(0.10, 0.42, 0.07), [-1.26, 0.73, s * (tubW / 2 + 0.03)]));
      hull.push(place(box(0.10, 0.42, 0.07), [1.26, 0.73, s * (tubW / 2 + 0.03)]));
      // wheel arch lips
      hull.push(place(box(0.62, 0.09, 0.10), [0, 0.42, s * (tubW / 2 + 0.02)], [0, 0, 0]));
    }

    // ---- skid plates ----
    steel.push(place(box(2.20, 0.045, 1.16), [0, 0.26, 0]));
    steel.push(place(box(0.52, 0.04, 0.96), [1.92, 0.36, 0]));
    steel.push(place(box(0.50, 0.04, 0.96), [-1.90, 0.40, 0]));

    // ---- bumpers ----
    steel.push(barBetween(new THREE.Vector3(2.16, 0.40, -0.60), new THREE.Vector3(2.16, 0.40, 0.60), 0.055));
    steel.push(barBetween(new THREE.Vector3(-2.16, 0.44, -0.60), new THREE.Vector3(-2.16, 0.44, 0.60), 0.055));
    for (const z of [-0.50, 0.50]) {
      steel.push(barBetween(new THREE.Vector3(2.16, 0.40, z), new THREE.Vector3(1.98, 0.52, z), 0.05));
      steel.push(barBetween(new THREE.Vector3(-2.16, 0.44, z), new THREE.Vector3(-1.96, 0.56, z), 0.05));
    }

    // ---- grille recess and slats on the nose face ----
    dark.push(place(box(0.06, 0.26, 0.92), [2.09, 0.58, 0]));
    for (let i = 0; i < 8; i++) {
      const z = -0.38 + i * 0.108;
      steel.push(place(box(0.04, 0.24, 0.032), [2.12, 0.58, z]));
    }

    // ---- radiator louvres on the tail face ----
    dark.push(place(box(0.05, 0.18, 0.88), [-2.05, 0.57, 0]));
    for (let i = 0; i < 4; i++) {
      steel.push(place(box(0.05, 0.028, 0.84), [-2.08, 0.50 + i * 0.048, 0]));
    }

    // ---- tow eyes ----
    for (const [x, y] of [[2.16, 0.40], [-2.16, 0.44]]) {
      steel.push(place(torus(0.065, 0.017, 8, 14), [x + (x > 0 ? 0.02 : -0.02), y, 0], [0, Math.PI / 2, 0]));
    }

    // ---- fenders + brackets ----
    for (const w of WHEEL_POSITIONS) {
      const [x, , z] = w.position;
      steel.push(place(torus(0.545, 0.032, 8, 18, Math.PI), [x, ROVER.wheelRadius, z], [0, 0, 0]));
      for (const s of [-1, 1]) {
        steel.push(
          place(box(0.07, 0.05, 0.30), [x + s * 0.34, ROVER.wheelRadius + 0.42, z - Math.sign(z) * 0.16]),
        );
      }
    }

    // ---- suspension ----
    for (const w of WHEEL_POSITIONS) {
      const [axleX, , z] = w.position;
      const sz = Math.sign(z);
      const side = 0.68 * sz;

      steel.push(
        barBetween(new THREE.Vector3(axleX - 0.55, 0.56, side), new THREE.Vector3(axleX, 0.47, sz * 0.90), 0.045),
      );
      steel.push(
        barBetween(new THREE.Vector3(axleX - 0.55, 0.34, side), new THREE.Vector3(axleX, 0.43, sz * 0.90), 0.05),
      );
      steel.push(
        barBetween(new THREE.Vector3(axleX - 0.62, 0.43, side), new THREE.Vector3(axleX, 0.43, sz * 0.90), 0.038),
      );
      const motor = cyl(0.17, 0.17, 0.20, 18);
      motor.rotateX(Math.PI / 2);
      steel.push(place(motor, [axleX, ROVER.wheelRadius, sz * 0.80]));
      steel.push(place(cyl(0.05, 0.05, 0.26, 10), [axleX, ROVER.wheelRadius, sz * 0.90], [Math.PI / 2, 0, 0]));

      const top = new THREE.Vector3(axleX - 0.46, 0.94, side);
      const bot = new THREE.Vector3(axleX - 0.06, 0.50, sz * 0.86);
      const dir = new THREE.Vector3().subVectors(bot, top);
      const len = dir.length();
      const mid = new THREE.Vector3().addVectors(top, bot).multiplyScalar(0.5);
      const rot = alignY(dir.x, dir.y, dir.z);
      steel.push(place(cyl(0.045, 0.045, len * 0.98, 10), [mid.x, mid.y, mid.z], rot));
      steel.push(place(coilSpring(0.072, len * 0.62, 7, 0.014), [mid.x, mid.y, mid.z], rot));
    }

    return {
      hull: merge(hull),
      mli: merge(mli),
      steel: merge(steel),
      dark: merge(dark),
    };
  }, []);

  return (
    <group>
      <mesh geometry={parts.hull} material={M.hull} castShadow={castShadow} receiveShadow />
      <mesh geometry={parts.mli} material={M.skin} castShadow={castShadow} receiveShadow />
      <mesh geometry={parts.steel} material={M.steel} castShadow={castShadow} receiveShadow />
      <mesh geometry={parts.dark} material={M.hullDark} castShadow={castShadow} receiveShadow />
    </group>
  );
}
