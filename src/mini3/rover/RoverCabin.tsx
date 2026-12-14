import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { PALETTE } from '../core/palette';
import { M } from '../core/materials';
import { barBetween, box, cyl, merge, place, roundedBox, torus } from '../core/geometries';
import { Interactive } from '../core/interaction';
import type { InteractCallback } from '../core/types';
import { ROVER } from './roverDims';

export interface RoverCabinProps {
  /** Cabin screens and console are lit. */
  lightsOn?: boolean;
  /** Highlight state: brightens the console readout. */
  active?: boolean;
  onInteract?: InteractCallback;
}

interface SeatProps {
  position: [number, number, number];
  /** Seat faces +X by default. */
  facing?: 1 | -1;
}

/**
 * One crew seat: tubular frame, pan and back cushions, head restraint and a
 * four-point harness. Four of these make the rover a four-seat vehicle.
 */
function Seat({ position, facing = 1 }: SeatProps) {
  const frame = useMemo(
    () =>
      merge([
        place(box(0.44, 0.05, 0.46), [0, 0.655, 0]),
        place(box(0.05, 0.50, 0.46), [-0.20, 0.90, 0], [0, 0, 0.15]),
        place(box(0.05, 0.10, 0.24), [-0.255, 1.19, 0], [0, 0, 0.15]),
        place(box(0.05, 0.24, 0.05), [-0.19, 0.53, -0.20]),
        place(box(0.05, 0.24, 0.05), [-0.19, 0.53, 0.20]),
      ]),
    [],
  );
  const cushions = useMemo(
    () =>
      merge([
        place(roundedBox(0.42, 0.10, 0.46, 0.04), [0, 0.715, 0]),
        place(roundedBox(0.11, 0.46, 0.44, 0.04), [-0.175, 0.905, 0], [0, 0, 0.15]),
        place(roundedBox(0.10, 0.13, 0.24, 0.035), [-0.245, 1.20, 0], [0, 0, 0.15]),
      ]),
    [],
  );
  const harness = useMemo(
    () =>
      merge([
        place(box(0.015, 0.44, 0.055), [-0.135, 0.90, -0.11], [0, 0, 0.15]),
        place(box(0.015, 0.44, 0.055), [-0.135, 0.90, 0.11], [0, 0, 0.15]),
        place(box(0.30, 0.012, 0.05), [-0.02, 0.745, -0.12]),
        place(box(0.30, 0.012, 0.05), [-0.02, 0.745, 0.12]),
      ]),
    [],
  );

  return (
    <group position={position} rotation={[0, facing === 1 ? 0 : Math.PI, 0]}>
      <mesh geometry={frame} material={M.steel} castShadow />
      <mesh geometry={cushions} material={M.cushion} castShadow receiveShadow />
      <mesh geometry={harness} material={M.harness} />
    </group>
  );
}

/**
 * Open, armoured cabin over the middle of the vehicle: tubular roll cage,
 * four seats, console, dash screens, a raked amber windscreen, a thermal roof
 * panel and the charging array on the roof.
 */
export function RoverCabin({ lightsOn = true, active = false, onInteract }: RoverCabinProps) {
  const screenMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#0A1018',
        emissive: new THREE.Color(PALETTE.earthBlue),
        emissiveIntensity: 1.5,
        metalness: 0.25,
        roughness: 0.35,
      }),
    [],
  );
  const glassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.amber,
        metalness: 0.1,
        roughness: 0.18,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
      }),
    [],
  );

  useEffect(() => {
    screenMat.emissiveIntensity = lightsOn ? (active ? 2.4 : 1.5) : 0.04;
  }, [lightsOn, active, screenMat]);

  useEffect(
    () => () => {
      screenMat.dispose();
      glassMat.dispose();
    },
    [screenMat, glassMat],
  );

  const cage = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const frontX = 1.02;
    const rearX = -1.05;
    const top = ROVER.cageTopY;
    const halfZ = 0.66;

    for (const z of [-halfZ, halfZ]) {
      parts.push(barBetween(new THREE.Vector3(frontX, top, z), new THREE.Vector3(frontX, 0.92, z), 0.042));
      parts.push(barBetween(new THREE.Vector3(rearX, top, z), new THREE.Vector3(rearX, 0.92, z), 0.042));
      parts.push(barBetween(new THREE.Vector3(frontX, top, z), new THREE.Vector3(rearX, top, z), 0.042));
      parts.push(barBetween(new THREE.Vector3(frontX, top, z), new THREE.Vector3(rearX, 1.44, z), 0.032));
      parts.push(barBetween(new THREE.Vector3(rearX, top, z), new THREE.Vector3(frontX, 1.44, z), 0.032));
      parts.push(barBetween(new THREE.Vector3(frontX, 1.44, z), new THREE.Vector3(rearX, 1.44, z), 0.034));
    }
    parts.push(barBetween(new THREE.Vector3(frontX, top, -halfZ), new THREE.Vector3(frontX, top, halfZ), 0.042));
    parts.push(barBetween(new THREE.Vector3(rearX, top, -halfZ), new THREE.Vector3(rearX, top, halfZ), 0.042));
    parts.push(barBetween(new THREE.Vector3(frontX - 0.05, 1.44, -halfZ), new THREE.Vector3(frontX - 0.05, 1.44, halfZ), 0.036));
    parts.push(barBetween(new THREE.Vector3(rearX, 1.60, -halfZ), new THREE.Vector3(rearX, 1.60, halfZ), 0.034));
    // grab handle inside the cage
    parts.push(barBetween(new THREE.Vector3(0.35, 1.40, -0.60), new THREE.Vector3(0.35, 1.40, 0.60), 0.022));

    return merge(parts);
  }, []);

  const interior = useMemo(
    () =>
      merge([
        place(box(2.12, 0.03, 1.26), [0, ROVER.floorY, 0]),
        place(box(0.46, 0.03, 1.08), [1.02, ROVER.floorY + 0.08, 0]),
        place(roundedBox(0.62, 0.20, 0.26, 0.03), [0.24, 0.60, 0]),
        place(box(0.32, 0.05, 1.24), [0.86, 1.00, 0], [0, 0, 0.42]),
        place(roundedBox(0.34, 0.32, 0.96, 0.04), [-0.90, 0.70, 0]),
        place(box(2.02, 0.05, 0.06), [0, 0.50, -0.63]),
        place(box(2.02, 0.05, 0.06), [0, 0.50, 0.63]),
      ]),
    [],
  );

  const yoke = useMemo(
    () =>
      merge([
        place(torus(0.155, 0.021, 8, 20), [0.58, 1.00, -0.38], [0, Math.PI / 2, 0]),
        place(cyl(0.045, 0.045, 0.06, 10), [0.58, 1.00, -0.38], [Math.PI / 2, 0, 0]),
        place(box(0.03, 0.30, 0.03), [0.58, 1.00, -0.38], [0, 0, 0.35]),
        place(box(0.03, 0.30, 0.03), [0.58, 1.00, -0.38], [0, 0, -0.35]),
        place(cyl(0.028, 0.028, 0.26, 8), [0.69, 0.91, -0.38], [0, 0, 0.95]),
      ]),
    [],
  );

  const roof = useMemo(
    () =>
      merge([
        // thermal roof panel, inset inside a graphite frame
        place(box(0.86, 0.035, 1.06), [-0.44, ROVER.cageTopY + 0.035, 0]),
        place(box(0.94, 0.045, 0.055), [-0.44, ROVER.cageTopY + 0.045, -0.555]),
        place(box(0.94, 0.045, 0.055), [-0.44, ROVER.cageTopY + 0.045, 0.555]),
        place(box(0.055, 0.045, 1.16), [-0.87, ROVER.cageTopY + 0.045, 0]),
        place(box(0.055, 0.045, 1.16), [-0.01, ROVER.cageTopY + 0.045, 0]),
      ]),
    [],
  );

  const screens = useMemo(
    () =>
      merge([
        place(box(0.20, 0.15, 0.02), [0.85, 1.02, -0.38], [0, 0, 0.42]),
        place(box(0.20, 0.15, 0.02), [0.85, 1.02, 0.38], [0, 0, 0.42]),
        place(box(0.19, 0.05, 0.26), [0.24, 0.71, 0]),
      ]),
    [],
  );

  return (
    <group>
      <mesh geometry={cage} material={M.steel} castShadow />
      <mesh geometry={interior} material={M.hullDark} castShadow receiveShadow />
      <mesh geometry={yoke} material={M.hull} castShadow />
      <mesh geometry={roof} material={M.skin} castShadow receiveShadow />

      {/* charging array on the roof */}
      <mesh
        geometry={useMemo(() => box(0.80, 0.028, 1.02), [])}
        material={M.solar}
        position={[0.48, ROVER.cageTopY + 0.055, 0]}
        castShadow
      />
      <mesh
        geometry={useMemo(() => box(0.86, 0.04, 1.08), [])}
        material={M.hullDark}
        position={[0.48, ROVER.cageTopY + 0.03, 0]}
      />

      {/* raked amber windscreen */}
      <mesh
        geometry={useMemo(() => box(0.025, 0.80, 1.14), [])}
        material={glassMat}
        position={[0.99, 1.40, 0]}
        rotation={[0, 0, 0.26]}
      />

      {/* floor grating */}
      <mesh
        geometry={useMemo(() => box(2.08, 0.012, 1.22), [])}
        material={M.grating}
        position={[0, ROVER.floorY + 0.02, 0]}
        receiveShadow
      />

      {/* crew seats - two rows of two */}
      <Seat position={[ROVER.frontSeatX, 0, -ROVER.seatZ]} />
      <Seat position={[ROVER.frontSeatX, 0, ROVER.seatZ]} />
      <Seat position={[ROVER.rearSeatX, 0, -ROVER.seatZ]} facing={-1} />
      <Seat position={[ROVER.rearSeatX, 0, ROVER.seatZ]} facing={-1} />

      <Interactive
        id="rover.console"
        label="Rover console"
        kind="rover"
        onInteract={onInteract}
        data={{ panel: 'drive' }}
      >
        <mesh geometry={screens} material={screenMat} />
      </Interactive>
    </group>
  );
}
