import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { merge, place, sphere } from '../core/geometries';
import { getRegolithTexture, getTreadPrintTexture } from '../core/textures';
import { makeRng, rand } from '../core/utils';

export interface RegolithBermProps {
  position: [number, number, number];
  /** Footprint of the mound. */
  size?: [number, number];
  /** Peak height. */
  height?: number;
  /** Seed for the pile shape. */
  seed?: number;
}

/**
 * A piled regolith berm. Real lunar habitats are shielded with excavated
 * regolith; here it also gives the base a silhouette instead of a flat line.
 */
export function RegolithBerm({ position, size = [4.4, 8.0], height = 2.6, seed = 7 }: RegolithBermProps) {
  const geo = useMemo(() => {
    const rng = makeRng(seed);
    const parts: THREE.BufferGeometry[] = [];
    const [sx, sz] = size;

    // main mound
    const mound = sphere(1, 30, 20);
    parts.push(place(mound, [0, -0.35, 0], [0, rand(rng, 0, 3), 0], [sx / 2, height * 0.92, sz / 2]));

    // secondary lobes so the pile does not read as a single dome
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const lobe = sphere(1, 16, 11);
      parts.push(
        place(
          lobe,
          [rand(rng, -0.42, 0.42) * sx, -0.3, (t - 0.5) * sz * 0.92],
          [0, rand(rng, 0, 3), 0],
          [sx * rand(rng, 0.16, 0.30), height * rand(rng, 0.40, 0.72), sz * rand(rng, 0.12, 0.22)],
        ),
      );
    }
    // small spill piles at the toe of the berm
    for (let i = 0; i < 5; i++) {
      const spill = sphere(1, 12, 8);
      parts.push(
        place(
          spill,
          [rand(rng, -0.55, 0.55) * sx, -0.25, rand(rng, -0.55, 0.55) * sz],
          [0, rand(rng, 0, 3), 0],
          [sx * rand(rng, 0.08, 0.16), height * rand(rng, 0.12, 0.24), sz * rand(rng, 0.06, 0.12)],
        ),
      );
    }
    return merge(parts);
  }, [size, height, seed]);

  const mat = useMemo(() => {
    const map = getRegolithTexture().clone();
    map.needsUpdate = true;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(3, 2);
    return new THREE.MeshStandardMaterial({
      map,
      color: '#7e7a72',
      roughness: 1,
      metalness: 0,
    });
  }, []);

  useEffect(
    () => () => {
      mat.map?.dispose();
      mat.dispose();
    },
    [mat],
  );

  return (
    <mesh geometry={geo} material={mat} position={position} castShadow receiveShadow />
  );
}

export interface CompactedPathProps {
  position: [number, number, number];
  size: [number, number];
  /** Y rotation in radians. */
  rotation?: number;
  opacity?: number;
}

/**
 * A compacted, walked-on strip of regolith. Paths are what make a base
 * legible: they show where the crew actually goes.
 */
export function CompactedPath({ position, size, rotation = 0, opacity = 0.9 }: CompactedPathProps) {
  const map = useMemo(() => {
    const t = getRegolithTexture().clone();
    t.needsUpdate = true;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(Math.max(1, size[0] / 3), Math.max(1, size[1] / 3));
    return t;
  }, [size]);

  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map,
        color: '#6f6c66',
        roughness: 1,
        metalness: 0,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [map, opacity],
  );

  const geo = useMemo(() => new THREE.PlaneGeometry(size[0], size[1]), [size]);

  useEffect(
    () => () => {
      mat.dispose();
      geo.dispose();
      map.dispose();
    },
    [mat, geo, map],
  );

  return (
    <mesh
      geometry={geo}
      material={mat}
      position={position}
      rotation={[-Math.PI / 2, 0, rotation]}
      receiveShadow
      renderOrder={1}
    />
  );
}

export interface TrackMarksProps {
  /** Polyline the vehicle drove along, in world space. */
  points: [number, number, number][];
  /** Lateral offset of the two tracks from the centre line. */
  trackOffset?: number;
  /** Spacing between impressions. */
  spacing?: number;
  opacity?: number;
}

/**
 * Tyre impressions left on the regolith. Two parallel bands of chevrons that
 * follow a path - the clearest evidence that this base is in use.
 */
export function TrackMarks({
  points,
  trackOffset = 0.95,
  spacing = 0.78,
  opacity = 0.8,
}: TrackMarksProps) {
  const MAX = 96;

  const map = useMemo(() => {
    const t = getTreadPrintTexture().clone();
    t.needsUpdate = true;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1.4);
    return t;
  }, []);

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
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -5,
      }),
    [map, opacity],
  );

  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.36, 0.72);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  const { left, right } = useMemo(() => {
    const l = new THREE.Object3D();
    const r = new THREE.Object3D();
    const samples: Array<{ p: THREE.Vector3; yaw: number }> = [];

    for (let i = 0; i < points.length - 1; i++) {
      const a = new THREE.Vector3(...points[i]);
      const b = new THREE.Vector3(...points[i + 1]);
      const seg = b.clone().sub(a);
      const len = seg.length();
      if (len < 1e-4) continue;
      const dir = seg.clone().normalize();
      const yaw = Math.atan2(-dir.z, dir.x);
      const n = Math.max(1, Math.round(len / spacing));
      for (let s = 0; s < n; s++) {
        samples.push({ p: a.clone().addScaledVector(dir, (s / n) * len), yaw });
      }
    }
    samples.push({ p: new THREE.Vector3(...points[points.length - 1]), yaw: 0 });

    const rightVec = new THREE.Vector3();
    const lMatrices: THREE.Matrix4[] = [];
    const rMatrices: THREE.Matrix4[] = [];
    for (const s of samples) {
      rightVec.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
      for (const [list, sign] of [
        [lMatrices, -1],
        [rMatrices, 1],
      ] as const) {
        const o = new THREE.Object3D();
        o.position.copy(s.p).addScaledVector(rightVec, sign * trackOffset);
        o.position.y += 0.014;
        o.rotation.set(0, s.yaw, 0);
        o.updateMatrix();
        list.push(o.matrix.clone());
      }
    }
    void l;
    void r;
    return { left: lMatrices, right: rMatrices };
  }, [points, trackOffset, spacing]);

  const leftRef = useMemo(() => ({ current: null as THREE.InstancedMesh | null }), []);
  const rightRef = useMemo(() => ({ current: null as THREE.InstancedMesh | null }), []);

  useEffect(() => {
    const apply = (mesh: THREE.InstancedMesh | null, matrices: THREE.Matrix4[]) => {
      if (!mesh) return;
      for (let i = 0; i < MAX; i++) {
        const m = matrices[i];
        if (m) mesh.setMatrixAt(i, m);
        else {
          const o = new THREE.Object3D();
          o.position.set(0, -999, 0);
          o.scale.set(0.001, 0.001, 0.001);
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.count = Math.min(matrices.length, MAX);
    };
    apply(leftRef.current, left);
    apply(rightRef.current, right);
  }, [left, right, leftRef, rightRef]);

  useEffect(
    () => () => {
      mat.dispose();
      geo.dispose();
      map.dispose();
    },
    [mat, geo, map],
  );

  return (
    <group>
      <instancedMesh ref={leftRef} args={[geo, mat, MAX]} frustumCulled={false} renderOrder={2} />
      <instancedMesh ref={rightRef} args={[geo, mat, MAX]} frustumCulled={false} renderOrder={2} />
    </group>
  );
}
