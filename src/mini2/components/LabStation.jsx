/**
 * Analysis station marker.
 *
 * Mini 3 owns the physical base hardware, so this component deliberately
 * draws only a gameplay marker: a landing ring, a holographic slot, a fill
 * bar for the running laboratory analysis and a readout label. Hosts that
 * already render the real hardware can switch it off with
 * `showLabMarker={false}`.
 */

import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { FloatingLabel } from './FloatingLabel.jsx';

export function LabStation({
  position = [0, 0, 0],
  label = 'ANALYSIS STATION',
  progressRef = null,
  busy = false,
  reducedMotion = false,
  onSelect,
}) {
  const ring = useRef();
  const slot = useRef();
  const bar = useRef();

  const ringMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#4E7FBF',
        transparent: true,
        opacity: 0.6,
        toneMapped: false,
      }),
    []
  );

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (ring.current) ring.current.rotation.z = reducedMotion ? 0 : -t * 0.18;
    if (slot.current) {
      slot.current.position.y = 1.05 + (reducedMotion ? 0 : Math.sin(t * 1.1) * 0.04);
      slot.current.rotation.y = reducedMotion ? 0.5 : t * 0.5;
    }
    if (bar.current) {
      const p = progressRef && progressRef.current != null ? progressRef.current : 0;
      bar.current.scale.x = Math.max(0.001, p);
      bar.current.visible = p > 0.001;
    }
  });

  return (
    <group position={position} name="lab-station">
      <mesh
        ref={ring}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.015, 0]}
        onClick={onSelect ? (e) => { e.stopPropagation(); if (e.delta > 6) return; onSelect(); } : undefined}
      >
        <torusGeometry args={[1.15, 0.03, 8, 44]} />
        <primitive object={ringMaterial} attach="material" />
      </mesh>

      <mesh ref={slot} position={[0, 1.05, 0]}>
        <octahedronGeometry args={[0.12, 0]} />
        <meshBasicMaterial color="#4E7FBF" transparent opacity={0.85} toneMapped={false} />
      </mesh>

      <mesh position={[0, 0.52, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 1.0, 6]} />
        <meshBasicMaterial color="#4E7FBF" transparent opacity={0.35} toneMapped={false} />
      </mesh>

      {/* laboratory progress bar */}
      <group position={[0, 1.32, 0]}>
        <mesh>
          <planeGeometry args={[1.1, 0.06]} />
          <meshBasicMaterial color="#1B2430" transparent opacity={0.8} toneMapped={false} />
        </mesh>
        <mesh ref={bar} position={[0, 0, 0.01]} scale={[0.001, 1, 1]}>
          <planeGeometry args={[1.06, 0.035]} />
          <meshBasicMaterial color="#D89A3C" transparent opacity={0.95} toneMapped={false} />
        </mesh>
      </group>

      <FloatingLabel
        title={label}
        lines={busy ? ['ANALYSIS IN PROGRESS'] : ['DELIVER CORE HERE']}
        tone={busy ? 'amber' : 'blue'}
        position={[0, 2.05, 0]}
        scale={0.5}
      />
    </group>
  );
}

export default LabStation;
