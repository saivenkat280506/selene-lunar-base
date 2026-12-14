import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../core/palette';
import { M, signMaterial } from '../core/materials';
import { box, cyl, merge, place, roundedBox, torus } from '../core/geometries';
import { getBootPrintTexture, getCrateNumberTexture, getLabelTexture, getMarkerTexture } from '../core/textures';
import { Interactive } from '../core/interaction';
import type { InteractCallback, Vec3 } from '../core/types';

/* ------------------------------------------------------------------ *
 *  Crates
 * ------------------------------------------------------------------ */

export type CrateVariant = 'cargo' | 'case' | 'canister';

export interface CrateProps {
  position: Vec3;
  /** Y rotation in radians. */
  rotation?: number;
  /** Variant of container. */
  variant?: CrateVariant;
  /** Asset number painted on the front, e.g. "C-14". */
  tag?: string;
  /** Caption under the number. */
  caption?: string;
  /** Scale multiplier. */
  scale?: number;
  onInteract?: InteractCallback;
}

/**
 * A cargo container. Crates are how the base stores everything that does not
 * earn its own structure, so they carry a real asset number and a coloured
 * band that tells you what is inside.
 */
export function Crate({
  position,
  rotation = 0,
  variant = 'cargo',
  tag = 'C-01',
  caption = 'SUPPLIES',
  scale = 1,
  onInteract,
}: CrateProps) {
  const geo = useMemo(() => {
    if (variant === 'canister') {
      const body = cyl(0.26, 0.26, 0.86, 16);
      const parts = [
        place(body, [0, 0.43, 0]),
        place(cyl(0.28, 0.24, 0.08, 16), [0, 0.04, 0]),
        place(cyl(0.10, 0.10, 0.10, 10), [0, 0.90, 0]),
        place(torus(0.06, 0.014, 6, 12), [0, 0.97, 0], [Math.PI / 2, 0, 0]),
      ];
      return merge(parts);
    }
    const w = variant === 'cargo' ? 1.16 : 0.74;
    const h = variant === 'cargo' ? 0.76 : 0.52;
    const d = variant === 'cargo' ? 0.78 : 0.54;
    const parts = [
      place(roundedBox(w, h, d, 0.035), [0, h / 2, 0]),
      // corner rails
      place(box(w * 1.01, 0.06, 0.06), [0, 0.05, d / 2 - 0.03]),
      place(box(w * 1.01, 0.06, 0.06), [0, 0.05, -d / 2 + 0.03]),
      place(box(w * 1.01, 0.06, 0.06), [0, h - 0.05, d / 2 - 0.03]),
      place(box(w * 1.01, 0.06, 0.06), [0, h - 0.05, -d / 2 + 0.03]),
      // latches
      place(box(0.09, 0.12, 0.04), [-w * 0.26, h * 0.62, d / 2 + 0.01]),
      place(box(0.09, 0.12, 0.04), [w * 0.26, h * 0.62, d / 2 + 0.01]),
      // handle
      place(box(0.22, 0.035, 0.035), [0, h * 0.62, d / 2 + 0.03]),
    ];
    return merge(parts);
  }, [variant]);

  const labelMat = useMemo(
    () => signMaterial(getCrateNumberTexture(tag, caption)),
    [tag, caption],
  );

  useEffect(() => () => labelMat.dispose(), [labelMat]);

  const labelSize = variant === 'cargo' ? 0.44 : 0.32;
  const labelY = variant === 'cargo' ? 0.44 : 0.30;

  return (
    <Interactive
      id={`crate.${tag}`}
      label={`Crate ${tag}`}
      kind="prop"
      onInteract={onInteract}
      data={{ tag, caption, variant }}
    >
      <group position={position} rotation={[0, rotation, 0]} scale={scale}>
        <mesh geometry={geo} material={M.hull} castShadow receiveShadow />
        <mesh
          geometry={useMemo(() => new THREE.PlaneGeometry(labelSize, labelSize * 0.5), [labelSize])}
          material={labelMat}
          position={[0, labelY, (variant === 'canister' ? 0.26 : variant === 'cargo' ? 0.39 : 0.27) + 0.012]}
        />
      </group>
    </Interactive>
  );
}

/* ------------------------------------------------------------------ *
 *  Cable runs
 * ------------------------------------------------------------------ */

export interface CableRunProps {
  /** Waypoints of the run. */
  points: Vec3[];
  /** Cable radius in metres. */
  radius?: number;
  /** Colour of the jacket. */
  color?: string;
  /** Sagging amount, 0 = taut. */
  sag?: number;
  /** Draw a short protective sleeve near the middle. */
  sleeve?: boolean;
}

/**
 * A cable run. Real cable runs sag, sag visibly, and are clipped to the
 * structure they serve - that is what makes a base look maintained.
 */
export function CableRun({ points, radius = 0.035, color = '#22262E', sag = 0.1, sleeve = true }: CableRunProps) {
  const geo = useMemo(() => {
    if (points.length < 2) return null;
    // interior control points droop in proportion to the span they carry
    const pts = points.map((p, i) => {
      const v = new THREE.Vector3(p[0], p[1], p[2]);
      if (i > 0 && i < points.length - 1 && sag > 0) {
        const prev = new THREE.Vector3(...points[i - 1]);
        const next = new THREE.Vector3(...points[i + 1]);
        v.y -= sag * Math.min(1, prev.distanceTo(next) / 4);
      }
      return v;
    });
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.4);
    const tubular = Math.max(12, points.length * 8);
    const tube = new THREE.TubeGeometry(curve, tubular, radius, 7, false);
    const parts: THREE.BufferGeometry[] = [tube];
    if (sleeve) {
      const mid = curve.getPointAt(0.5);
      const tan = curve.getTangentAt(0.5);
      const sleeveGeo = cyl(radius * 2.1, radius * 2.1, 0.22, 10);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
      sleeveGeo.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
      parts.push(sleeveGeo);
    }
    return merge(parts);
  }, [points, radius, sag, sleeve]);

  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color, metalness: 0.12, roughness: 0.82 }),
    [color],
  );
  useEffect(() => () => mat.dispose(), [mat]);

  if (!geo) return null;
  return <mesh geometry={geo} material={mat} castShadow />;
}

/* ------------------------------------------------------------------ *
 *  Warning lights
 * ------------------------------------------------------------------ */

export interface WarningLightProps {
  position: Vec3;
  /** Beacon colour. Amber is the base caution colour of the module. */
  color?: string;
  /** Whether the beacon is lit. */
  on?: boolean;
  /** Pulse the beacon. */
  pulse?: boolean;
  /** Base radius of the lens. */
  radius?: number;
  /** Mount on a short post. */
  post?: boolean;
  onInteract?: InteractCallback;
  id?: string;
}

/**
 * A caution beacon: amber lens on a graphite base with a wire cage.
 * Pulses so a crew can spot it across the pad at a glance.
 */
export function WarningLight({
  position,
  color = PALETTE.amber,
  on = true,
  pulse = true,
  radius = 0.07,
  post = false,
  onInteract,
  id = 'beacon',
}: WarningLightProps) {
  const lensMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(color).multiplyScalar(0.3),
        emissive: new THREE.Color(color),
        emissiveIntensity: 1.8,
        metalness: 0.05,
        roughness: 0.35,
        transparent: true,
        opacity: 0.9,
      }),
    [color],
  );
  useEffect(() => () => lensMat.dispose(), [lensMat]);

  const geo = useMemo(
    () =>
      merge([
        place(cyl(radius * 1.5, radius * 1.6, 0.06, 12), [0, 0.03, 0]),
        ...(post ? [place(cyl(0.028, 0.028, 0.34, 8), [0, 0.2, 0])] : []),
      ]),
    [radius, post],
  );

  const lensGeo = useMemo(() => cyl(radius, radius * 0.92, radius * 1.7, 12), [radius]);

  const phase = useRef(Math.random() * 6.28);
  useFrame((_, delta) => {
    if (!pulse) {
      lensMat.emissiveIntensity = on ? 1.8 : 0.05;
      return;
    }
    phase.current += delta * 2.4;
    const base = on ? 1.1 : 0.05;
    lensMat.emissiveIntensity = base + (on ? Math.max(0, Math.sin(phase.current)) * 1.9 : 0);
  });

  return (
    <Interactive id={id} label="Warning beacon" kind="prop" onInteract={onInteract}>
      <group position={position}>
        <mesh geometry={geo} material={M.hullDark} castShadow />
        <mesh geometry={lensGeo} material={lensMat} position={[0, radius * 1.9 + (post ? 0.34 : 0), 0]} />
      </group>
    </Interactive>
  );
}

/* ------------------------------------------------------------------ *
 *  Survey markers
 * ------------------------------------------------------------------ */

export interface SampleMarkerProps {
  position: Vec3;
  /** Marker id, e.g. "S-07". */
  id: string;
  /** Caption printed under the id. */
  caption?: string;
  rotation?: number;
}

/**
 * A numbered survey stake with a reflective plate, marking a sampled location
 * on the regolith.
 */
export function SampleMarker({ position, id, caption = 'SAMPLE', rotation = 0 }: SampleMarkerProps) {
  const mat = useMemo(() => signMaterial(getMarkerTexture(id, caption)), [id, caption]);
  useEffect(() => () => mat.dispose(), [mat]);

  const stake = useMemo(
    () =>
      merge([
        place(cyl(0.022, 0.022, 0.62, 8), [0, 0.31, 0]),
        place(cyl(0.09, 0.09, 0.03, 10), [0, 0.015, 0]),
      ]),
    [],
  );

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh geometry={stake} material={M.steel} castShadow />
      <mesh
        geometry={useMemo(() => new THREE.PlaneGeometry(0.34, 0.17), [])}
        material={mat}
        position={[0, 0.52, 0.022]}
      />
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Ground marks
 * ------------------------------------------------------------------ */

export interface FootprintFieldProps {
  /** Positions of individual prints, in world space. */
  prints: Vec3[];
  /** Rotation of each print, radians. */
  rotations?: number[];
  /** Print size in metres. */
  size?: number;
  opacity?: number;
}

/**
 * Boot impressions. Cheap, but it is the difference between a surface that
 * looks untouched and one that looks used.
 */
export function FootprintField({ prints, rotations = [], size = 0.34, opacity = 0.55 }: FootprintFieldProps) {
  const map = useMemo(() => getBootPrintTexture(), []);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map,
        transparent: true,
        opacity,
        depthWrite: false,
        roughness: 1,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    [map, opacity],
  );
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size, size);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [size]);

  useEffect(
    () => () => {
      mat.dispose();
      geo.dispose();
    },
    [mat, geo],
  );

  return (
    <group>
      {prints.map((p, i) => (
        <mesh
          key={i}
          geometry={geo}
          material={mat}
          position={[p[0], p[1] + 0.011, p[2]]}
          rotation={[0, rotations[i] ?? 0, 0]}
          renderOrder={1}
        />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ *
 *  Generic labelled plate
 * ------------------------------------------------------------------ */

export interface PlateProps {
  position: Vec3;
  rotation?: [number, number, number];
  size?: [number, number];
  title: string;
  sub?: string;
  accent?: string;
  emissive?: boolean;
}

/**
 * A stencilled identification plate, used anywhere a module needs to say
 * what it is.
 */
export function Plate({ position, rotation = [0, 0, 0], size = [0.9, 0.22], title, sub, accent, emissive }: PlateProps) {
  const mat = useMemo(
    () => signMaterial(getLabelTexture({ title, sub, accent }), { emissive: emissive ? 0.25 : 0 }),
    [title, sub, accent, emissive],
  );
  useEffect(() => () => mat.dispose(), [mat]);

  return (
    <mesh
      geometry={useMemo(() => new THREE.PlaneGeometry(size[0], size[1]), [size])}
      material={mat}
      position={position}
      rotation={rotation}
    />
  );
}
