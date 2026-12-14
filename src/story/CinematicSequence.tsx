import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createEarthTexture,
  createMoonTextures,
  createRegolithTextures,
  createGlowTexture,
} from './cinematicTextures';

export interface CinematicSequenceProps {
  /** Duration of the full cinematic in seconds. */
  duration?: number;
  /** Runs the clock while true (the intro overlay is dismissed). */
  active?: boolean;
  /** Called once when the sequence finishes naturally. */
  onComplete?: () => void;
  /** Throttled progress report for the HUD rail. */
  onProgress?: (progress: number, title: string, skippable: boolean) => void;
}

const easeInOutCubic = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

const SHOT_1_END = 4.2;
const SHOT_2_END = 8.2;

const BOULDERS: Array<[number, number, number, number, number]> = [
  [5.2, -2.32, -5.4, 0.75, 0.4],
  [-6.4, -2.38, -8.5, 1.15, 1.2],
  [9.8, -2.4, 3.8, 0.6, 2.4],
  [-10.5, -2.28, -1.6, 0.95, 3.1],
  [12.4, -2.36, -13.2, 1.35, 0.9],
  [-13.8, -2.34, -19.0, 0.85, 1.8],
  [4.0, -2.4, 9.2, 0.45, 2.9],
  [-4.2, -2.4, 8.4, 0.5, 0.2],
];

/**
 * Directed 3-shot procedural 3D cinematic:
 *  - Shot 1 (0.0s - 4.2s): Earth launchpad, gantry retract, ignition & liftoff
 *  - Shot 2 (4.2s - 8.2s): Deep space transit from Earth to Moon
 *  - Shot 3 (8.2s - 13.0s): Lunar descent, retro-burn & touchdown
 */
export const CinematicSequence: React.FC<CinematicSequenceProps> = ({
  duration = 13,
  active = true,
  onComplete,
  onProgress,
}) => {
  const completedRef = useRef(false);
  const elapsedRef = useRef(0);
  const progressClock = useRef(0);

  const rocketRef = useRef<THREE.Group>(null);
  const landerRef = useRef<THREE.Group>(null);
  const gantryRef = useRef<THREE.Group>(null);
  const padGroupRef = useRef<THREE.Group>(null);
  const flameRef = useRef<THREE.Group>(null);
  const srbFlameRefs = useRef<Array<THREE.Group | null>>([]);
  const steamRef = useRef<THREE.Mesh>(null);
  const steamPuffsRef = useRef<THREE.Group>(null);
  const landerFlameRef = useRef<THREE.Group>(null);
  const earthRef = useRef<THREE.Group>(null);
  const moonRef = useRef<THREE.Group>(null);
  const skyEarthRef = useRef<THREE.Group>(null);
  const surfaceRef = useRef<THREE.Group>(null);
  const dustRef = useRef<THREE.Mesh>(null);
  const dustPuffsRef = useRef<THREE.Group>(null);
  const engineLightRef = useRef<THREE.PointLight>(null);
  const landerLightRef = useRef<THREE.PointLight>(null);

  const earthTex = useMemo(() => createEarthTexture(), []);
  const moonMaps = useMemo(() => createMoonTextures(), []);
  const surfaceMaps = useMemo(() => {
    const maps = createRegolithTextures();
    maps.map.repeat.set(9, 9);
    maps.bump.repeat.set(9, 9);
    return maps;
  }, []);
  const glowTex = useMemo(() => createGlowTexture(), []);
  const coolGlowTex = useMemo(() => createGlowTexture('225,240,255', '70,135,220'), []);

  useEffect(() => {
    return () => {
      earthTex.dispose();
      moonMaps.map.dispose();
      moonMaps.bump.dispose();
      surfaceMaps.map.dispose();
      surfaceMaps.bump.dispose();
      glowTex.dispose();
      coolGlowTex.dispose();
    };
  }, [earthTex, moonMaps, surfaceMaps, glowTex, coolGlowTex]);

  const stars = useMemo(() => {
    const count = 2600;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 95 + Math.random() * 190;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  const brightStars = useMemo(() => {
    const count = 260;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 140 + Math.random() * 80;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = Math.abs(r * Math.sin(phi) * Math.sin(theta));
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      stars.dispose();
      brightStars.dispose();
    };
  }, [stars, brightStars]);

  useFrame((_state, rawDt) => {
    if (!active || completedRef.current) return;
    const camera = _state.camera;
    const dt = Math.min(0.1, rawDt || 1 / 60);
    elapsedRef.current += dt;
    const t = Math.min(elapsedRef.current, duration);

    // HUD progress at ~12 Hz instead of every frame.
    progressClock.current += dt;
    if (progressClock.current >= 1 / 12 || t >= duration) {
      progressClock.current = 0;
      const progress = Math.min(1, t / duration);
      const title =
        t < 4.2
          ? 'Launchpad Ignition — Earth Liftoff'
          : t < 8.2
            ? 'Trans-Lunar Injection — Deep Space Transit'
            : 'Lunar Descent — Mare Tranquillitatis';
      onProgress?.(progress, title, true);
    }

    if (elapsedRef.current >= duration) {
      completedRef.current = true;
      onComplete?.();
    }

    // Shot 1: Earth Launchpad & Liftoff (0 -> 4.2s)
    if (t < SHOT_1_END) {
      const p = t / SHOT_1_END;
      const ignition = p > 0.16;
      const liftoffP = Math.max(0, (p - 0.24) / 0.76);
      const lift = Math.pow(liftoffP, 2.2) * 22;

      if (rocketRef.current) {
        rocketRef.current.visible = true;
        const vib = ignition && liftoffP < 0.35 ? Math.sin(t * 90) * 0.025 : 0;
        rocketRef.current.position.set(vib, -1.85 + lift, 0);
        rocketRef.current.rotation.set(0, t * 0.08, 0);
      }
      if (landerRef.current) landerRef.current.visible = false;
      if (surfaceRef.current) surfaceRef.current.visible = false;
      if (skyEarthRef.current) skyEarthRef.current.visible = false;
      if (padGroupRef.current) {
        padGroupRef.current.visible = true;
        padGroupRef.current.position.set(0, -2.5 - lift * 0.12, 0);
      }
      if (gantryRef.current) {
        const swing = easeInOutCubic(Math.min(1, p / 0.24));
        gantryRef.current.rotation.y = swing * 1.1;
      }
      if (flameRef.current) {
        flameRef.current.visible = ignition;
        const flicker = 0.88 + Math.sin(t * 54) * 0.14;
        // Plumes are anchored at the bell exits; ramp length up as the rocket
        // clears the pad so exhaust never punches through the pad surface.
        const ramp = Math.min(1, 0.12 + liftoffP * 2.2);
        const sy = 1.45 * ramp * flicker;
        flameRef.current.scale.set(1, sy, 1);
        srbFlameRefs.current.forEach((g) => {
          if (!g) return;
          g.visible = ignition;
          g.scale.set(1, sy, 1);
        });
      }
      if (engineLightRef.current) {
        engineLightRef.current.intensity = ignition ? 26 + Math.sin(t * 54) * 8 : 0;
      }
      if (steamRef.current) {
        steamRef.current.visible = ignition && liftoffP < 0.65;
        const sp = Math.min(1, (p - 0.16) / 0.45);
        steamRef.current.scale.set(1 + sp * 4.5, 0.35 + sp * 0.4, 1 + sp * 4.5);
        (steamRef.current.material as THREE.MeshStandardMaterial).opacity =
          Math.max(0, (1 - sp) * 0.55);
      }
      if (steamPuffsRef.current) {
        const sp = Math.min(1, Math.max(0, (p - 0.16) / 0.5));
        steamPuffsRef.current.visible = ignition && sp < 1;
        steamPuffsRef.current.scale.setScalar(0.35 + sp * 2.4);
        steamPuffsRef.current.children.forEach((child) => {
          const spr = child as THREE.Sprite;
          if (spr.material) {
            (spr.material as THREE.SpriteMaterial).opacity = 0.3 * (1 - sp) ** 1.4;
          }
        });
      }
      if (earthRef.current) {
        earthRef.current.visible = true;
        earthRef.current.position.set(-4, -31 - lift * 0.35, -14);
        earthRef.current.rotation.y = -1.5 + t * 0.02;
        earthRef.current.scale.setScalar(1);
      }
      if (moonRef.current) moonRef.current.visible = false;
      if (dustRef.current) dustRef.current.visible = false;
      if (dustPuffsRef.current) dustPuffsRef.current.visible = false;

      const shake = ignition && liftoffP < 0.4 ? Math.sin(t * 70) * 0.04 : 0;
      camera.position.set(8.2 - p * 2.4 + shake, 1.5 + lift * 0.62, 12.5 - p * 2.0);
      camera.lookAt(0, lift * 0.72 + 1.0, 0);
    }
    // Shot 2: Deep Space Transit (4.2s -> 8.2s)
    else if (t < SHOT_2_END) {
      const p = (t - SHOT_1_END) / (SHOT_2_END - SHOT_1_END);
      const ep = easeInOutCubic(p);
      if (padGroupRef.current) padGroupRef.current.visible = false;
      if (steamRef.current) steamRef.current.visible = false;
      if (steamPuffsRef.current) steamPuffsRef.current.visible = false;
      if (landerRef.current) landerRef.current.visible = false;
      if (surfaceRef.current) surfaceRef.current.visible = false;
      if (skyEarthRef.current) skyEarthRef.current.visible = false;

      if (rocketRef.current) {
        rocketRef.current.visible = true;
        rocketRef.current.position.set(-4.8 + ep * 9.6, 0.35 * Math.sin(p * Math.PI), 0);
        rocketRef.current.rotation.set(0, 0, -Math.PI / 2 + 0.1);
      }
      if (flameRef.current) {
        flameRef.current.visible = true;
        const flicker = 0.85 + Math.cos(t * 58) * 0.16;
        flameRef.current.scale.set(0.75, 1.0 * flicker, 0.75);
        srbFlameRefs.current.forEach((g) => {
          if (!g) return;
          g.visible = true;
          g.scale.set(0.75, 1.0 * flicker, 0.75);
        });
      }
      if (engineLightRef.current) {
        engineLightRef.current.intensity = 8 + Math.cos(t * 58) * 3;
      }
      if (earthRef.current) {
        earthRef.current.visible = true;
        earthRef.current.position.set(-24 - ep * 18, -6, -28);
        earthRef.current.rotation.y = -1.5 + t * 0.02;
        earthRef.current.scale.setScalar(Math.max(0.2, 0.55 - ep * 0.34));
      }
      if (moonRef.current) {
        moonRef.current.visible = true;
        moonRef.current.position.set(26 - ep * 8, 4, -48 + ep * 4);
        moonRef.current.rotation.y = -0.5 + t * 0.02;
        moonRef.current.scale.setScalar(0.3 + ep * 0.18);
      }
      if (dustRef.current) dustRef.current.visible = false;
      if (dustPuffsRef.current) dustPuffsRef.current.visible = false;

      camera.position.set(-1 + ep * 2, 2.8, 11.5 - ep * 1.5);
      camera.lookAt(-2.5 + ep * 5.5, 0, 0);
    }
    // Shot 3: Lunar Descent & Touchdown (8.2s -> 13.0s)
    else {
      const p = (t - SHOT_2_END) / Math.max(0.001, duration - SHOT_2_END);
      // Smoothstep altitude profile: zero vertical speed at touchdown.
      const alt = Math.max(0, 14 * (1 - (3 * p * p - 2 * p * p * p)));
      if (rocketRef.current) rocketRef.current.visible = false;
      if (padGroupRef.current) padGroupRef.current.visible = false;
      if (steamRef.current) steamRef.current.visible = false;
      if (steamPuffsRef.current) steamPuffsRef.current.visible = false;
      if (earthRef.current) earthRef.current.visible = false;
      if (moonRef.current) moonRef.current.visible = false;
      if (surfaceRef.current) surfaceRef.current.visible = true;
      if (skyEarthRef.current) skyEarthRef.current.visible = true;

      if (landerRef.current) {
        landerRef.current.visible = true;
        landerRef.current.position.set(0, alt - 1.55, 0);
        landerRef.current.rotation.set(0, (1 - easeInOutCubic(p)) * 0.35, 0);
      }
      if (landerFlameRef.current) {
        const firing = alt > 0.03;
        landerFlameRef.current.visible = firing;
        const f = firing ? 0.9 + Math.sin(t * 48) * 0.16 : 0.01;
        landerFlameRef.current.scale.set(0.9, f, 0.9);
      }
      if (landerLightRef.current) {
        landerLightRef.current.intensity = alt > 0.03 ? 12 + Math.sin(t * 48) * 4 : 0;
      }
      // Dust starts when the exhaust wash reaches the surface (alt < ~1.5 m).
      if (dustRef.current) {
        const showDust = alt < 1.5;
        dustRef.current.visible = showDust;
        const dp = THREE.MathUtils.clamp(1 - alt / 1.5, 0, 1);
        dustRef.current.scale.set(1 + dp * 6.5, 0.2 + dp * 0.4, 1 + dp * 6.5);
        (dustRef.current.material as THREE.MeshStandardMaterial).opacity =
          (1 - dp * 0.7) * 0.5;
      }
      if (dustPuffsRef.current) {
        const showDust = alt < 1.8;
        dustPuffsRef.current.visible = showDust;
        const dp = THREE.MathUtils.clamp(1 - alt / 1.8, 0, 1);
        dustPuffsRef.current.scale.setScalar(0.4 + dp * 2.6);
        dustPuffsRef.current.children.forEach((child, i) => {
          const spr = child as THREE.Sprite;
          if (spr.material) {
            (spr.material as THREE.SpriteMaterial).opacity =
              (0.24 - i * 0.008) * Math.max(0, 1 - dp * 0.5);
          }
        });
      }

      camera.position.set(7.8 - p * 1.8, 2.0 + alt * 0.52, 10.5);
      camera.lookAt(0, alt * 0.55 - 0.3, 0);
    }
  });

  return (
    <group>
      <color attach="background" args={['#020409']} />
      <ambientLight intensity={0.18} />
      <directionalLight
        position={[32, 20, 24]}
        intensity={2.8}
        color="#fffdf6"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0008}
      />
      <directionalLight position={[-18, -6, -20]} intensity={0.42} color="#4d79b3" />

      {/* Starfield — two layers for depth */}
      <points geometry={stars}>
        <pointsMaterial color="#dfe8ff" size={0.3} sizeAttenuation transparent opacity={0.9} />
      </points>
      <points geometry={brightStars}>
        <pointsMaterial color="#ffffff" size={0.55} sizeAttenuation />
      </points>

      {/* Textured Earth with atmospheric halo (shots 1-2) */}
      <group ref={earthRef} position={[-4, -31, -14]}>
        {/* tip the pole away from camera so the visible limb shows oceans and continents */}
        <group rotation={[0.18, 0, 0.06]}>
          <mesh>
            <sphereGeometry args={[24, 96, 96]} />
            <meshStandardMaterial map={earthTex} roughness={0.7} metalness={0.02} />
          </mesh>
        </group>
        <sprite scale={[64, 64, 1]}>
          <spriteMaterial
            map={coolGlowTex}
            color="#4b93e6"
            transparent
            opacity={0.5}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      </group>

      {/* Earth hanging above the lunar horizon (shot 3) */}
      <group ref={skyEarthRef} position={[-56, 30, -128]} visible={false}>
        <mesh rotation={[0.12, -1.53, 0.04]}>
          <sphereGeometry args={[4.4, 48, 48]} />
          <meshStandardMaterial map={earthTex} roughness={0.72} metalness={0.02} />
        </mesh>
        <sprite scale={[12.5, 12.5, 1]}>
          <spriteMaterial
            map={coolGlowTex}
            color="#5aa4f0"
            transparent
            opacity={0.55}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      </group>

      {/* Textured cratered Moon (shot 2) */}
      <group ref={moonRef} position={[0, -29.5, 0]} visible={false}>
        <mesh>
          <sphereGeometry args={[26, 96, 96]} />
          <meshStandardMaterial
            map={moonMaps.map}
            bumpMap={moonMaps.bump}
            bumpScale={0.25}
            roughness={0.98}
            metalness={0.0}
            color="#f0ece4"
            emissive="#1d1a15"
            emissiveIntensity={0.5}
          />
        </mesh>
      </group>

      {/* ---------------- lunar landing plain (shot 3) ---------------- */}
      <group ref={surfaceRef} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.58, 0]} receiveShadow>
          <planeGeometry args={[700, 700]} />
          <meshStandardMaterial
            map={surfaceMaps.map}
            bumpMap={surfaceMaps.bump}
            bumpScale={0.2}
            color="#d6d8da"
            roughness={0.98}
            metalness={0.005}
          />
        </mesh>
        {/* painted touchdown zone */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.555, 0]}>
          <ringGeometry args={[2.65, 2.78, 64]} />
          <meshBasicMaterial color="#d89a3c" transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.556, 0]}>
          <ringGeometry args={[4.6, 4.66, 64]} />
          <meshBasicMaterial color="#cfc9bc" transparent opacity={0.22} side={THREE.DoubleSide} />
        </mesh>

        {/* shallow crater to the east of the site */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[11, -2.565, -17]}>
          <circleGeometry args={[7.4, 48]} />
          <meshStandardMaterial color="#6b675f" roughness={1} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[11, -2.555, -17]}>
          <ringGeometry args={[7.4, 9.2, 48]} />
          <meshStandardMaterial color="#9a958a" roughness={1} side={THREE.DoubleSide} />
        </mesh>

        {/* boulders thrown out around the site */}
        {BOULDERS.map(([x, y, z, s, rot], i) => (
          <mesh
            key={i}
            position={[x, y, z]}
            rotation={[0.35 + (i % 3) * 0.2, rot, 0.18 + (i % 4) * 0.12]}
            scale={[s * (0.86 + (i % 3) * 0.12), s * 0.58, s * 0.78]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? '#6e6a61' : '#7a766c'}
              roughness={0.97}
              metalness={0.02}
              flatShading
            />
          </mesh>
        ))}
      </group>

      {/* Launch pad steam ring */}
      <mesh
        ref={steamRef}
        position={[0, -2.35, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.9, 2.8, 36]} />
        <meshStandardMaterial
          color="#dce4f0"
          transparent
          opacity={0.45}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* billowing steam puffs */}
      <group ref={steamPuffsRef} position={[0, -2.1, 0]} visible={false}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <sprite
              key={i}
              position={[Math.cos(a) * 2.6, 0.4 + (i % 3) * 0.35, Math.sin(a) * 2.6]}
              scale={[3.4, 3.4, 1]}
            >
              <spriteMaterial
                map={glowTex}
                color="#c9d3e0"
                transparent
                opacity={0.26}
                depthWrite={false}
              />
            </sprite>
          );
        })}
      </group>

      {/* Landing dust ring + billows */}
      <mesh
        ref={dustRef}
        position={[0, -2.54, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.8, 2.5, 48]} />
        <meshStandardMaterial
          color="#c3bbac"
          transparent
          opacity={0.4}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <group ref={dustPuffsRef} position={[0, -2.2, 0]} visible={false}>
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2 + 0.3;
          return (
            <sprite
              key={i}
              position={[Math.cos(a) * (2.4 + (i % 4) * 0.5), 0.25 + (i % 3) * 0.4, Math.sin(a) * (2.4 + (i % 4) * 0.5)]}
              scale={[2.8, 2.8, 1]}
            >
              <spriteMaterial
                map={glowTex}
                color="#b9b1a3"
                transparent
                opacity={0.22}
                depthWrite={false}
              />
            </sprite>
          );
        })}
      </group>

      {/* Launch Pad & Truss Tower */}
      <group ref={padGroupRef} position={[0, -2.5, 0]}>
        <mesh position={[0, -0.25, 0]} receiveShadow>
          <cylinderGeometry args={[4.2, 4.8, 0.5, 8]} />
          <meshStandardMaterial color="#3c4048" roughness={0.85} metalness={0.2} />
        </mesh>
        {/* flame trench scorch mark under the bells */}
        <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.7, 32]} />
          <meshBasicMaterial color="#101216" transparent opacity={0.75} />
        </mesh>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.0, 3.16, 48]} />
          <meshBasicMaterial color="#d5a24a" transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          return (
            <mesh key={i} position={[Math.cos(a) * 3.5, 0.35, Math.sin(a) * 3.5]}>
              <cylinderGeometry args={[0.07, 0.09, 0.7, 8]} />
              <meshStandardMaterial
                color="#d8a03c"
                emissive="#d8a03c"
                emissiveIntensity={0.35}
                roughness={0.5}
              />
            </mesh>
          );
        })}
        {/* Lattice tower */}
        <group position={[-2.35, 0, 0]}>
          {[
            [-0.35, -0.35],
            [0.35, -0.35],
            [-0.35, 0.35],
            [0.35, 0.35],
          ].map(([cx, cz], i) => (
            <mesh key={i} position={[cx, 3.1, cz]}>
              <cylinderGeometry args={[0.055, 0.065, 6.2, 8]} />
              <meshStandardMaterial color="#515864" roughness={0.5} metalness={0.75} />
            </mesh>
          ))}
          {[1.0, 2.2, 3.4, 4.6, 5.8].map((y, i) => (
            <mesh key={i} position={[0, y, 0]}>
              <boxGeometry args={[0.82, 0.09, 0.82]} />
              <meshStandardMaterial color="#404650" roughness={0.55} metalness={0.7} />
            </mesh>
          ))}
          {/* Retracting crew access arm (tip stops at the hull surface) */}
          <group ref={gantryRef} position={[0.38, 4.35, 0]}>
            <mesh position={[0.71, 0, 0]}>
              <boxGeometry args={[1.42, 0.22, 0.28]} />
              <meshStandardMaterial color="#d48932" roughness={0.4} metalness={0.55} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Multi-stage Artemis-style Rocket */}
      <group ref={rocketRef} position={[0, -1.85, 0]}>
        {/* Core cryogenic stage */}
        <mesh position={[0, 1.5, 0]} castShadow>
          <cylinderGeometry args={[0.5, 0.58, 3.4, 28]} />
          <meshStandardMaterial color="#c9722c" roughness={0.55} metalness={0.25} />
        </mesh>
        {/* Cryogenic frost band low on the core */}
        <mesh position={[0, 0.32, 0]}>
          <cylinderGeometry args={[0.562, 0.578, 0.55, 28]} />
          <meshStandardMaterial color="#dde5ee" roughness={0.65} metalness={0.08} />
        </mesh>
        {/* Black interstage ring below the upper stage */}
        <mesh position={[0, 3.24, 0]}>
          <cylinderGeometry args={[0.505, 0.515, 0.18, 28]} />
          <meshStandardMaterial color="#22262e" roughness={0.5} metalness={0.5} />
        </mesh>
        {/* Upper stage */}
        <mesh position={[0, 3.55, 0]} castShadow>
          <cylinderGeometry args={[0.48, 0.5, 0.9, 28]} />
          <meshStandardMaterial color="#edf1f7" roughness={0.32} metalness={0.35} />
        </mesh>
        {/* Crew capsule & fairing */}
        <mesh position={[0, 4.45, 0]} castShadow>
          <coneGeometry args={[0.48, 1.05, 28]} />
          <meshStandardMaterial color="#f2f5fa" roughness={0.25} metalness={0.4} />
        </mesh>
        {/* Launch abort spire */}
        <mesh position={[0, 5.15, 0]}>
          <cylinderGeometry args={[0.03, 0.06, 0.55, 12]} />
          <meshStandardMaterial color="#dfe4ec" roughness={0.3} metalness={0.5} />
        </mesh>
        {/* Twin Solid Rocket Boosters (bodies sized to the core, with bells) */}
        {[-0.78, 0.78].map((x, idx) => (
          <group key={idx} position={[x, 0.95, 0]}>
            <mesh position={[0, 0.2, 0]} castShadow>
              <cylinderGeometry args={[0.21, 0.23, 3.0, 20]} />
              <meshStandardMaterial color="#e6ebf2" roughness={0.35} metalness={0.3} />
            </mesh>
            <mesh position={[0, 1.95, 0]} castShadow>
              <coneGeometry args={[0.21, 0.5, 20]} />
              <meshStandardMaterial color="#d9872b" roughness={0.35} metalness={0.4} />
            </mesh>
            {/* SRB nozzle bell, exit plane aligned with the core bells */}
            <mesh position={[0, -1.45, 0]}>
              <cylinderGeometry args={[0.09, 0.19, 0.35, 14]} />
              <meshStandardMaterial color="#2a2f3a" roughness={0.38} metalness={0.85} />
            </mesh>
            {/* Attachment strut */}
            <mesh position={[x > 0 ? -0.26 : 0.26, 0.85, 0]}>
              <boxGeometry args={[0.3, 0.12, 0.14]} />
              <meshStandardMaterial color="#3c424d" roughness={0.5} metalness={0.7} />
            </mesh>
            {/* SRB plume, anchored at the nozzle exit (rocket-local y=-0.68) */}
            <group
              ref={(el) => { srbFlameRefs.current[idx] = el; }}
              position={[0, -1.63, 0]}
              visible={false}
            >
              <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.95, 0]}>
                <coneGeometry args={[0.34, 1.9, 18, 1, true]} />
                <meshBasicMaterial
                  color="#ff7a26"
                  transparent
                  opacity={0.55}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.71, 0]} scale={[0.55, 0.75, 0.55]}>
                <coneGeometry args={[0.34, 1.9, 18, 1, true]} />
                <meshBasicMaterial
                  color="#ffce8a"
                  transparent
                  opacity={0.85}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          </group>
        ))}
        {/* Engine bells */}
        {[
          [-0.18, 0],
          [0.18, 0],
          [0, -0.18],
          [0, 0.18],
        ].map(([ex, ez], idx) => (
          <mesh key={idx} position={[ex, -0.45, ez]}>
            <cylinderGeometry args={[0.09, 0.16, 0.4, 16]} />
            <meshStandardMaterial color="#2a2f3a" roughness={0.38} metalness={0.85} />
          </mesh>
        ))}
        {/* Additive exhaust plume, anchored at the bell-exit plane (y=-0.65):
            each cone has its base at the group origin so group scaling grows
            the plume out of the nozzle instead of detaching it. */}
        <group ref={flameRef} position={[0, -0.65, 0]}>
          <mesh rotation={[Math.PI, 0, 0]} position={[0, -1.25, 0]}>
            <coneGeometry args={[0.52, 2.5, 24, 1, true]} />
            <meshBasicMaterial
              color="#ff5a12"
              transparent
              opacity={0.55}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh rotation={[Math.PI, 0, 0]} position={[0, -1.0, 0]} scale={[0.62, 0.8, 0.62]}>
            <coneGeometry args={[0.52, 2.5, 24, 1, true]} />
            <meshBasicMaterial
              color="#ffb15a"
              transparent
              opacity={0.8}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.625, 0]} scale={[0.3, 0.5, 0.3]}>
            <coneGeometry args={[0.52, 2.5, 20, 1, true]} />
            <meshBasicMaterial
              color="#fff8e8"
              transparent
              opacity={0.95}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <sprite position={[0, -0.2, 0]} scale={[1.5, 1.5, 1]}>
            <spriteMaterial
              map={glowTex}
              color="#ffb066"
              transparent
              opacity={0.85}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        </group>
        <pointLight
          ref={engineLightRef}
          position={[0, -1.9, 0]}
          color="#ff9d46"
          intensity={0}
          distance={18}
          decay={2}
        />
      </group>

      {/* Lunar Descent Lander (Shot 3) */}
      <group ref={landerRef} position={[0, 10, 0]} visible={false}>
        {/* Descent stage (gold Kapton foil) */}
        <mesh position={[0, 0.42, 0]} castShadow>
          <cylinderGeometry args={[0.98, 1.08, 0.88, 8]} />
          <meshStandardMaterial color="#d49b35" roughness={0.3} metalness={0.84} />
        </mesh>
        {/* Ascent crew cabin */}
        <mesh position={[0, 1.32, 0]} castShadow>
          <cylinderGeometry args={[0.68, 0.84, 0.96, 12]} />
          <meshStandardMaterial color="#e6ebf2" roughness={0.35} metalness={0.35} />
        </mesh>
        {/* Crew windows */}
        <mesh position={[0, 1.45, 0.72]} rotation={[-0.15, 0, 0]}>
          <boxGeometry args={[0.46, 0.22, 0.08]} />
          <meshStandardMaterial
            color="#111824"
            roughness={0.1}
            metalness={0.9}
            emissive="#1e3248"
            emissiveIntensity={0.35}
          />
        </mesh>
        {/* 4 Landing legs */}
        {[Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].map(
          (ang, i) => (
            <group key={i} rotation={[0, ang, 0]}>
              <mesh position={[1.18, -0.32, 0]} rotation={[0, 0, -0.46]} castShadow>
                <cylinderGeometry args={[0.045, 0.055, 1.4, 10]} />
                <meshStandardMaterial color="#9aa3b0" roughness={0.38} metalness={0.78} />
              </mesh>
              <mesh position={[1.5, -0.95, 0]} castShadow>
                <cylinderGeometry args={[0.24, 0.28, 0.08, 16]} />
                <meshStandardMaterial color="#3b424d" roughness={0.6} metalness={0.65} />
              </mesh>
            </group>
          )
        )}
        {/* Central descent bell + retro-thruster plume anchored at its exit */}
        <mesh position={[0, -0.13, 0]}>
          <cylinderGeometry args={[0.12, 0.24, 0.22, 14]} />
          <meshStandardMaterial color="#2a2f3a" roughness={0.38} metalness={0.85} />
        </mesh>
        <group ref={landerFlameRef} position={[0, -0.24, 0]}>
          <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.95, 0]}>
            <coneGeometry args={[0.42, 1.9, 20, 1, true]} />
            <meshBasicMaterial
              color="#ff6a1a"
              transparent
              opacity={0.55}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.7125, 0]} scale={[0.55, 0.75, 0.55]}>
            <coneGeometry args={[0.42, 1.9, 20, 1, true]} />
            <meshBasicMaterial
              color="#ffd39a"
              transparent
              opacity={0.9}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.418, 0]} scale={[0.26, 0.44, 0.26]}>
            <coneGeometry args={[0.42, 1.9, 16, 1, true]} />
            <meshBasicMaterial
              color="#fffaf0"
              transparent
              opacity={0.95}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          <sprite position={[0, -0.18, 0]} scale={[1.2, 1.2, 1]}>
            <spriteMaterial
              map={glowTex}
              color="#ffc27a"
              transparent
              opacity={0.8}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        </group>
        <pointLight
          ref={landerLightRef}
          position={[0, -1.1, 0]}
          color="#ffb066"
          intensity={0}
          distance={14}
          decay={2}
        />
      </group>
    </group>
  );
};
