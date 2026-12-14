import { useMemo } from 'react';
import * as THREE from 'three';
import { PALETTE } from '../core/palette';
import { M } from '../core/materials';
import {
  barBetween,
  box,
  cyl,
  latticeMast,
  merge,
  parabolicDish,
  place,
  roundedBox,
  torus,
} from '../core/geometries';
import { getParkingTexture } from '../core/textures';
import { Interactive } from '../core/interaction';
import { Plate, WarningLight } from '../props/props';
import type { InteractCallback, Vec3 } from '../core/types';

/* ------------------------------------------------------------------ *
 *  Solar array field
 * ------------------------------------------------------------------ */

export interface SolarArrayProps {
  position: Vec3;
  /** Rows of arrays along Z. */
  rows?: number;
  /** Panels per row. */
  panels?: number;
  /** Face tilt from vertical, radians. */
  tilt?: number;
  onInteract?: InteractCallback;
}

/**
 * Deployed photovoltaic arrays: rows of panels on lattice masts, tilted
 * toward the sun, with power conduits running back to the bus.
 */
export function SolarArray({
  position,
  rows = 3,
  panels = 3,
  tilt = 0.5,
  onInteract,
}: SolarArrayProps) {
  const geo = useMemo(() => {
    const masts: THREE.BufferGeometry[] = [];
    const frames: THREE.BufferGeometry[] = [];
    const cells: THREE.BufferGeometry[] = [];
    const cables: THREE.BufferGeometry[] = [];

    const rowGap = 7.0;
    const panelW = 1.85;
    const panelH = 1.75;
    const panelTilt = tilt;

    for (let r = 0; r < rows; r++) {
      const rz = (r - (rows - 1) / 2) * rowGap;
      // two lattice masts per row
      for (const s of [-1, 1]) {
        masts.push(place(latticeMast(2.9, 0.42, 6), [0, 0, rz + s * 2.95]));
      }
      // panels
      for (let p = 0; p < panels; p++) {
        const pz = rz + (p - (panels - 1) / 2) * (panelW + 0.08);
        cells.push(place(box(0.05, panelH, panelW), [0.18, 2.05, pz], [0, 0, panelTilt]));
        frames.push(place(box(0.09, panelH + 0.10, 0.09), [0.13, 2.05, pz - panelW / 2], [0, 0, panelTilt]));
        frames.push(place(box(0.09, panelH + 0.10, 0.09), [0.13, 2.05, pz + panelW / 2], [0, 0, panelTilt]));
        frames.push(place(box(0.16, 0.09, panelW + 0.10), [0.13, 2.05, pz], [0, 0, panelTilt]));
      }
      // power conduit running along the row back to the bus
      cables.push(place(cyl(0.045, 0.045, 5.4, 8), [-0.26, 0.22, rz], [Math.PI / 2, 0, 0]));
      cables.push(place(box(0.18, 0.30, 0.18), [-0.26, 0.12, rz]));
    }
    return {
      masts: merge(masts),
      frames: merge(frames),
      cells: merge(cells),
      cables: merge(cables),
    };
  }, [rows, panels, tilt]);

  return (
    <group position={position}>
      <Interactive
        id="outpost.solar"
        label="Solar array field"
        kind="equipment"
        onInteract={onInteract}
        data={{ system: 'photovoltaic' }}
      >
        <mesh geometry={geo.masts} material={M.steel} castShadow receiveShadow />
        <mesh geometry={geo.frames} material={M.hull} castShadow />
        <mesh geometry={geo.cells} material={M.solar} castShadow />
        <mesh geometry={geo.cables} material={M.cable} />
      </Interactive>
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Communications dish
 * ------------------------------------------------------------------ */

export interface CommsDishProps {
  position: Vec3;
  /** Dish diameter in metres. */
  diameter?: number;
  /** Pointing elevation in radians. */
  elevation?: number;
  onInteract?: InteractCallback;
}

/**
 * High-gain communications dish on a braced pedestal, with a feed horn on a
 * tripod, a counterweight and a service ladder.
 */
export function CommsDish({
  position,
  diameter = 2.6,
  elevation = 0.72,
  onInteract,
}: CommsDishProps) {
  const r = diameter / 2;

  const geo = useMemo(() => {
    const structure: THREE.BufferGeometry[] = [];
    const hardware: THREE.BufferGeometry[] = [];

    // pedestal
    structure.push(place(cyl(0.46, 0.60, 1.9, 14), [0, 0.95, 0]));
    structure.push(place(box(1.5, 0.14, 1.5), [0, 0.07, 0]));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      structure.push(
        barBetween(
          new THREE.Vector3(Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62),
          new THREE.Vector3(Math.cos(a) * 0.30, 1.55, Math.sin(a) * 0.30),
          0.05,
        ),
      );
    }
    // yoke
    structure.push(place(box(0.9, 0.14, 0.20), [0, 2.05, 0]));
    structure.push(place(box(0.16, 0.60, 0.16), [-0.42, 2.30, 0]));
    structure.push(place(box(0.16, 0.60, 0.16), [0.42, 2.30, 0]));

    // dish + feed horn, tilted
    const dish = place(parabolicDish(r, r * 0.34, 0.022, 40), [0, 2.62, 0], [elevation, 0, 0]);
    structure.push(dish);
    const horn = place(cyl(0.05, 0.16, 0.34, 12), [r * 0.55, 2.62 + r * 0.30, 0], [0, 0, Math.PI / 2 - elevation]);
    hardware.push(horn);
    hardware.push(place(cyl(0.09, 0.09, 0.14, 10), [r * 0.78, 2.62 + r * 0.42, 0]));
    hardware.push(
      barBetween(
        new THREE.Vector3(-r * 0.7, 2.62 + r * 0.12, 0),
        new THREE.Vector3(r * 0.62, 2.62 + r * 0.34, 0),
        0.02,
      ),
    );
    // counterweight and service ladder
    hardware.push(place(box(0.30, 0.22, 0.30), [-r * 0.78, 2.60, 0]));
    for (let i = 0; i < 7; i++) {
      hardware.push(place(box(0.42, 0.035, 0.035), [0.70, 0.30 + i * 0.26, 0]));
    }
    hardware.push(place(box(0.035, 2.0, 0.035), [0.90, 1.15, 0]));
    hardware.push(place(box(0.035, 2.0, 0.035), [0.50, 1.15, 0]));

    return { structure: merge(structure), hardware: merge(hardware) };
  }, [r, elevation]);

  return (
    <group position={position}>
      <Interactive id="outpost.dish" label="Communications dish" kind="equipment" onInteract={onInteract} data={{ system: 'comms' }}>
        <mesh geometry={geo.structure} material={M.hull} castShadow receiveShadow />
        <mesh geometry={geo.hardware} material={M.steel} castShadow />
        <mesh geometry={useMemo(() => new THREE.SphereGeometry(r * 0.02, 8, 6), [r])} material={M.mli} position={[0, 2.62 + r * 0.34, 0]} />
        <Plate
          position={[0, 1.30, 0.62]}
          size={[0.7, 0.18]}
          title="HGA-1"
          sub="S-BAND"
          accent={PALETTE.earthBlue}
        />
      </Interactive>
      <WarningLight position={[0, 3.55, 0]} color={PALETTE.amber} pulse />
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Environmental monitoring mast
 * ------------------------------------------------------------------ */

export interface EnvMastProps {
  position: Vec3;
  height?: number;
  onInteract?: InteractCallback;
}

/**
 * Environmental monitoring mast: lattice tower carrying an anemometer, a wind
 * vane, a dust sampler, a radiation monitor and a survey camera.
 */
export function EnvMast({ position, height = 6.2, onInteract }: EnvMastProps) {
  const geo = useMemo(() => {
    const structure: THREE.BufferGeometry[] = [];
    const hardware: THREE.BufferGeometry[] = [];

    structure.push(place(latticeMast(height, 0.44, 9), [0, 0, 0]));
    structure.push(place(box(1.0, 0.12, 1.0), [0, 0.06, 0]));

    // sensor head
    hardware.push(place(roundedBox(0.42, 0.34, 0.42, 0.04), [0, height + 0.22, 0]));
    hardware.push(place(box(0.60, 0.05, 0.60), [0, height + 0.42, 0]));
    // anemometer arms + cups
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      hardware.push(
        barBetween(
          new THREE.Vector3(0, height + 0.60, 0),
          new THREE.Vector3(Math.cos(a) * 0.26, height + 0.60, Math.sin(a) * 0.26),
          0.018,
        ),
      );
      hardware.push(place(cyl(0.07, 0.05, 0.07, 10), [Math.cos(a) * 0.30, height + 0.60, Math.sin(a) * 0.30], [0, 0, Math.PI / 2]));
    }
    hardware.push(place(cyl(0.05, 0.05, 0.10, 10), [0, height + 0.56, 0]));
    // wind vane
    hardware.push(place(box(0.05, 0.05, 0.44), [0, height + 0.02, 0.22]));
    hardware.push(place(box(0.04, 0.22, 0.24), [0, height + 0.02, 0.46]));
    // radiation monitor + dust sampler pods
    hardware.push(place(roundedBox(0.26, 0.34, 0.22, 0.03), [0.22, 3.4, 0]));
    hardware.push(place(cyl(0.09, 0.09, 0.30, 10), [-0.22, 2.6, 0]));
    hardware.push(place(cyl(0.11, 0.11, 0.05, 10), [-0.22, 2.78, 0]));
    // camera
    hardware.push(place(cyl(0.09, 0.09, 0.20, 12), [0.30, 4.6, 0], [0, 0, Math.PI / 2]));
    hardware.push(place(roundedBox(0.18, 0.16, 0.18, 0.03), [0.16, 4.6, 0]));

    return { structure: merge(structure), hardware: merge(hardware) };
  }, [height]);

  return (
    <group position={position}>
      <Interactive id="outpost.envmast" label="Environmental monitoring mast" kind="equipment" onInteract={onInteract} data={{ system: 'monitoring' }}>
        <mesh geometry={geo.structure} material={M.steel} castShadow receiveShadow />
        <mesh geometry={geo.hardware} material={M.hull} castShadow />
      </Interactive>
      <WarningLight position={[0, height + 0.72, 0]} color={PALETTE.amber} pulse={false} radius={0.05} />
      <Plate position={[0.26, 1.9, 0]} rotation={[0, Math.PI / 2, 0]} size={[0.6, 0.16]} title="EMM-1" sub="MET TOWER" accent={PALETTE.amber} />
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Power and storage unit
 * ------------------------------------------------------------------ */

export interface PowerUnitProps {
  position: Vec3;
  rotation?: number;
  onInteract?: InteractCallback;
}

/**
 * The power and storage unit: battery stack, power conditioning, thermal
 * radiators and the cable gallery the whole base runs on.
 */
export function PowerUnit({ position, rotation = 0, onInteract }: PowerUnitProps) {
  const geo = useMemo(() => {
    const housing: THREE.BufferGeometry[] = [];
    const hardware: THREE.BufferGeometry[] = [];

    housing.push(place(roundedBox(2.6, 1.5, 1.7, 0.06), [0, 1.05, 0]));
    housing.push(place(box(2.8, 0.22, 1.9), [0, 0.25, 0]));
    for (const s of [-1, 1]) {
      housing.push(place(box(0.22, 0.22, 1.6), [s * 1.0, 0.12, 0]));
    }
    // battery module stack on the near face
    for (let i = 0; i < 4; i++) {
      housing.push(place(roundedBox(0.62, 0.62, 0.62, 0.04), [-0.72 + i * 0.68, 1.05, 1.12]));
    }
    // radiator bank on the far face
    for (let i = 0; i < 7; i++) {
      hardware.push(place(box(2.2, 0.05, 0.10), [0, 0.75 + i * 0.14, -1.02]));
    }
    hardware.push(place(box(2.3, 1.15, 0.07), [0, 1.15, -0.94]));
    // cooling loop
    hardware.push(place(torus(0.24, 0.045, 6, 18), [0.95, 1.55, 0.95], [Math.PI / 2, 0, 0]));
    hardware.push(place(cyl(0.05, 0.05, 0.7, 8), [0.95, 1.15, 0.95]));
    // cable glands + conduits
    for (let i = 0; i < 3; i++) {
      hardware.push(place(cyl(0.09, 0.09, 0.18, 10), [-0.9 + i * 0.9, 0.55, -1.02], [Math.PI / 2, 0, 0]));
    }
    hardware.push(place(box(0.28, 1.3, 0.28), [1.30, 1.05, -0.35]));
    // control head
    hardware.push(place(roundedBox(0.70, 0.52, 0.12, 0.03), [0.35, 1.05, 0.90]));

    return { housing: merge(housing), hardware: merge(hardware) };
  }, []);

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Interactive id="outpost.power" label="Power and storage unit" kind="equipment" onInteract={onInteract} data={{ system: 'power' }}>
        <mesh geometry={geo.housing} material={M.hull} castShadow receiveShadow />
        <mesh geometry={geo.hardware} material={M.steel} castShadow />
        <Plate position={[-0.55, 1.62, 0.0]} rotation={[-Math.PI / 2, 0, 0]} size={[1.0, 0.26]} title="PSU-01" sub="28V BUS / 4x12 MODULES" accent={PALETTE.amber} />
      </Interactive>
      <WarningLight position={[-1.0, 1.9, 0]} color={PALETTE.amber} pulse />
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Sample station
 * ------------------------------------------------------------------ */

export interface SampleStationProps {
  position: Vec3;
  rotation?: number;
  onInteract?: InteractCallback;
}

/**
 * Outdoor sample handling station: a covered bench with a sealed sample
 * cabinet, a rack of core tubes, a balance and the log board the crew signs
 * off on.
 */
export function SampleStation({ position, rotation = 0, onInteract }: SampleStationProps) {
  const geo = useMemo(() => {
    const structure: THREE.BufferGeometry[] = [];
    const hardware: THREE.BufferGeometry[] = [];
    const tubes: THREE.BufferGeometry[] = [];

    // canopy posts + roof
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        structure.push(place(box(0.09, 2.35, 0.09), [sx * 1.45, 1.18, sz * 0.78]));
      }
    }
    structure.push(place(box(3.2, 0.07, 1.9), [0, 2.40, 0]));
    structure.push(place(box(3.0, 0.06, 0.10), [0, 2.33, 0.85]));
    // shade canopy frame
    structure.push(place(box(3.3, 0.10, 0.10), [0, 2.36, -0.95]));
    structure.push(place(box(3.3, 0.10, 0.10), [0, 2.36, 0.95]));

    // bench
    structure.push(place(box(2.7, 0.10, 0.86), [0, 0.92, 0]));
    for (const sx of [-1, 1]) {
      structure.push(place(box(0.09, 0.90, 0.09), [sx * 1.2, 0.45, 0.34]));
      structure.push(place(box(0.09, 0.90, 0.09), [sx * 1.2, 0.45, -0.34]));
    }
    structure.push(place(box(2.4, 0.06, 0.70), [0, 0.30, 0]));

    // sealed sample cabinet with a viewport
    hardware.push(place(roundedBox(0.92, 0.72, 0.62, 0.04), [-0.72, 1.33, 0]));
    hardware.push(place(cyl(0.20, 0.20, 0.06, 16), [-0.72, 1.40, 0.32], [Math.PI / 2, 0, 0]));

    // core tube rack
    hardware.push(place(box(0.70, 0.06, 0.34), [0.42, 0.99, 0.08]));
    hardware.push(place(box(0.70, 0.22, 0.04), [0.42, 1.08, 0.24]));
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 2; j++) {
        tubes.push(place(cyl(0.035, 0.035, 0.30, 8), [0.16 + i * 0.075, 1.14, -0.02 + j * 0.16]));
      }
    }

    // balance + log board
    hardware.push(place(roundedBox(0.30, 0.16, 0.26, 0.02), [0.95, 1.05, -0.26]));
    hardware.push(place(cyl(0.13, 0.13, 0.02, 14), [0.95, 1.14, -0.26]));
    hardware.push(place(box(0.50, 0.40, 0.04), [1.24, 1.72, -0.40], [0, 0.35, 0]));

    return { structure: merge(structure), hardware: merge(hardware), tubes: merge(tubes) };
  }, []);

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Interactive id="outpost.samples" label="Sample handling station" kind="equipment" onInteract={onInteract} data={{ system: 'sample-processing' }}>
        <mesh geometry={geo.structure} material={M.steel} castShadow receiveShadow />
        <mesh
          geometry={useMemo(() => box(1.5, 0.035, 0.9), [])}
          material={M.solar}
          position={[0.55, 2.47, -0.1]}
          rotation={[0, 0, 0]}
          castShadow
        />
        <mesh geometry={geo.hardware} material={M.hull} castShadow />
        <mesh geometry={geo.tubes} material={M.mli} castShadow />
        <Plate position={[0, 2.30, 0.96]} size={[1.3, 0.28]} title="SS-01" sub="SAMPLE HANDLING" accent={PALETTE.earthBlue} />
      </Interactive>
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Work pad and vehicle bay
 * ------------------------------------------------------------------ */

export interface WorkPadProps {
  position: Vec3;
  size?: [number, number];
  /** Deck height above the regolith. */
  height?: number;
  rotation?: number;
  onInteract?: InteractCallback;
}

/**
 * Raised external work deck. Grated floor, kick rails, a tool board and a
 * stair down to the regolith - the place where messy work happens without
 * dirtying the habitat.
 */
export function WorkPad({ position, size = [7.0, 4.6], height = 0.45, rotation = 0, onInteract }: WorkPadProps) {
  const geo = useMemo(() => {
    const deck: THREE.BufferGeometry[] = [];
    const frame: THREE.BufferGeometry[] = [];
    const [w, d] = size;

    deck.push(place(box(w, 0.07, d), [0, height, 0]));

    // legs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 0, 1]) {
        frame.push(place(box(0.14, height, 0.14), [sx * (w / 2 - 0.35), height / 2, sz * (d / 2 - 0.45)]));
        frame.push(place(box(0.30, 0.06, 0.30), [sx * (w / 2 - 0.35), 0.03, sz * (d / 2 - 0.45)]));
      }
    }
    // edge rails
    for (const sz of [-1, 1]) {
      frame.push(place(box(w, 0.10, 0.08), [0, height + 0.03, sz * (d / 2 - 0.04)]));
    }
    frame.push(place(box(0.08, 0.10, d), [-(w / 2 - 0.04), height + 0.03, 0]));
    // stair down to the regolith
    for (let i = 0; i < 3; i++) {
      frame.push(place(box(1.3, 0.06, 0.30), [w / 2 + 0.35, height - 0.16 * i - 0.06, d / 2 - 0.5 - i * 0.30]));
    }
    frame.push(place(box(0.06, 1.05, 0.06), [w / 2 + 0.95, height / 2 + 0.5, d / 2 - 0.35]));
    frame.push(place(box(0.06, 1.05, 0.06), [w / 2 + 0.95, height / 2 + 0.5, d / 2 - 1.2]));

    return { deck: merge(deck), frame: merge(frame) };
  }, [size, height]);

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Interactive id="outpost.workpad" label="External work pad" kind="equipment" onInteract={onInteract}>
        <mesh geometry={geo.deck} material={M.grating} castShadow receiveShadow />
        <mesh geometry={geo.frame} material={M.steel} castShadow />
      </Interactive>
    </group>
  );
}

export interface ParkingPadProps {
  position: Vec3;
  size?: [number, number];
  /** Stencilled bay label. */
  label?: string;
  rotation?: number;
  onInteract?: InteractCallback;
}

/**
 * The vehicle bay: a marked parking box with bollard lights, wheel chocks and
 * a charge post, so the rover has somewhere predictable to live.
 */
export function ParkingPad({
  position,
  size = [6.4, 3.6],
  label = 'PARK 01',
  rotation = 0,
  onInteract,
}: ParkingPadProps) {
  const map = useMemo(() => getParkingTexture(label), [label]);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map,
        transparent: true,
        depthWrite: false,
        roughness: 0.95,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    [map],
  );
  const geo = useMemo(() => {
    const [w, d] = size;
    const parts: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.push(place(cyl(0.09, 0.11, 0.62, 10), [sx * (w / 2 - 0.2), 0.31, sz * (d / 2 - 0.2)]));
        parts.push(place(cyl(0.12, 0.12, 0.06, 10), [sx * (w / 2 - 0.2), 0.64, sz * (d / 2 - 0.2)]));
      }
    }
    // wheel chocks
    for (const sx of [-1, 1]) {
      parts.push(place(box(0.26, 0.14, 0.22), [sx * 0.7, 0.07, size[1] / 2 - 0.35], [0, 0, 0.2]));
    }
    // charge post
    parts.push(place(cyl(0.13, 0.15, 1.35, 12), [-(size[0] / 2) - 0.7, 0.68, 0]));
    parts.push(place(roundedBox(0.44, 0.52, 0.30, 0.04), [-(size[0] / 2) - 0.7, 1.45, 0]));
    parts.push(place(box(0.30, 0.06, 0.06), [-(size[0] / 2) - 0.7, 1.05, 0.18]));
    return merge(parts);
  }, [size]);

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Interactive id="outpost.parking" label="Vehicle bay" kind="equipment" onInteract={onInteract}>
        <mesh
          geometry={useMemo(() => new THREE.PlaneGeometry(size[0], size[1]), [size])}
          material={mat}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.015, 0]}
          renderOrder={1}
        />
        <mesh geometry={geo} material={M.hull} castShadow receiveShadow />
        <Plate position={[0, 0.02, size[1] / 2 + 0.45]} rotation={[-Math.PI / 2, 0, 0]} size={[1.1, 0.28]} title={label} sub="VEHICLE BAY" accent={PALETTE.amber} />
      </Interactive>
      <WarningLight position={[size[0] / 2 - 0.2, 0.66, size[1] / 2 - 0.2]} color={PALETTE.amber} radius={0.05} pulse={false} />
      <WarningLight position={[-(size[0] / 2) - 0.7, 1.75, 0]} color={PALETTE.earthBlue} radius={0.05} pulse={false} />
    </group>
  );
}
