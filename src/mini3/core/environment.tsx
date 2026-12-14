import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { M } from './materials';

/**
 * Builds a small procedural environment (lunar sky + sun + regolith bounce)
 * and assigns it to the module's shared materials.
 *
 * This is OPTIONAL and opt-in. If the host scene already has an
 * `scene.environment`, three.js applies it to these materials automatically
 * and this component should not be used. It exists for hosts that render
 * without an environment map, where metal would otherwise read as black.
 *
 * It never touches `scene.environment` - only the module's own materials.
 */
export function ProceduralEnvironment({ intensity = 0.75 }: { intensity?: number }) {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();

    const scene = new THREE.Scene();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(40, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          uTop: { value: new THREE.Color('#6f7d90') },
          uBottom: { value: new THREE.Color('#33322e') },
          uSun: { value: new THREE.Color('#fff3df') },
        },
        vertexShader: `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          varying vec3 vPos;
          uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uSun;
          void main() {
            vec3 d = normalize(vPos);
            vec3 c = mix(uBottom, uTop, smoothstep(-0.35, 0.75, d.y));
            float s = pow(max(dot(d, normalize(vec3(0.62, 0.52, -0.32))), 0.0), 22.0);
            c += uSun * s * 2.6;
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );
    scene.add(dome);

    const target = pmrem.fromScene(scene, 0.04);
    for (const mat of Object.values(M)) {
      mat.envMap = target.texture;
      mat.envMapIntensity = intensity;
      mat.needsUpdate = true;
    }

    return () => {
      for (const mat of Object.values(M)) {
        mat.envMap = null;
        mat.needsUpdate = true;
      }
      target.dispose();
      pmrem.dispose();
      dome.geometry.dispose();
      (dome.material as THREE.Material).dispose();
    };
  }, [gl, intensity]);

  return null;
}
