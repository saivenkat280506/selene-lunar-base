/**
 * In-world floating label.
 *
 * Labels are rendered as sprites with a procedurally painted canvas texture so
 * they live inside the 3D scene and never collide with the HUD owned by
 * Mini 4. Everything is readable without any DOM overlay.
 */

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { labelTexture } from '../geom/textures.js';

export function FloatingLabel({
  title,
  lines = [],
  tone = 'neutral',
  position = [0, 0, 0],
  scale = 1.15,
  opacity = 1,
  bob = true,
  renderOrder = 12,
}) {
  const spec = useMemo(() => ({ title, lines, tone }), [title, lines.join('|'), tone]);
  const texture = useMemo(() => labelTexture(spec), [spec]);
  const ref = useRef();
  const offset = useRef(0);

  useFrame((state, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    if (bob) {
      offset.current += dt * 0.9;
      mesh.position.y = position[1] + Math.sin(offset.current) * 0.045;
    }
  });

  const aspect = lines && lines.length ? 2 : 3.2;

  return (
    <sprite ref={ref} position={position} scale={[scale * aspect, scale, 1]} renderOrder={renderOrder}>
      <spriteMaterial
        map={texture}
        transparent
        depthTest
        depthWrite={false}
        opacity={opacity}
        toneMapped={false}
      />
    </sprite>
  );
}

export default FloatingLabel;
