import React, { useCallback, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  ProceduralEnvironment,
  LunarOutpost,
  Rover,
} from '../mini3';
import type { InteractTarget } from '../mini3';
import { EVAController } from '../mini2';
import { LunarTerrain } from './LunarTerrain';
import { DistantEarth } from './DistantEarth';

export interface LunarSurfaceSceneProps {
  /** Whether EVA gameplay is active (after landing). */
  evaActive: boolean;
  /** Called when the user interacts with a Mini 3 outpost or rover target. */
  onOutpostInteract?: (target: InteractTarget) => void;
}

/** Landed descent stage resting on the lunar regolith at Y = 0. */
const LandedLander: React.FC<{ position: [number, number, number] }> = ({
  position,
}) => (
  <group position={position} rotation={[0, 0.45, 0]}>
    {/* Descent stage (gold Kapton foil) */}
    <mesh position={[0, 1.42, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[1.05, 1.18, 0.95, 8]} />
      <meshStandardMaterial color="#d49b35" roughness={0.3} metalness={0.84} />
    </mesh>
    {/* Ascent crew cabin */}
    <mesh position={[0, 2.38, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.72, 0.88, 1.0, 12]} />
      <meshStandardMaterial color="#e6ebf2" roughness={0.35} metalness={0.35} />
    </mesh>
    {/* Crew windows */}
    <mesh position={[0, 2.52, 0.78]} rotation={[-0.15, 0, 0]}>
      <boxGeometry args={[0.48, 0.22, 0.08]} />
      <meshStandardMaterial color="#111824" roughness={0.1} metalness={0.9} />
    </mesh>
    {/* 4 Landing legs planted on Y = 0 */}
    {[Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].map(
      (ang, i) => (
        <group key={i} rotation={[0, ang, 0]}>
          <mesh position={[1.25, 0.68, 0]} rotation={[0, 0, -0.46]} castShadow>
            <cylinderGeometry args={[0.045, 0.055, 1.48, 10]} />
            <meshStandardMaterial color="#9aa3b0" roughness={0.38} metalness={0.78} />
          </mesh>
          <mesh position={[1.58, 0.04, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.25, 0.29, 0.08, 16]} />
            <meshStandardMaterial color="#3b424d" roughness={0.6} metalness={0.65} />
          </mesh>
        </group>
      )
    )}
  </group>
);

/** Mission flag planted between the lander and the habitat, rippling gently. */
const MissionFlag: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const clothRef = useRef<THREE.Mesh>(null);
  const { geometry, baseX } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.95, 0.55, 14, 6);
    geo.translate(0.475, 0, 0);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const xs = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) xs[i] = pos.getX(i);
    return { geometry: geo, baseX: xs };
  }, []);
  useFrame((state) => {
    const mesh = clothRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = baseX[i];
      pos.setZ(i, Math.sin(x * 6 - t * 4.2) * 0.055 * (x / 0.95));
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  });
  return (
    <group position={position} rotation={[0, 0.65, 0]}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.03, 2.2, 10]} />
        <meshStandardMaterial color="#9aa3b0" roughness={0.35} metalness={0.85} />
      </mesh>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.14, 0.2, 0.12, 12]} />
        <meshStandardMaterial color="#555c66" roughness={0.7} metalness={0.4} />
      </mesh>
      <mesh ref={clothRef} geometry={geometry} position={[0.03, 1.88, 0]} castShadow>
        <meshStandardMaterial color="#c9722c" roughness={0.75} metalness={0.05} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

/** Work-pad floodlight mast with a lit head (emissive only, daylight scene). */
const Floodlight: React.FC<{ position: [number, number, number]; tilt?: number }> = ({
  position,
  tilt = 0.5,
}) => (
  <group position={position}>
    <mesh position={[0, 1.3, 0]} castShadow>
      <cylinderGeometry args={[0.045, 0.07, 2.6, 10]} />
      <meshStandardMaterial color="#3c434d" roughness={0.5} metalness={0.7} />
    </mesh>
    <mesh position={[0, 0.08, 0]}>
      <cylinderGeometry args={[0.16, 0.22, 0.16, 10]} />
      <meshStandardMaterial color="#4a505a" roughness={0.6} metalness={0.5} />
    </mesh>
    <group position={[0, 2.62, 0]} rotation={[tilt, 0, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.52, 0.16, 0.2]} />
        <meshStandardMaterial color="#232830" roughness={0.45} metalness={0.6} />
      </mesh>
      <mesh position={[0, -0.02, 0.11]}>
        <planeGeometry args={[0.44, 0.1]} />
        <meshStandardMaterial
          color="#fff3d6"
          emissive="#ffe9b8"
          emissiveIntensity={2.2}
          roughness={0.4}
        />
      </mesh>
    </group>
  </group>
);

/** Sunlit dust motes drifting over the work area (cheap atmosphere cue). */
const DustMotes: React.FC = () => {
  const pointsRef = useRef<THREE.Points>(null);
  const { geometry, seeds } = useMemo(() => {
    const count = 320;
    const positions = new Float32Array(count * 3);
    const seedArr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 30;
      positions[i * 3 + 1] = 0.15 + Math.random() * 2.6;
      positions[i * 3 + 2] = -16 + Math.random() * 26;
      seedArr[i * 3] = Math.random() * Math.PI * 2;
      seedArr[i * 3 + 1] = 0.2 + Math.random() * 0.5;
      seedArr[i * 3 + 2] = 0.05 + Math.random() * 0.18;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { geometry: geo, seeds: seedArr };
  }, []);
  const base = useMemo(() => {
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    return pos.array.slice() as Float32Array;
  }, [geometry]);
  useFrame((state) => {
    const pts = pointsRef.current;
    if (!pts) return;
    const t = state.clock.elapsedTime;
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const ph = seeds[i * 3];
      const sp = seeds[i * 3 + 1];
      const amp = seeds[i * 3 + 2];
      pos.setX(i, base[i * 3] + Math.sin(t * sp + ph) * amp * 2.2);
      pos.setY(i, base[i * 3 + 1] + Math.sin(t * sp * 0.7 + ph * 1.7) * amp);
      pos.setZ(i, base[i * 3 + 2] + Math.cos(t * sp * 0.85 + ph) * amp * 2.2);
    }
    pos.needsUpdate = true;
  });
  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial
        color="#ffe9c4"
        size={0.035}
        sizeAttenuation
        transparent
        opacity={0.45}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

export const LunarSurfaceScene: React.FC<LunarSurfaceSceneProps> = ({
  evaActive,
  onOutpostInteract,
}) => {
  const handleInteract = useCallback(
    (target: InteractTarget) => {
      onOutpostInteract?.(target);
    },
    [onOutpostInteract]
  );

  const stars = useMemo(() => {
    const count = 1800;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 115 + Math.random() * 145;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random());
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = Math.max(4, r * Math.cos(phi));
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  return (
    <group>
      {/* Deep space black sky */}
      <color attach="background" args={['#020409']} />

      {/* Crisp lunar starfield */}
      <points geometry={stars}>
        <pointsMaterial color="#e8f0ff" size={0.34} sizeAttenuation />
      </points>

      {/* Distant Earth hanging in the lunar sky, with a soft atmosphere */}
      <DistantEarth position={[-48, 34, -90]} radius={5.8} />

      {/* Low-angle lunar sunlight casting long crisp shadows */}
      <directionalLight
        position={[32, 18, 22]}
        intensity={2.8}
        color="#fff5e4"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={120}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
        shadow-bias={-0.0004}
      />
      {/* Earthshine fill + warm regolith bounce so shadows stay readable */}
      <hemisphereLight args={['#5a7ba8', '#1a1a1c', 0.6]} />
      <directionalLight position={[-24, 10, -30]} intensity={0.5} color="#6d8fc8" />
      <directionalLight position={[0, -8, 6]} intensity={0.18} color="#c9bda8" />

      {/* Mini 3 procedural environment */}
      <ProceduralEnvironment intensity={0.9} />

      {/* Sculpted 3D lunar terrain with craters, ridges & boulders */}
      <LunarTerrain />

      {/* Landed lunar descent vehicle */}
      <LandedLander position={[-9.5, 0, 5.5]} />

      {/* Mini 3 Lunar Outpost: central habitat, science labs, solar arrays, monitoring */}
      <LunarOutpost
        position={[0, 0, -11]}
        onInteract={handleInteract}
      />

      {/* Mini 3 4-seat car-sized Lunar Rover parked near the EVA zone */}
      <Rover
        position={[6.2, 0, 1.8]}
        rotation={-0.6}
        onInteract={handleInteract}
      />

      {/* Set dressing: mission flag, work-pad floodlights, drifting dust */}
      <MissionFlag position={[-7.4, 0, 8.4]} />
      <Floodlight position={[-3.6, 0, -2.4]} />
      <Floodlight position={[3.8, 0, -2.4]} tilt={0.42} />
      <pointLight position={[-3.6, 2.5, -2.2]} color="#ffe9b8" intensity={2.5} distance={9} decay={2} />
      <DustMotes />

      {/* Mini 2 EVA Astronauts, movement, sample sites & lab analysis */}
      {evaActive && <EVAController {...({ internalLighting: false } as any)} />}
    </group>
  );
};
