import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createEarthTexture, createGlowTexture } from '../story/cinematicTextures';

export interface DistantEarthProps {
  position: [number, number, number];
  radius?: number;
}

/**
 * Textured Earth hanging in the lunar sky, with a soft atmospheric halo and
 * a very slow rotation so the planet feels alive without drawing attention.
 */
export const DistantEarth: React.FC<DistantEarthProps> = ({
  position,
  radius = 5.5,
}) => {
  const spinRef = useRef<THREE.Group>(null);
  const earthTex = useMemo(() => createEarthTexture(), []);
  const halo = useMemo(() => createGlowTexture('225,240,255', '70,135,220'), []);

  useEffect(() => {
    return () => {
      earthTex.dispose();
      halo.dispose();
    };
  }, [earthTex, halo]);

  useFrame((_state, dt) => {
    if (spinRef.current) spinRef.current.rotation.y += dt * 0.006;
  });

  return (
    <group position={position}>
      <group ref={spinRef}>
        <mesh rotation={[0.15, -1.5, 0.02]}>
          <sphereGeometry args={[radius, 64, 64]} />
          <meshStandardMaterial map={earthTex} roughness={0.7} metalness={0.02} />
        </mesh>
      </group>
      <sprite scale={[radius * 2.9, radius * 2.9, 1]}>
        <spriteMaterial
          map={halo}
          color="#4b93e6"
          transparent
          opacity={0.5}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
    </group>
  );
};

export default DistantEarth;
