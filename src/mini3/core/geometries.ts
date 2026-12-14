/**
 * Cached geometry registry.
 *
 * Every geometry in the module is built once and shared by every instance,
 * which keeps GPU buffer count low and avoids per-frame allocation.
 * All builders are pure functions of their arguments - no randomness.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const cache = new Map<string, THREE.BufferGeometry>();

function memo<T extends THREE.BufferGeometry>(key: string, build: () => T): T {
  const hit = cache.get(key);
  if (hit) return hit as T;
  const geo = build();
  cache.set(key, geo);
  return geo;
}

/** Axis-aligned box. */
export function box(w: number, h: number, d: number): THREE.BoxGeometry {
  return memo(`box:${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
}

/** Cylinder. `axis` is the local axis before any mesh rotation. */
export function cyl(
  rTop: number,
  rBottom: number,
  height: number,
  seg = 20,
  open = false,
): THREE.CylinderGeometry {
  return memo(`cyl:${rTop},${rBottom},${height},${seg},${open}`, () =>
    new THREE.CylinderGeometry(rTop, rBottom, height, seg, 1, open),
  );
}

/** Sphere. */
export function sphere(r: number, wSeg = 20, hSeg = 14): THREE.SphereGeometry {
  return memo(`sph:${r},${wSeg},${hSeg}`, () => new THREE.SphereGeometry(r, wSeg, hSeg));
}

/** Torus. `arc` < Math.PI yields an open half-ring (used for wheel fenders). */
export function torus(r: number, tube: number, rSeg = 10, tSeg = 24, arc = Math.PI * 2): THREE.TorusGeometry {
  return memo(`tor:${r},${tube},${rSeg},${tSeg},${arc}`, () =>
    new THREE.TorusGeometry(r, tube, rSeg, tSeg, arc),
  );
}

/** Flat plane on the XZ ground plane. */
export function plane(w: number, d: number): THREE.PlaneGeometry {
  return memo(`pl:${w},${d}`, () => new THREE.PlaneGeometry(w, d));
}

/** Bevelled box - the workhorse for equipment casings. */
export function roundedBox(w: number, h: number, d: number, r = 0.03, seg = 2): THREE.BufferGeometry {
  return memo(`rb:${w},${h},${d},${r},${seg}`, () => {
    const rad = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    return new RoundedBoxGeometry(w, h, d, seg, Math.max(rad, 1e-4));
  });
}

/**
 * Merge a list of geometries into one buffer (single draw call).
 *
 * RoundedBoxGeometry is non-indexed while the primitives are indexed, so the
 * list is normalised to a single representation before merging.
 */
export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const mixed = list.some((g) => !g.index);
  const prepared = mixed ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list;
  const merged = mergeGeometries(prepared, false);
  if (!merged) throw new Error('[mini3] geometry merge failed');
  for (const g of list) g.dispose();
  if (mixed) for (const g of prepared) if (!list.includes(g)) g.dispose();
  return merged;
}

/**
 * Transform a geometry in place by a TRS matrix and return it.
 * Used to assemble multi-part hardware into a single draw call.
 */
export function place(
  geo: THREE.BufferGeometry,
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.BufferGeometry {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    new THREE.Vector3(...scale),
  );
  // Clones so cached primitives are never mutated in place.
  return geo.clone().applyMatrix4(m);
}

/**
 * One tyre grouser: a chevron pair of angled bars across the tread band.
 *
 * Built in wheel-local space where the axle runs along Z and the wheel
 * plane is XY, so the tyre can simply be spun on rotation.z.
 */
export function grouserSet(
  radius: number,
  treadWidth: number,
  barLength: number,
  thickness: number,
  count: number,
  tilt: number,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const flip = i % 2 === 0 ? 1 : -1;
    for (const s of [1, -1]) {
      const g = new THREE.BoxGeometry(thickness, barLength, treadWidth * 0.62);
      const m = new THREE.Matrix4()
        .makeTranslation(radius * Math.cos(theta), radius * Math.sin(theta), 0)
        .multiply(new THREE.Matrix4().makeRotationZ(theta))
        .multiply(new THREE.Matrix4().makeRotationX(s * tilt * flip));
      g.applyMatrix4(m);
      parts.push(g);
    }
  }
  return merge(parts);
}

/**
 * Tyre carcass: a lathed profile giving a real sidewall bulge and shoulder,
 * with the axle along Z.
 */
export function tyreCarcass(
  radius: number,
  halfWidth: number,
  rimRadius: number,
): THREE.BufferGeometry {
  const p = (r: number, y: number) => new THREE.Vector2(r, y);
  const profile = [
    p(rimRadius, -halfWidth * 0.9),
    p(radius * 0.86, -halfWidth * 1.05),
    p(radius * 0.965, -halfWidth * 0.88),
    p(radius * 0.998, -halfWidth * 0.55),
    p(radius, -halfWidth * 0.2),
    p(radius, halfWidth * 0.2),
    p(radius * 0.998, halfWidth * 0.55),
    p(radius * 0.965, halfWidth * 0.88),
    p(radius * 0.86, halfWidth * 1.05),
    p(rimRadius, halfWidth * 0.9),
  ];
  const geo = new THREE.LatheGeometry(profile, 44);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Wheel rim, spokes, lug bolts and hub cap merged into one geometry. */
export function wheelHub(
  rimRadius: number,
  halfWidth: number,
  spokes = 6,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rim = new THREE.CylinderGeometry(rimRadius, rimRadius, halfWidth * 2, 28, 1, true);
  rim.rotateX(Math.PI / 2);
  parts.push(rim);

  const face = new THREE.CylinderGeometry(rimRadius * 0.99, rimRadius * 0.99, 0.03, 28);
  face.rotateX(Math.PI / 2);
  face.translate(0, 0, halfWidth * 0.98);
  parts.push(face);

  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const s = new THREE.BoxGeometry(0.045, rimRadius * 0.82, 0.05);
    place(s, [0, 0, halfWidth * 0.92], [0, 0, a]);
    parts.push(s);
  }

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const b = new THREE.CylinderGeometry(0.022, 0.022, 0.05, 8);
    b.rotateX(Math.PI / 2);
    place(b, [Math.cos(a) * rimRadius * 0.42, Math.sin(a) * rimRadius * 0.42, halfWidth * 0.98]);
    parts.push(b);
  }

  const cap = new THREE.CylinderGeometry(rimRadius * 0.24, rimRadius * 0.28, 0.09, 16);
  cap.rotateX(Math.PI / 2);
  cap.translate(0, 0, halfWidth * 1.02);
  parts.push(cap);

  return merge(parts);
}

/** Coil-over shock spring: a real helical tube. */
export function coilSpring(
  radius: number,
  height: number,
  turns: number,
  wire: number,
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = Math.max(24, Math.round(turns * 14));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, t * height - height / 2, Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, steps, wire, 6, false);
}

/** Solid parabolic dish shell (front reflector + back shell), axis +Y. */
export function parabolicDish(
  radius: number,
  depth: number,
  thickness: number,
  segments = 40,
): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [];
  const steps = 18;
  const yOut = (r: number) => depth * Math.pow(r / radius, 2);
  const slope = (r: number) => (2 * depth * r) / (radius * radius);
  for (let i = 0; i <= steps; i++) {
    const r = (i / steps) * radius;
    profile.push(new THREE.Vector2(r, yOut(r)));
  }
  for (let i = steps; i >= 0; i--) {
    const r = (i / steps) * radius;
    const n = Math.sqrt(1 + slope(r) * slope(r));
    profile.push(new THREE.Vector2(r, yOut(r) - (thickness * n) / n));
  }
  const geo = new THREE.LatheGeometry(profile, segments);
  geo.computeVertexNormals();
  return geo;
}

/** Thin-walled cylinder shell (pressure vessel skin), axis +Y. */
export function shell(
  radius: number,
  height: number,
  seg = 36,
): THREE.CylinderGeometry {
  return memo(`shell:${radius},${height},${seg}`, () =>
    new THREE.CylinderGeometry(radius, radius, height, seg, 1, true),
  );
}

/** A capped pressure vessel body, axis +Y, with domed ends. */
export function vessel(
  radius: number,
  length: number,
  seg = 36,
): THREE.BufferGeometry {
  return memo(`vessel:${radius},${length},${seg}`, () => {
    const cap = radius * 0.42;
    const cyl = new THREE.CylinderGeometry(radius, radius, length - cap * 2, seg, 1, false);
    cyl.translate(0, 0, 0);
    const top = new THREE.SphereGeometry(radius, seg, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    top.scale(1, cap / radius, 1);
    top.translate(0, (length - cap * 2) / 2, 0);
    const bottom = new THREE.SphereGeometry(radius, seg, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    bottom.scale(1, cap / radius, 1);
    bottom.rotateX(Math.PI);
    bottom.translate(0, -(length - cap * 2) / 2, 0);
    return merge([cyl, top, bottom]);
  });
}

/** Lattice truss mast section: 3 legs plus cross bracing. */
export function latticeMast(
  height: number,
  width: number,
  bays: number,
  legR = 0.035,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const legR2 = Math.sqrt(3) / 2;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const leg = new THREE.CylinderGeometry(legR, legR, height, 8);
    place(
      leg,
      [Math.cos(a) * width * legR2, height / 2, Math.sin(a) * width * legR2],
    );
    parts.push(leg);
  }
  const bayH = height / bays;
  for (let b = 0; b <= bays; b++) {
    const y = b * bayH;
    for (let i = 0; i < 3; i++) {
      const a0 = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const a1 = ((i + 1) / 3) * Math.PI * 2 + Math.PI / 6;
      const p0 = new THREE.Vector3(Math.cos(a0) * width * legR2, y, Math.sin(a0) * width * legR2);
      const p1 = new THREE.Vector3(Math.cos(a1) * width * legR2, y, Math.sin(a1) * width * legR2);
      const bar = barBetween(p0, p1, legR * 0.7);
      parts.push(bar);
    }
  }
  for (let b = 0; b < bays; b++) {
    const y0 = b * bayH;
    const y1 = y0 + bayH;
    for (let i = 0; i < 3; i++) {
      const a0 = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const a1 = ((i + 1) / 3) * Math.PI * 2 + Math.PI / 6;
      const p0 = new THREE.Vector3(Math.cos(a0) * width * legR2, y0, Math.sin(a0) * width * legR2);
      const p1 = new THREE.Vector3(Math.cos(a1) * width * legR2, y1, Math.sin(a1) * width * legR2);
      parts.push(barBetween(p0, p1, legR * 0.6));
    }
  }
  return merge(parts);
}

/** A cylinder spanning two points - used for cage tubes and braces. */
export function barBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  seg = 10,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, seg);
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize(),
  );
  geo.applyMatrix4(
    new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1)),
  );
  return geo;
}

/**
 * Euler angles that rotate a +Y aligned part onto a direction vector.
 * Used for shock springs, antenna whips and tilted equipment.
 */
export function alignY(dx: number, dy: number, dz: number): [number, number, number] {
  const dir = new THREE.Vector3(dx, dy, dz);
  if (dir.lengthSq() < 1e-9) return [0, 0, 0];
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  return [e.x, e.y, e.z];
}

/** Release every cached geometry. Call when tearing the module down. */
export function disposeGeometries(): void {
  for (const geo of cache.values()) geo.dispose();
  cache.clear();
}
