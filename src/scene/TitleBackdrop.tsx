import React, { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Slow hero camera for the title screen. It frames the landed outpost to the
 * right of the title card and the descent vehicle to the left, with Earth in
 * the upper-right sky, and drifts just enough to feel alive.
 */
export const TitleBackdrop: React.FC = () => {
  const target = useMemo(() => new THREE.Vector3(-12, 2.2, -7), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const angle = 0.6 + Math.sin(t * 0.06) * 0.06;
    const radius = 24;
    state.camera.position.set(
      Math.sin(angle) * radius,
      5.4 + Math.sin(t * 0.09) * 0.25,
      Math.cos(angle) * radius - 2
    );
    state.camera.lookAt(target);
  });

  return null;
};

export default TitleBackdrop;
