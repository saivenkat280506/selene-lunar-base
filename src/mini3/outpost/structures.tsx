import { useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
import { PALETTE } from '../core/palette';
import { M } from '../core/materials';
import { box, cyl, merge, place, torus } from '../core/geometries';
import { Plate } from '../props/props';
import { Interactive } from '../core/interaction';
import type { InteractCallback } from '../core/types';

/** A cylinder whose axis is X, ready to be merged into module geometry. */
function cylX(r: number, len: number, seg = 36, open = true): THREE.CylinderGeometry {
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, open);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** A torus whose ring lies in the YZ plane (frame around an X-axis module). */
function ringX(r: number, tube: number): THREE.TorusGeometry {
  const g = new THREE.TorusGeometry(r, tube, 8, 32);
  g.rotateY(Math.PI / 2);
  return g;
}

/** A dome cap for the end of a module, bulging along +X. */
function capX(r: number, bulge: number, seg = 28): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, seg, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, bulge / r, 1);
  g.rotateZ(-Math.PI / 2);
  return g;
}

export interface ModuleShellProps {
  /** Module radius in metres. */
  radius: number;
  /** Module length in metres along its axis. */
  length: number;
  /** Number of structural ring frames. */
  rings?: number;
  /** Height of the cradle supports below the module. */
  clearance?: number;
  children?: ReactNode;
}

/**
 * Shared shell for every pressurised module: cylindrical skin with domed
 * ends, structural ring frames, a top service raceway, cradle saddles that
 * hold the module clear of the regolith, and a settled dust line along the
 * bottom edge.
 *
 * Everything is built in a local frame whose axis is X; components that run
 * along Z simply rotate the group.
 */
export function ModuleShell({
  radius,
  length,
  rings = 3,
  clearance = 0.28,
  children,
}: ModuleShellProps) {
  const geo = useMemo(() => {
    const skin: THREE.BufferGeometry[] = [];
    const caps: THREE.BufferGeometry[] = [];
    const frames: THREE.BufferGeometry[] = [];
    const structure: THREE.BufferGeometry[] = [];
    const dust: THREE.BufferGeometry[] = [];

    skin.push(cylX(radius, length));
    caps.push(place(capX(radius, radius * 0.24), [length / 2, 0, 0]));
    caps.push(place(capX(radius, radius * 0.24), [-length / 2, 0, 0], [0, Math.PI, 0]));
    // hub bosses at the poles
    frames.push(place(cyl(0.30, 0.34, 0.16, 14), [length / 2 + radius * 0.2, 0, 0], [0, 0, Math.PI / 2]));
    frames.push(place(cyl(0.30, 0.34, 0.16, 14), [-length / 2 - radius * 0.2, 0, 0], [0, 0, Math.PI / 2]));

    // ring frames where the domes meet the barrel
    frames.push(place(ringX(radius + 0.03, 0.05), [length / 2 - 0.04, 0, 0]));
    frames.push(place(ringX(radius + 0.03, 0.05), [-length / 2 + 0.04, 0, 0]));

    for (let i = 0; i < rings; i++) {
      const t = rings === 1 ? 0 : i / (rings - 1);
      const x = (t - 0.5) * (length - 0.9);
      frames.push(place(ringX(radius + 0.035, 0.055), [x, 0, 0]));
    }

    // top service raceway
    structure.push(place(box(length * 0.88, 0.24, 0.32), [0, radius + 0.10, 0]));
    structure.push(place(box(length * 0.88, 0.06, 0.40), [0, radius + 0.22, 0]));

    // cradle saddles
    const saddles = Math.max(2, Math.round(length / 2.4));
    for (let i = 0; i < saddles; i++) {
      const t = saddles === 1 ? 0.5 : i / (saddles - 1);
      const x = (t - 0.5) * (length - 1.1);
      structure.push(place(box(0.44, clearance, radius * 1.85), [x, clearance / 2, 0]));
      structure.push(place(box(0.20, 0.24, radius * 0.55), [x, clearance + 0.06, radius * 0.62], [0.5, 0, 0]));
      structure.push(place(box(0.20, 0.24, radius * 0.55), [x, clearance + 0.06, -radius * 0.62], [-0.5, 0, 0]));
    }

    // settled dust along the bottom edge
    dust.push(place(cylX(radius + 0.022, 0.30, 36), [0, -radius + 0.15, 0]));

    return {
      skin: merge(skin),
      caps: merge(caps),
      frames: merge(frames),
      structure: merge(structure),
      dust: merge(dust),
    };
  }, [radius, length, rings, clearance]);

  return (
    <group>
      <mesh geometry={geo.skin} material={M.skin} castShadow receiveShadow />
      <mesh geometry={geo.caps} material={M.cap} castShadow receiveShadow />
      <mesh geometry={geo.frames} material={M.hull} castShadow />
      <mesh geometry={geo.structure} material={M.hull} castShadow receiveShadow />
      <mesh geometry={geo.dust} material={M.dust} />
      {children}
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Habitat / common module
 * ------------------------------------------------------------------ */

export interface HabitatProps {
  /** Centre of the module in its parent space. */
  position?: [number, number, number];
  radius?: number;
  length?: number;
  /** Name painted on the module. */
  name?: string;
  onInteract?: InteractCallback;
}

/**
 * COMMON-01, the shared habitat and common area: the largest pressurised
 * volume on the base and the hub every other module connects to.
 */
export function Habitat({
  position = [0, 0, 0],
  radius = 2.2,
  length = 6.4,
  name = 'COMMON-01',
  onInteract,
}: HabitatProps) {
  const axisY = radius + 0.28;

  const windows = useMemo(
    () =>
      merge([
        place(cyl(0.30, 0.30, 0.10, 20), [1.25, 0.55, radius + 0.02], [Math.PI / 2, 0, 0]),
        place(cyl(0.30, 0.30, 0.10, 20), [-2.45, 0.55, radius + 0.02], [Math.PI / 2, 0, 0]),
      ]),
    [radius],
  );
  const windowFrames = useMemo(
    () =>
      merge([
        place(torus(0.34, 0.05, 8, 20), [1.25, 0.55, radius + 0.05]),
        place(torus(0.34, 0.05, 8, 20), [-2.45, 0.55, radius + 0.05]),
      ]),
    [radius],
  );

  const hardware = useMemo(
    () =>
      merge([
        // grab rail along the sun side
        place(box(length * 0.8, 0.05, 0.05), [0, 0.9, radius + 0.12]),
        place(box(0.05, 0.30, 0.05), [length * 0.4, 0.78, radius + 0.12]),
        place(box(0.05, 0.30, 0.05), [-length * 0.4, 0.78, radius + 0.12]),
        // roof antenna mast + omni
        place(cyl(0.035, 0.035, 1.30, 8), [length * 0.34, radius + 0.75, 0]),
        place(cyl(0.05, 0.05, 0.10, 8), [length * 0.34, radius + 1.40, 0]),
        place(cyl(0.012, 0.008, 0.55, 6), [length * 0.34, radius + 1.72, 0]),
        // conduit dropping down the flank
        place(box(0.12, radius * 1.3, 0.12), [-length * 0.36, radius * 0.55, radius + 0.06]),
      ]),
    [radius, length],
  );

  return (
    <group position={[position[0], position[1] + axisY, position[2]]}>
      <Interactive id="outpost.habitat" label="Habitat / common area" kind="structure" onInteract={onInteract} data={{ module: name }}>
        <ModuleShell radius={radius} length={length} rings={4} clearance={0.28}>
          <mesh geometry={windows} material={M.viewport} />
          <mesh geometry={windowFrames} material={M.hull} castShadow />
          <mesh geometry={hardware} material={M.steel} castShadow />
          <Plate
            position={[0.2, -0.35, radius + 0.09]}
            rotation={[0, 0, 0]}
            size={[1.5, 0.38]}
            title={name}
            sub="PRESSURISED COMMON AREA"
            accent={PALETTE.earthBlue}
          />
        </ModuleShell>
      </Interactive>
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Laboratory module
 * ------------------------------------------------------------------ */

export interface LaboratoryProps {
  position?: [number, number, number];
  radius?: number;
  length?: number;
  /** Runs the module along Z instead of X. */
  axis?: 'x' | 'z';
  name?: string;
  /** Domain shown on the name plate. */
  domain?: string;
  onInteract?: InteractCallback;
}

/**
 * An attached science laboratory. Each lab carries its own radiator panel,
 * viewport and domain plate so the crew can tell them apart at a glance.
 */
export function Laboratory({
  position = [0, 0, 0],
  radius = 1.65,
  length = 4.0,
  axis = 'x',
  name = 'GEO-01',
  domain = 'GEOLOGY LAB',
  onInteract,
}: LaboratoryProps) {
  const axisY = radius + 0.24;

  const radiator = useMemo(
    () =>
      merge([
        place(box(length * 0.62, 0.05, radius * 1.05), [0, radius + 0.62, -0.18], [0.55, 0, 0]),
        place(box(0.10, 0.44, 0.10), [-length * 0.24, radius + 0.42, -0.18]),
        place(box(0.10, 0.44, 0.10), [length * 0.24, radius + 0.42, -0.18]),
        place(box(length * 0.6, 0.04, 0.04), [0, radius + 0.86, -0.50], [0.55, 0, 0]),
      ]),
    [radius, length],
  );

  const fittings = useMemo(
    () =>
      merge([
        place(cyl(0.26, 0.26, 0.09, 18), [length * 0.24, 0.35, radius + 0.02], [Math.PI / 2, 0, 0]),
        place(torus(0.30, 0.045, 8, 18), [length * 0.24, 0.35, radius + 0.05]),
        place(cyl(0.04, 0.04, 0.9, 8), [-length * 0.3, radius + 0.55, 0.18]),
        place(cyl(0.07, 0.05, 0.09, 8), [-length * 0.3, radius + 1.02, 0.18]),
      ]),
    [radius, length],
  );

  return (
    <group
      position={[position[0], position[1] + axisY, position[2]]}
      rotation={[0, axis === 'z' ? -Math.PI / 2 : 0, 0]}
    >
      <Interactive id={`outpost.${name.toLowerCase()}`} label={domain} kind="structure" onInteract={onInteract} data={{ module: name }}>
        <ModuleShell radius={radius} length={length} rings={3} clearance={0.24}>
          <mesh geometry={radiator} material={M.hullDark} castShadow />
          <mesh geometry={fittings} material={M.steel} castShadow />
          <Plate
            position={[-length * 0.12, -0.30, radius + 0.08]}
            size={[1.2, 0.3]}
            title={name}
            sub={domain}
            accent={PALETTE.amber}
          />
        </ModuleShell>
      </Interactive>
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Airlock
 * ------------------------------------------------------------------ */

export interface AirlockProps {
  position?: [number, number, number];
  radius?: number;
  length?: number;
  name?: string;
  onInteract?: InteractCallback;
}

/**
 * A vestibule airlock with a sealed hatch, a hazard band, an amber beacon
 * and the platform crew stand on to cycle through.
 */
export function Airlock({
  position = [0, 0, 0],
  radius = 1.15,
  length = 2.2,
  name = 'AL-01',
  onInteract,
}: AirlockProps) {
  const axisY = radius + 0.22;

  const hatch = useMemo(
    () =>
      merge([
        place(cyl(0.82, 0.82, 0.12, 24), [0, 0, length / 2 + 0.02], [Math.PI / 2, 0, 0]),
        place(torus(0.86, 0.07, 8, 24), [0, 0, length / 2 + 0.06]),
        place(torus(0.30, 0.045, 6, 18), [0, 0, length / 2 + 0.10], [0, 0, 0]),
        place(box(0.62, 0.07, 0.07), [0, 0, length / 2 + 0.10]),
        place(box(0.07, 0.62, 0.07), [0, 0, length / 2 + 0.10]),
      ]),
    [length],
  );

  const platform = useMemo(
    () =>
      merge([
        place(box(2.5, 0.10, 1.5), [0, 0.20, length / 2 + 0.75]),
        place(box(0.12, 0.40, 0.12), [-1.05, 0.0, length / 2 + 0.2]),
        place(box(0.12, 0.40, 0.12), [1.05, 0.0, length / 2 + 0.2]),
        place(box(0.12, 0.40, 0.12), [-1.05, 0.0, length / 2 + 1.3]),
        place(box(0.12, 0.40, 0.12), [1.05, 0.0, length / 2 + 1.3]),
        // step
        place(box(1.3, 0.08, 0.34), [0, 0.10, length / 2 + 1.6]),
        place(box(1.3, 0.08, 0.34), [0, 0.22, length / 2 + 1.32]),
      ]),
    [length],
  );

  const handrail = useMemo(
    () =>
      merge([
        place(box(0.05, 0.95, 0.05), [-1.18, 0.68, length / 2 + 1.4]),
        place(box(0.05, 0.95, 0.05), [1.18, 0.68, length / 2 + 1.4]),
        place(box(2.4, 0.05, 0.05), [0, 1.14, length / 2 + 1.4]),
        place(box(0.05, 0.05, 1.5), [-1.18, 1.14, length / 2 + 0.75]),
        place(box(0.05, 0.05, 1.5), [1.18, 1.14, length / 2 + 0.75]),
      ]),
    [length],
  );

  return (
    <group position={[position[0], position[1] + axisY, position[2]]}>
      <Interactive id="outpost.airlock" label="Airlock" kind="structure" onInteract={onInteract} data={{ module: name }}>
        <ModuleShell radius={radius} length={length} rings={2} clearance={0.22}>
          <mesh geometry={hatch} material={M.hull} castShadow />
          <mesh geometry={platform} material={M.grating} castShadow receiveShadow />
          <mesh geometry={handrail} material={M.steel} castShadow />
          <Plate
            position={[0, 0.62, radius + 0.03]}
            size={[0.8, 0.2]}
            title={name}
            sub="AIRLOCK"
            accent={PALETTE.amber}
          />
        </ModuleShell>
      </Interactive>
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Connecting corridor
 * ------------------------------------------------------------------ */

export interface CorridorProps {
  position?: [number, number, number];
  radius?: number;
  length?: number;
  axis?: 'x' | 'z';
  onInteract?: InteractCallback;
}

/**
 * A pressurised connecting corridor, raised on short legs with ring frames
 * and a cable tray along the top.
 */
export function Corridor({
  position = [0, 0, 0],
  radius = 0.95,
  length = 1.8,
  axis = 'x',
  onInteract,
}: CorridorProps) {
  const axisY = radius + 0.55;

  const geo = useMemo(() => {
    const skin: THREE.BufferGeometry[] = [cylX(radius, length, 30)];
    const frames: THREE.BufferGeometry[] = [];
    const structure: THREE.BufferGeometry[] = [];

    const ringCount = Math.max(2, Math.round(length / 0.9));
    for (let i = 0; i < ringCount; i++) {
      const t = ringCount === 1 ? 0.5 : i / (ringCount - 1);
      frames.push(place(ringX(radius + 0.03, 0.045), [(t - 0.5) * (length - 0.35), 0, 0]));
    }

    structure.push(place(box(length * 0.9, 0.14, 0.20), [0, radius + 0.12, 0]));
    // support legs
    for (const s of [-1, 1]) {
      structure.push(place(box(0.16, axisY - radius + 0.02, 0.16), [s * (length / 2 - 0.25), -(radius - (axisY - radius)) / 2 - 0.01, 0]));
      structure.push(place(box(0.42, 0.08, 0.42), [s * (length / 2 - 0.25), -(axisY - radius) + 0.04, 0]));
    }
    // dust line
    const dust = place(cylX(radius + 0.02, 0.26, 30), [0, -radius + 0.13, 0]);

    return {
      skin: merge(skin),
      frames: merge(frames),
      structure: merge(structure),
      dust: merge([dust]),
    };
  }, [radius, length, axisY]);

  return (
    <group
      position={[position[0], position[1] + axisY, position[2]]}
      rotation={[0, axis === 'z' ? -Math.PI / 2 : 0, 0]}
    >
      <Interactive id="outpost.corridor" label="Connecting corridor" kind="structure" onInteract={onInteract}>
        <mesh geometry={geo.skin} material={M.skin} castShadow receiveShadow />
        <mesh geometry={geo.frames} material={M.hull} castShadow />
        <mesh geometry={geo.structure} material={M.hull} castShadow receiveShadow />
        <mesh geometry={geo.dust} material={M.dust} />
      </Interactive>
    </group>
  );
}
