/**
 * Footprint trail.
 *
 * A single instanced quad mesh records every footfall so the crew leaves a
 * readable trail across the regolith. The buffer is a fixed size FIFO, which
 * keeps the cost at a single draw call.
 *
 * The imperative handle exposes:
 *   add({ position, yaw, foot }) - record one print
 *   clear()                     - wipe the trail
 */

import { forwardRef, useRef, useMemo, useEffect, useImperativeHandle } from 'react';
import * as THREE from 'three';
import { bootPrintTexture } from '../geom/textures.js';

const MAX_PRINTS = 260;

export const FootprintTrail = forwardRef(function FootprintTrail({ max = MAX_PRINTS }, ref) {
  const mesh = useRef();
  const count = useRef(0);
  const cursor = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const texture = useMemo(() => bootPrintTexture(), []);
  const geometry = useMemo(() => new THREE.PlaneGeometry(0.17, 0.25), []);

  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    [texture]
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  useImperativeHandle(
    ref,
    () => ({
      /** @param {{position:THREE.Vector3, yaw:number, foot:string}} print */
      add(print) {
        const instanced = mesh.current;
        if (!instanced) return;
        const index = cursor.current;
        dummy.position.set(print.position.x, print.position.y + 0.008, print.position.z);
        dummy.rotation.set(-Math.PI / 2, 0, -print.yaw + (print.foot === 'left' ? 0.14 : -0.14));
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        instanced.setMatrixAt(index, dummy.matrix);
        cursor.current = (index + 1) % max;
        count.current = Math.min(count.current + 1, max);
        instanced.count = count.current;
        instanced.instanceMatrix.needsUpdate = true;
      },
      clear() {
        count.current = 0;
        cursor.current = 0;
        if (mesh.current) mesh.current.count = 0;
      },
      get count() {
        return count.current;
      },
    }),
    [max, dummy]
  );

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, max]}
      frustumCulled={false}
      renderOrder={2}
      count={0}
    />
  );
});

export default FootprintTrail;
