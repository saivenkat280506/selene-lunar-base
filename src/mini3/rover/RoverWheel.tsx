import { useMemo } from 'react';
import * as THREE from 'three';
import { M } from '../core/materials';
import { grouserSet, tyreCarcass, wheelHub } from '../core/geometries';

export interface RoverWheelProps {
  /** Wheel centre in rover-local space. */
  position: [number, number, number];
  radius?: number;
  width?: number;
  /** Accumulated spin about the axle, radians. */
  spin?: number;
  /** Grouser count. */
  grousers?: number;
  /**
   * Receives the spinning group so a host can rotate it imperatively
   * without re-rendering every frame.
   */
  onSpinGroup?: (group: THREE.Group | null) => void;
}

/**
 * One rover wheel: lathed tyre carcass, chevron grouser band, machined hub.
 *
 * The wheel spins about its local Z axis, which is the lateral axis of the
 * rover (forward is +X), so rolling forward means a negative rotation.
 */
export function RoverWheel({
  position,
  radius = 0.43,
  width = 0.3,
  spin = 0,
  grousers = 28,
  onSpinGroup,
}: RoverWheelProps) {
  const tyre = useMemo(() => tyreCarcass(radius, width / 2, radius * 0.7), [radius, width]);
  const tread = useMemo(
    () => grouserSet(radius + 0.012, width, 0.112, 0.034, grousers, 0.62),
    [radius, width, grousers],
  );
  const hub = useMemo(() => wheelHub(radius * 0.7, width / 2, 6), [radius, width]);

  return (
    <group position={position}>
      <group ref={onSpinGroup} rotation={[0, 0, spin]}>
        <mesh geometry={tyre} material={M.rubber} castShadow receiveShadow />
        <mesh geometry={tread} material={M.tread} castShadow />
        <mesh geometry={hub} material={M.steel} castShadow />
      </group>
    </group>
  );
}
