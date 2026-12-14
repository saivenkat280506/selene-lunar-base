/**
 * Geometry sculpting helpers.
 *
 * The crew is built entirely from procedural geometry: deformed primitives,
 * lathed profiles, bevelled boxes and swept tubes. These helpers keep the
 * sculpting code declarative so the suit can be re-proportioned per astronaut.
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export { RoundedBoxGeometry, mergeGeometries };

/**
 * Per-vertex deformation.
 * @param {THREE.BufferGeometry} geometry
 * @param {(v:THREE.Vector3, i:number)=>void} fn
 * @param {{recomputeNormals?:boolean}} [opts]
 */
export function deform(geometry, fn, opts = {}) {
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    fn(v, i);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  if (opts.recomputeNormals !== false) geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Tapered limb segment: a capsule whose radius blends between two values and
 * which is slightly flattened front-to-back like a real limb.
 * @param {number} rTop radius at the top (joint side)
 * @param {number} rBot radius at the bottom
 * @param {number} cylLen length of the cylindrical middle section
 */
export function limb(rTop, rBot, cylLen, { radial = 20, flatten = 0.86, cap = 6 } = {}) {
  const rMax = Math.max(rTop, rBot) * 1.02;
  // three's CapsuleGeometry takes the TOTAL height, the cylindrical middle
  // section is height - 2 * radius, so it must stay positive.
  const cylinder = Math.max(cylLen, 0.006);
  const total = cylinder + 2 * rMax;
  const geo = new THREE.CapsuleGeometry(rMax, total, cap, radial);
  deform(
    geo,
    (v) => {
      const t = THREE.MathUtils.clamp((v.y + total / 2) / total, 0, 1);
      const r = THREE.MathUtils.lerp(rBot, rTop, t);
      v.x *= r / rMax;
      v.z *= (r / rMax) * flatten;
    },
    { recomputeNormals: true }
  );
  return geo;
}

/** Bevelled box with an optional non-uniform scale. */
export function box(w, h, d, r = 0.02, seg = 3) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) / 2 - 1e-4));
}

/** Lathe from a [radius, height] profile. */
export function lathe(profile, segments = 24) {
  const pts = profile.map((p) => new THREE.Vector2(p[0], p[1]));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  return geo;
}

/** Swept tube through a list of [x,y,z] points. */
export function tube(points, radius, tubular = 40, radial = 8, closed = false) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    closed
  );
  return new THREE.TubeGeometry(curve, tubular, radius, radial, closed);
}

/** Torus ring. */
export function ring(radius, tube, radial = 10, tubular = 28) {
  return new THREE.TorusGeometry(radius, tube, radial, tubular);
}

/** Cylinder aligned to Y. */
export function cyl(rTop, rBot, h, radial = 16, open = false) {
  return new THREE.CylinderGeometry(rTop, rBot, h, radial, 1, open);
}

/** Sphere / squashed sphere. */
export function ball(r, wSeg = 24, hSeg = 16, scale = [1, 1, 1]) {
  const geo = new THREE.SphereGeometry(r, wSeg, hSeg);
  if (scale[0] !== 1 || scale[1] !== 1 || scale[2] !== 1) geo.scale(scale[0], scale[1], scale[2]);
  return geo;
}

/**
 * Small fastener stud used along seams.
 * @param {'z'|'x'|'y'} axis
 */
export function fastener(r = 0.009, h = 0.008, axis = 'z') {
  const geo = new THREE.CylinderGeometry(r, r, h, 10);
  if (axis === 'z') geo.rotateX(Math.PI / 2);
  else if (axis === 'x') geo.rotateZ(Math.PI / 2);
  return geo;
}

/**
 * Scatter fasteners along a line of points.
 * @param {THREE.Vector3[]} points
 */
export function fastenerRow(points, material, { r = 0.009, h = 0.008, axis = 'z' } = {}) {
  return points.map((p, i) => ({
    geometry: fastener(r, h, axis),
    material,
    position: [p.x, p.y, p.z],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    id: 'fastener' + i,
  }));
}

/**
 * Merge a list of parts into one mesh per material.
 * @param {{geometry:THREE.BufferGeometry, material:THREE.Material, position?:number[],
 *          rotation?:number[], quaternion?:THREE.Quaternion, scale?:number[]}[]} parts
 * @returns {THREE.Mesh[]}
 */
export function mergeParts(parts) {
  /** @type {Map<string,{material:THREE.Material, geos:THREE.BufferGeometry[]}>} */
  const buckets = new Map();

  for (const part of parts) {
    if (!part.geometry || !part.material) continue;
    const key = part.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { material: part.material, geos: [] });
    const geo = part.geometry.clone();
    const q = part.quaternion
      ? part.quaternion.clone()
      : new THREE.Quaternion().setFromEuler(
          new THREE.Euler(...(part.rotation || [0, 0, 0]), 'XYZ')
        );
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...(part.position || [0, 0, 0])),
      q,
      new THREE.Vector3(...(part.scale || [1, 1, 1]))
    );
    geo.applyMatrix4(m);
    buckets.get(key).geos.push(geo);
  }

  const meshes = [];
  for (const bucket of buckets.values()) {
    const geos = bucket.geos.map((source) => {
      // Strip anything that would break the merge.
      for (const name of Object.keys(source.attributes)) {
        if (!['position', 'normal', 'uv'].includes(name)) source.deleteAttribute(name);
      }
      if (!source.attributes.uv) {
        const count = source.attributes.position.count;
        source.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      source.clearGroups();
      // RoundedBoxGeometry is non-indexed while the primitives are indexed -
      // normalise everything so the merge always succeeds.
      if (source.index) {
        const flat = source.toNonIndexed();
        source.dispose();
        return flat;
      }
      return source;
    });
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    meshes.push(mesh);
  }
  return meshes;
}

export default { deform, limb, box, lathe, tube, ring, cyl, ball, mergeParts };
