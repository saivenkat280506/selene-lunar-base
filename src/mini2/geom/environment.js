/**
 * Procedural lunar environment map.
 *
 * A tiny shader sphere is rendered into a PMREM cube so the polished visor,
 * metal fittings and suit fabric pick up a physically plausible lunar light
 * field: a hard sun, black sky, warm regolith bounce from below and a cool
 * earthshine patch. No HDR file is downloaded.
 */

import * as THREE from 'three';

const VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 uSun;
  uniform vec3 uEarth;

  void main() {
    vec3 d = normalize(vDir);

    float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 sky = mix(vec3(0.086, 0.078, 0.068), vec3(0.012, 0.016, 0.028), smoothstep(0.42, 0.72, h));

    float sun = max(dot(d, normalize(uSun)), 0.0);
    float disc = pow(sun, 2200.0) * 42.0;
    float halo = pow(sun, 26.0) * 0.30;
    vec3 sunLight = vec3(1.0, 0.97, 0.92) * (disc + halo);

    float earth = pow(max(dot(d, normalize(uEarth)), 0.0), 42.0);
    vec3 earthLight = vec3(0.16, 0.30, 0.62) * earth * 0.55;

    vec3 col = sky + sunLight + earthLight;

    float horizon = exp(-pow(d.y * 5.5, 2.0));
    col += vec3(0.10, 0.09, 0.075) * horizon * 0.9;

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Build a PMREM environment texture for the lunar surface.
 * @param {THREE.WebGLRenderer} renderer
 * @param {{sun?:number[], earth?:number[]}} [opts]
 * @returns {THREE.Texture}
 */
export function createLunarEnvironment(renderer, opts = {}) {
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSun: { value: new THREE.Vector3(...(opts.sun || [0.45, 0.72, 0.52])).normalize() },
      uEarth: { value: new THREE.Vector3(...(opts.earth || [-0.85, 0.25, -0.45])).normalize() },
    },
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), mat);
  scene.add(mesh);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.04);
  pmrem.dispose();
  mesh.geometry.dispose();
  mat.dispose();
  return target.texture;
}

/**
 * Directional sun + soft fill, matched to the environment map.
 * @returns {{sun:THREE.DirectionalLight, fill:THREE.HemisphereLight, rim:THREE.DirectionalLight}}
 */
export function createLunarLights() {
  const sun = new THREE.DirectionalLight('#FFF6E6', 3.1);
  sun.position.set(6.5, 9.5, 7.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 42;
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.02;

  const fill = new THREE.HemisphereLight('#9DB4D8', '#6E675C', 0.55);

  const rim = new THREE.DirectionalLight('#BFD0E8', 0.5);
  rim.position.set(-7, 3.5, -6);

  return { sun, fill, rim };
}

export default createLunarEnvironment;
