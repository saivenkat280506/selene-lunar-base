import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { getRegolithTexture } from '../mini3';
import { TERRAIN_COLLIDERS } from './terrainColliders';

/** Deterministic pseudo-random helper */
function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * smoothNoise(x * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

interface CraterDef {
  x: number;
  z: number;
  r: number;
  depth: number;
  rim: number;
}

const CRATERS: CraterDef[] = [
  { x: -34, z: -26, r: 10, depth: 1.6, rim: 0.55 },
  { x: 38, z: -32, r: 13, depth: 2.1, rim: 0.7 },
  { x: 32, z: 24, r: 8.5, depth: 1.3, rim: 0.45 },
  { x: -30, z: 28, r: 9.5, depth: 1.4, rim: 0.5 },
  { x: 0, z: -56, r: 18, depth: 2.8, rim: 1.1 },
  { x: -58, z: 4, r: 16, depth: 2.5, rim: 0.9 },
  { x: 56, z: -4, r: 15, depth: 2.3, rim: 0.85 },
  { x: 18, z: 46, r: 12, depth: 1.9, rim: 0.65 },
  { x: -22, z: 52, r: 14, depth: 2.2, rim: 0.75 },
];

/** Ground height at (x, z): flat in the operational disc, sculpted beyond. */
export function terrainHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const t = THREE.MathUtils.smoothstep(dist, 27, 42);
  if (t <= 0) return 0;
  const hills = (fbm(x * 0.032 + 5.2, z * 0.032 - 3.1) - 0.45) * 7.5;
  const ridge =
    THREE.MathUtils.smoothstep(dist, 65, 115) *
    (fbm(x * 0.02 + 12, z * 0.02 + 7) * 14.0);
  let craterOffset = 0;
  for (const c of CRATERS) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < c.r * 1.45) {
      const u = d / c.r;
      if (u < 1.0) craterOffset -= c.depth * (1 - u * u);
      craterOffset += c.rim * Math.exp(-Math.pow((u - 1.02) / 0.18, 2));
    }
  }
  return t * (hills + ridge + craterOffset);
}

/**
 * High-resolution procedural lunar terrain:
 * - Flat (Y = 0) within the 27m operational zone so outpost, rover, and EVA crew sit cleanly.
 * - Rolling hills, sculpted craters, and distant ridgelines beyond 27m.
 * - Scattered displaced lunar boulders around the perimeter.
 */
export const LunarTerrain: React.FC = () => {
  const { geometry, map, rocks } = useMemo(() => {
    TERRAIN_COLLIDERS.length = 0;
    const size = 240;
    const segs = 160;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = terrainHeight(x, z);
      pos.setY(i, y);

      // Subtle regolith albedo variation (darker in crater bowls, lighter on rims)
      const shade = THREE.MathUtils.clamp(0.56 + y * 0.022 + (fbm(x * 0.1, z * 0.1) - 0.5) * 0.08, 0.36, 0.72);
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade * 0.98;
      colors[i * 3 + 2] = shade * 0.94;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const regolith = getRegolithTexture().clone();
    regolith.needsUpdate = true;
    regolith.wrapS = THREE.RepeatWrapping;
    regolith.wrapT = THREE.RepeatWrapping;
    regolith.repeat.set(36, 36);

    // Sculpted boulders outside the main walkways
    const rockList: Array<{
      pos: [number, number, number];
      scale: [number, number, number];
      rot: [number, number, number];
      geo: THREE.BufferGeometry;
    }> = [];

    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2 + hash2(i, 1.3) * 0.3;
      const rad = 16 + hash2(i, 4.7) * 34;
      const rx = Math.cos(ang) * rad;
      const rz = Math.sin(ang) * rad;
      // Avoid blocking the outpost (-10 z) or rover (6.2, 1.8)
      if (Math.hypot(rx, rz + 10) < 12 || Math.hypot(rx - 6.2, rz - 1.8) < 4.5) {
        continue;
      }
      const s = 0.25 + hash2(i, 9.1) * 0.75;
      const rGeo = new THREE.IcosahedronGeometry(1, 1);
      const rPos = rGeo.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < rPos.count; v++) {
        const vx = rPos.getX(v);
        const vy = rPos.getY(v);
        const vz = rPos.getZ(v);
        const n = 0.78 + hash2(vx * 3.1 + i, vz * 2.7 + vy) * 0.42;
        rPos.setXYZ(v, vx * n, vy * n * 0.72, vz * n);
      }
      rGeo.computeVertexNormals();
      // sit on the actual terrain surface instead of a fixed Y
      const groundYAtRock = terrainHeight(rx, rz);
      rockList.push({
        pos: [rx, groundYAtRock + s * 0.22, rz],
        scale: [s * (0.9 + hash2(i, 2.1) * 0.5), s * 0.75, s * (0.9 + hash2(i, 3.4) * 0.5)],
        rot: [hash2(i, 5) * 0.4, hash2(i, 6) * Math.PI * 2, hash2(i, 7) * 0.4],
        geo: rGeo,
      });
      // register a collider for boulders inside the walkable disc
      if (Math.hypot(rx, rz) < 26) {
        TERRAIN_COLLIDERS.push({ x: rx, z: rz, r: s * 1.1 + 0.25 });
      }
    }

    return { geometry: geo, map: regolith, rocks: rockList };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      map.dispose();
      rocks.forEach((r) => r.geo.dispose());
    };
  }, [geometry, map, rocks]);

  return (
    <group>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial
          map={map}
          vertexColors
          roughness={0.96}
          metalness={0.02}
        />
      </mesh>
      {rocks.map((r, i) => (
        <mesh
          key={i}
          geometry={r.geo}
          position={r.pos}
          scale={r.scale}
          rotation={r.rot}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#6d6b66" roughness={0.93} metalness={0.04} />
        </mesh>
      ))}
    </group>
  );
};
