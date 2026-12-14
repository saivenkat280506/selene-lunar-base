/**
 * Material library for the EVA crew.
 *
 * Materials are shared per suit variant so a two-person crew stays cheap:
 * every astronaut of the same variant reuses the same textures and shaders.
 */

import * as THREE from 'three';
import { SUIT_VARIANTS } from '../theme/palette.js';
import { fabricBump, quiltBump, dustBump, patchTexture, nameTapeTexture, stencilTexture, screenTexture, visorSheenTexture } from './textures.js';

const cache = new Map();

/**
 * @param {'ivory'|'slate'} variantId
 * @returns {Record<string, THREE.Material>}
 */
export function suitMaterials(variantId = 'ivory') {
  if (cache.has(variantId)) return cache.get(variantId);

  const v = SUIT_VARIANTS[variantId] || SUIT_VARIANTS.ivory;

  const fabricBumpMap = fabricBump(variantId === 'ivory' ? 3 : 5, 7);
  const quiltBumpMap = quiltBump(variantId === 'ivory' ? 7 : 9, 3);
  const dustBumpMap = dustBump(variantId === 'ivory' ? 11 : 13);

  const fabric = new THREE.MeshStandardMaterial({
    color: new THREE.Color(v.outer),
    roughness: 0.82,
    metalness: 0.02,
    bumpMap: fabricBumpMap,
    bumpScale: 0.0035,
    envMapIntensity: 0.75,
  });

  const fabricShade = new THREE.MeshStandardMaterial({
    color: new THREE.Color(v.outerShade),
    roughness: 0.88,
    metalness: 0.02,
    bumpMap: fabricBumpMap,
    bumpScale: 0.004,
  });

  const softGoods = new THREE.MeshStandardMaterial({
    color: new THREE.Color(v.softGoods),
    roughness: 0.94,
    metalness: 0.0,
    bumpMap: quiltBumpMap,
    bumpScale: 0.006,
  });

  const panel = new THREE.MeshStandardMaterial({
    color: new THREE.Color(v.panel),
    roughness: 0.55,
    metalness: 0.25,
    bumpMap: fabricBumpMap,
    bumpScale: 0.002,
    envMapIntensity: 1.15,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: new THREE.Color(v.accent),
    roughness: 0.45,
    metalness: 0.15,
    emissive: new THREE.Color(v.accent),
    emissiveIntensity: 0.12,
  });

  const glove = new THREE.MeshStandardMaterial({
    color: new THREE.Color(v.glove),
    roughness: 0.78,
    metalness: 0.05,
    bumpMap: fabricBumpMap,
    bumpScale: 0.005,
  });

  const boot = new THREE.MeshStandardMaterial({
    color: new THREE.Color(v.boot),
    roughness: 0.66,
    metalness: 0.06,
    bumpMap: fabricBumpMap,
    bumpScale: 0.004,
  });

  const sole = new THREE.MeshStandardMaterial({
    color: new THREE.Color(v.sole),
    roughness: 0.92,
    metalness: 0.0,
    bumpMap: dustBumpMap,
    bumpScale: 0.005,
  });

  const steel = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#A6AEB8'),
    roughness: 0.3,
    metalness: 0.92,
  });

  const steelDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5E6672'),
    roughness: 0.45,
    metalness: 0.8,
  });

  const dust = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9A9287'),
    roughness: 0.96,
    metalness: 0.0,
    bumpMap: dustBumpMap,
    bumpScale: 0.006,
  });

  const rubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1B1F26'),
    roughness: 0.72,
    metalness: 0.05,
  });

  // warm gold-tinted Apollo-style visor: catches the sun and Earthshine
  const visor = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#4A3010'),
    metalness: 1.0,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.6,
  });

  const visorSheen = new THREE.MeshBasicMaterial({
    map: visorSheenTexture(),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    opacity: 0.55,
  });

  const visorFrame = new THREE.MeshStandardMaterial({
    color: new THREE.Color(v.outerShade),
    roughness: 0.6,
    metalness: 0.1,
  });

  const inner = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0A0C10'),
    roughness: 0.95,
    metalness: 0.0,
  });

  const screen = new THREE.MeshStandardMaterial({
    map: screenTexture(),
    emissive: new THREE.Color('#D89A3C'),
    emissiveMap: screenTexture(),
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.1,
  });

  const lamp = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FFF3D6'),
    emissive: new THREE.Color('#FFE9B8'),
    emissiveIntensity: 1.6,
    roughness: 0.4,
  });

  const patch = new THREE.MeshStandardMaterial({
    map: patchTexture(v.patch, v.accent),
    transparent: true,
    roughness: 0.7,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const nameTape = new THREE.MeshStandardMaterial({
    map: nameTapeTexture('SELENE', 'CREW'),
    transparent: true,
    roughness: 0.75,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const stencil = new THREE.MeshStandardMaterial({
    map: stencilTexture(),
    transparent: true,
    roughness: 0.8,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const set = {
    fabric, fabricShade, softGoods, panel, accent, glove, boot, sole,
    steel, steelDark, rubber, dust, visor, visorSheen, visorFrame, inner, screen, lamp,
    patch, nameTape, stencil,
  };
  cache.set(variantId, set);
  return set;
}

/** A distinct name tape per crew member (memoised). */
export function crewNameTape(name, role) {
  const key = 'tape:' + name + ':' + role;
  if (cache.has(key)) return cache.get(key);
  const mat = new THREE.MeshStandardMaterial({
    map: nameTapeTexture(name, role),
    transparent: true,
    roughness: 0.75,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  cache.set(key, mat);
  return mat;
}

/** Dispose every cached material (host teardown). */
export function disposeMaterialCache() {
  for (const set of cache.values()) {
    if (set && set.isMaterial) set.dispose();
    else if (set && typeof set === 'object') {
      for (const m of Object.values(set)) if (m && m.isMaterial) m.dispose();
    }
  }
  cache.clear();
}

export default suitMaterials;
