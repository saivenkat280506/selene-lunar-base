import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { PALETTE } from '../core/palette';
import { M, signMaterial } from '../core/materials';
import {
  alignY,
  barBetween,
  box,
  cyl,
  merge,
  parabolicDish,
  place,
  roundedBox,
  torus,
} from '../core/geometries';
import { getHazardTexture, getLabelTexture } from '../core/textures';
import { Interactive } from '../core/interaction';
import type { InteractCallback } from '../core/types';

export interface RoverEquipmentProps {
  /** Lamps and marker lights on. */
  lightsOn?: boolean;
  /** Raised beacon / active state. */
  active?: boolean;
  onInteract?: InteractCallback;
}

/**
 * Everything bolted onto the rover: instrument mast and camera head, LED lamp
 * pods, antennas, environmental sensors, the sampling corer arm, flank tool
 * and sample storage, the charge port and the painted asset markings.
 */
export function RoverEquipment({ lightsOn = true, active = false, onInteract }: RoverEquipmentProps) {
  const lampMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#20242B',
        emissive: new THREE.Color('#FFF3DE'),
        emissiveIntensity: 3.0,
        metalness: 0.1,
        roughness: 0.3,
      }),
    [],
  );
  const beaconMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3A2A12',
        emissive: new THREE.Color(PALETTE.amber),
        emissiveIntensity: 2.2,
        metalness: 0.1,
        roughness: 0.35,
        transparent: true,
        opacity: 0.92,
      }),
    [],
  );

  const decalMat = useMemo(
    () => signMaterial(getLabelTexture({ title: 'LRV-01', sub: 'SELENE SURVEY ROVER', accent: PALETTE.earthBlue })),
    [],
  );
  const hazardMat = useMemo(() => signMaterial(getHazardTexture(), { emissive: 0 }), []);

  useEffect(() => {
    lampMat.emissiveIntensity = lightsOn ? 3.0 : 0.02;
    beaconMat.emissiveIntensity = active ? 3.4 : lightsOn ? 1.6 : 0.4;
  }, [lightsOn, active, lampMat, beaconMat]);

  useEffect(
    () => () => {
      lampMat.dispose();
      beaconMat.dispose();
      decalMat.dispose();
      hazardMat.dispose();
    },
    [lampMat, beaconMat, decalMat, hazardMat],
  );

  /** Mast, camera head and hood. */
  const mast = useMemo(
    () =>
      merge([
        place(roundedBox(0.20, 0.10, 0.28, 0.03), [0.90, 0.96, 0]),
        place(cyl(0.045, 0.045, 1.22, 12), [0.86, 1.58, 0], alignY(-0.06, 1, 0)),
        place(roundedBox(0.20, 0.16, 0.48, 0.03), [0.82, 2.24, 0]),
        place(box(0.28, 0.02, 0.54), [0.88, 2.34, 0], [0, 0, 0.18]),
        place(cyl(0.028, 0.028, 0.10, 8), [0.94, 2.16, 0]),
      ]),
    [],
  );

  /** Lamp housings and hoods (lenses are separate so they can glow). */
  const lampHousings = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const pod = (x: number, y: number, z: number, r: number, len: number, flip = 1) => {
      parts.push(place(cyl(r, r * 0.92, len, 14), [x, y, z], [0, 0, (Math.PI / 2) * flip]));
      parts.push(place(cyl(r * 1.12, r * 1.12, 0.03, 14), [x - (len * 0.5) * flip, y, z], [0, 0, (Math.PI / 2) * flip]));
      parts.push(place(box(len * 0.9, 0.02, r * 2.4), [x + 0.02 * flip, y + r * 1.15, z]));
      parts.push(place(box(0.04, r * 1.6, 0.04), [x - len * 0.3 * flip, y + r * 1.1, z]));
    };
    // cage bar pods
    pod(1.06, 1.44, -0.44, 0.085, 0.13);
    pod(1.06, 1.44, 0.44, 0.085, 0.13);
    // nose pods
    pod(2.13, 0.60, -0.40, 0.050, 0.09);
    pod(2.13, 0.60, 0.40, 0.050, 0.09);
    // rear work lights
    pod(-1.09, 1.60, -0.40, 0.055, 0.10, -1);
    pod(-1.09, 1.60, 0.40, 0.055, 0.10, -1);
    return merge(parts);
  }, []);

  const lampLenses = useMemo(
    () =>
      merge([
        place(cyl(0.070, 0.070, 0.02, 14), [1.13, 1.44, -0.44], [0, 0, Math.PI / 2]),
        place(cyl(0.070, 0.070, 0.02, 14), [1.13, 1.44, 0.44], [0, 0, Math.PI / 2]),
        place(cyl(0.040, 0.040, 0.02, 12), [2.18, 0.60, -0.40], [0, 0, Math.PI / 2]),
        place(cyl(0.040, 0.040, 0.02, 12), [2.18, 0.60, 0.40], [0, 0, Math.PI / 2]),
        place(cyl(0.045, 0.045, 0.02, 12), [-1.14, 1.60, -0.40], [0, 0, Math.PI / 2]),
        place(cyl(0.045, 0.045, 0.02, 12), [-1.14, 1.60, 0.40], [0, 0, Math.PI / 2]),
      ]),
    [],
  );

  /** Antennas: two whips, a stub and a low-gain dish on the tail deck. */
  const antennas = useMemo(
    () =>
      merge([
        place(cyl(0.009, 0.006, 0.86, 6), [-1.62, 1.25, -0.40], alignY(-0.14, 1, -0.05)),
        place(cyl(0.009, 0.006, 1.04, 6), [-1.64, 1.36, 0.40], alignY(-0.10, 1, 0.04)),
        place(cyl(0.034, 0.034, 0.07, 8), [-1.62, 0.83, -0.40]),
        place(cyl(0.034, 0.034, 0.07, 8), [-1.64, 0.83, 0.40]),
        place(cyl(0.012, 0.012, 0.28, 6), [-1.96, 0.80, 0.30], alignY(-0.6, 1, 0)),
        place(parabolicDish(0.22, 0.065, 0.012, 24), [-1.58, 1.02, 0.08], [0.5, 0, -0.9]),
        place(cyl(0.02, 0.02, 0.16, 8), [-1.52, 1.02, 0.08], alignY(0.5, 1, 0)),
        place(cyl(0.05, 0.05, 0.10, 10), [-1.60, 0.83, 0.08]),
      ]),
    [],
  );

  /** Sensor pods: dust monitor, dosimeter, hull camera. */
  const sensors = useMemo(
    () =>
      merge([
        place(cyl(0.055, 0.055, 0.16, 12), [-1.46, 0.90, -0.26]),
        place(cyl(0.065, 0.065, 0.03, 12), [-1.46, 0.99, -0.26]),
        place(roundedBox(0.16, 0.20, 0.10, 0.02), [0.42, 0.86, 0.70]),
        place(cyl(0.035, 0.035, 0.06, 10), [0.42, 0.86, 0.76], [Math.PI / 2, 0, 0]),
        place(roundedBox(0.12, 0.10, 0.08, 0.02), [-0.98, 0.88, -0.72]),
        place(cyl(0.03, 0.03, 0.05, 8), [-0.98, 0.88, -0.78], [Math.PI / 2, 0, 0]),
      ]),
    [],
  );

  /** Folded sampling corer arm on the nose bumper. */
  const sampler = useMemo(
    () =>
      merge([
        place(cyl(0.07, 0.07, 0.12, 12), [2.08, 0.50, -0.44], [Math.PI / 2, 0, 0]),
        place(box(0.58, 0.07, 0.08), [1.80, 0.54, -0.44]),
        place(box(0.38, 0.06, 0.07), [1.58, 0.46, -0.44]),
        place(cyl(0.035, 0.035, 0.28, 10), [1.40, 0.42, -0.44], [0, 0, Math.PI / 2]),
        place(cyl(0.055, 0.035, 0.14, 10), [1.26, 0.42, -0.44], [0, 0, Math.PI / 2]),
        place(box(0.16, 0.10, 0.12), [1.98, 0.66, -0.44]),
      ]),
    [],
  );

  /** Flank sample drawer rack (left) and tool locker (right). */
  const storage = useMemo(
    () =>
      merge([
        place(box(0.72, 0.44, 0.14), [-0.28, 0.74, -0.78]),
        place(roundedBox(0.72, 0.38, 0.16, 0.02), [-0.28, 0.72, 0.78]),
        place(box(0.06, 0.06, 0.05), [-0.28, 0.80, 0.87]),
        place(box(0.32, 0.05, 0.28), [2.02, 0.50, 0.40]),
        place(cyl(0.028, 0.028, 0.20, 8), [2.02, 0.55, 0.33], [Math.PI / 2, 0, 0]),
        place(cyl(0.028, 0.028, 0.20, 8), [2.02, 0.55, 0.47], [Math.PI / 2, 0, 0]),
      ]),
    [],
  );

  /** Charge port, plug and coiled lead on the tail face. */
  const charge = useMemo(
    () =>
      merge([
        place(roundedBox(0.06, 0.22, 0.24, 0.02), [-2.02, 0.60, -0.40]),
        place(cyl(0.05, 0.05, 0.08, 12), [-2.07, 0.60, -0.40], [0, 0, Math.PI / 2]),
        place(torus(0.13, 0.022, 6, 16), [-2.15, 0.46, -0.40], [0, Math.PI / 2, 0.4]),
        barBetween(new THREE.Vector3(-2.09, 0.54, -0.40), new THREE.Vector3(-2.15, 0.42, -0.40), 0.022),
      ]),
    [],
  );

  const beacon = useMemo(
    () =>
      merge([
        place(cyl(0.045, 0.055, 0.05, 12), [-1.58, 0.85, 0.46]),
        place(cyl(0.052, 0.052, 0.075, 12), [-1.58, 0.91, 0.46]),
        ...[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2;
          return place(box(0.012, 0.08, 0.012), [-1.58 + Math.cos(a) * 0.05, 0.91, 0.46 + Math.sin(a) * 0.05]);
        }),
      ]),
    [],
  );

  return (
    <group>
      <mesh geometry={mast} material={M.hull} castShadow />
      <mesh geometry={lampHousings} material={M.hullDark} castShadow />
      <mesh geometry={lampLenses} material={lampMat} />
      <mesh geometry={antennas} material={M.steel} castShadow />
      <mesh geometry={sensors} material={M.hullDark} castShadow />
      <mesh geometry={sampler} material={M.steel} castShadow />
      <mesh geometry={storage} material={M.hull} castShadow receiveShadow />
      <mesh geometry={charge} material={M.hullDark} castShadow />
      <mesh geometry={beacon} material={beaconMat} />

      {/* painted markings */}
      <mesh
        geometry={useMemo(() => new THREE.PlaneGeometry(0.88, 0.22), [])}
        material={decalMat}
        position={[-0.10, 0.74, -0.80]}
        rotation={[0, Math.PI, 0]}
      />
      <mesh
        geometry={useMemo(() => new THREE.PlaneGeometry(0.88, 0.22), [])}
        material={decalMat}
        position={[-0.10, 0.74, 0.80]}
      />
      <mesh
        geometry={useMemo(() => new THREE.PlaneGeometry(0.98, 0.14), [])}
        material={hazardMat}
        position={[-2.05, 0.40, 0]}
        rotation={[0, -Math.PI / 2, 0]}
      />

      <Interactive
        id="rover.samples"
        label="Sample drawer rack"
        kind="rover"
        onInteract={onInteract}
        data={{ module: 'sample-storage' }}
      >
        <mesh geometry={useMemo(() => box(0.72, 0.44, 0.14), [])} material={M.hull} position={[-0.28, 0.74, -0.78]} castShadow />
        <mesh geometry={useMemo(() => box(0.58, 0.02, 0.02), [])} material={M.steel} position={[-0.28, 0.78, -0.86]} />
        <mesh geometry={useMemo(() => box(0.58, 0.02, 0.02), [])} material={M.steel} position={[-0.28, 0.66, -0.86]} />
      </Interactive>

      <Interactive
        id="rover.tools"
        label="Tool locker"
        kind="rover"
        onInteract={onInteract}
        data={{ module: 'tools' }}
      >
        <mesh geometry={useMemo(() => roundedBox(0.72, 0.38, 0.16, 0.02), [])} material={M.hull} position={[-0.28, 0.72, 0.78]} castShadow />
      </Interactive>

      <Interactive
        id="rover.charge"
        label="Charge port"
        kind="rover"
        onInteract={onInteract}
        data={{ module: 'power' }}
      >
        <mesh geometry={useMemo(() => roundedBox(0.06, 0.22, 0.24, 0.02), [])} material={M.hullDark} position={[-2.02, 0.60, -0.40]} castShadow />
      </Interactive>

      <Interactive
        id="rover.mast"
        label="Instrument mast"
        kind="rover"
        onInteract={onInteract}
        data={{ module: 'cameras' }}
      >
        <mesh geometry={useMemo(() => roundedBox(0.20, 0.16, 0.48, 0.03), [])} material={M.hullDark} position={[0.82, 2.24, 0]} castShadow />
        <mesh geometry={useMemo(() => cyl(0.045, 0.045, 0.06, 12), [])} material={M.glass} position={[0.94, 2.24, -0.13]} rotation={[0, 0, Math.PI / 2]} />
        <mesh geometry={useMemo(() => cyl(0.045, 0.045, 0.06, 12), [])} material={M.glass} position={[0.94, 2.24, 0.13]} rotation={[0, 0, Math.PI / 2]} />
      </Interactive>
    </group>
  );
}
