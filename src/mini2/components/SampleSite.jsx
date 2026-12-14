/**
 * Marked sample site.
 *
 * The marker is a gameplay affordance, not base hardware: a low ground ring,
 * a floating survey diamond and a label sprite that carries the site code and
 * its geological hint. It pulses the first time the crew gets close enough to
 * discover it.
 */

import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { FloatingLabel } from './FloatingLabel.jsx';

const RING_COLOR = '#D89A3C';

export function SampleSite({
  site,
  index = 0,
  discovered = false,
  onSelect,
  reducedMotion = false,
}) {
  const group = useRef();
  const ring = useRef();
  const diamond = useRef();
  const wave = useRef();

  const ringMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: RING_COLOR,
        transparent: true,
        opacity: 0.75,
        toneMapped: false,
      }),
    []
  );
  const waveMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: RING_COLOR,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    []
  );
  const diamondMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: RING_COLOR,
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
      }),
    []
  );

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (ring.current) ring.current.rotation.z = reducedMotion ? 0 : t * 0.25 + index;
    if (diamond.current) {
      diamond.current.rotation.y = reducedMotion ? 0.6 : t * 0.9 + index;
      diamond.current.position.y = 0.82 + (reducedMotion ? 0 : Math.sin(t * 1.3 + index) * 0.05);
    }
    if (wave.current) {
      // the quest mutates site.pulse in place so the discovery wave animates
      // without re-rendering React every frame
      const p = site.pulse || 0;
      wave.current.visible = p > 0.01;
      if (p > 0.01) {
        const s = 1 + (1 - p) * 3.4;
        wave.current.scale.set(s, s, s);
        waveMaterial.opacity = p * 0.55;
      }
    }
  });

  const code = 'SITE ' + String(index + 1).padStart(2, '0');

  return (
    <group ref={group} position={site.position} name={'site:' + site.id}>
      {/* ground ring */}
      <mesh
        ref={ring}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.015, 0]}
        onClick={onSelect ? (e) => { e.stopPropagation(); if (e.delta > 6) return; onSelect(site); } : undefined}
        onPointerOver={onSelect ? (e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; } : undefined}
        onPointerOut={onSelect ? () => { document.body.style.cursor = 'auto'; } : undefined}
      >
        <torusGeometry args={[0.82, 0.028, 8, 40]} />
        <primitive object={ringMaterial} attach="material" />
      </mesh>

      {/* discovery wave */}
      <mesh ref={wave} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.78, 0.86, 48]} />
        <primitive object={waveMaterial} attach="material" />
      </mesh>

      {/* survey diamond */}
      <mesh ref={diamond} position={[0, 0.82, 0]}>
        <octahedronGeometry args={[0.11, 0]} />
        <primitive object={diamondMaterial} attach="material" />
      </mesh>

      {/* survey stake */}
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.78, 6]} />
        <meshBasicMaterial color={RING_COLOR} transparent opacity={0.5} toneMapped={false} />
      </mesh>

      {discovered ? (
        <FloatingLabel
          title={code + ' - ' + site.label}
          lines={[site.hint]}
          tone="amber"
          position={[0, 2.0, 0]}
          scale={0.4}
        />
      ) : null}
    </group>
  );
}

export default SampleSite;
