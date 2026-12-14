/**
 * Shared material library.
 *
 * Materials are module-level singletons on purpose: every crate, every lab
 * module and every warning beacon reuses the same GPU program and uniform
 * block, which keeps draw calls and state changes low.
 */
import * as THREE from 'three';
import { PALETTE } from './palette';
import {
  getCapTexture,
  getGratingTexture,
  getRibbedTexture,
  getSkinTexture,
  getSolarCellTexture,
  getWindowTexture,
} from './textures';

function std(
  color: string,
  metalness: number,
  roughness: number,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
}

/** Emissive material for lamps, beacons and data screens. */
export function glow(
  color: string,
  intensity: number,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.25),
    emissive: new THREE.Color(color),
    emissiveIntensity: intensity,
    metalness: 0.1,
    roughness: 0.4,
    ...extra,
  });
}

/** Material that shows a canvas texture as its albedo. */
export function mapped(
  map: THREE.Texture,
  metalness: number,
  roughness: number,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map, metalness, roughness, ...extra });
}

export const M = {
  /** Primary structure. A touch of emissive keeps it from crushing to black. */
  hull: std(PALETTE.graphite, 0.34, 0.52, { emissive: '#0b0d11', emissiveIntensity: 1 }),
  /** Lighter machined metal: brackets, frames, tools. */
  steel: std(PALETTE.steel, 0.62, 0.36, { emissive: '#0c0e12', emissiveIntensity: 1 }),
  /** Deep recessed structure and screen housings. */
  hullDark: std(PALETTE.navy, 0.28, 0.64, { emissive: '#080a0e', emissiveIntensity: 1 }),
  /** Thermal blanket / beta cloth white skin. */
  mli: std('#D9D3C5', 0.05, 0.84),
  /** Thermal panel skin - ribbed, seamed and grimed at the edges. */
  skin: mapped(getSkinTexture(), 0.06, 0.82),
  /** Module end cap - concentric rings and radial ribs. */
  cap: mapped(getCapTexture(), 0.06, 0.8),
  /** Multi-layer insulation foil accents. */
  gold: std(PALETTE.goldFoil, 0.78, 0.34),
  /** Tyre carcass rubber. */
  rubber: std(PALETTE.rubber, 0.04, 0.95, { side: THREE.DoubleSide, emissive: '#07080a', emissiveIntensity: 1 }),
  /** Tyre grousers - worn metallic chevrons. */
  tread: std('#7C838D', 0.62, 0.44),
  /** Regolith and dust. */
  regolith: std(PALETTE.lunarGray, 0.0, 0.97),
  /** Settled dust film on up-facing surfaces. */
  dust: std(PALETTE.dust, 0.0, 1.0),
  /** Camera and sensor glass. */
  glass: std('#10141C', 0.8, 0.1, { emissive: '#0a0d14', emissiveIntensity: 1 }),
  /** Cable jackets and hose boots. */
  cable: std('#22262E', 0.12, 0.82),
  /** Painted road and stencil markings. */
  paint: std(PALETTE.markingWhite, 0.0, 0.78),
  /** Seat upholstery. */
  seat: std('#333E4C', 0.0, 0.95),
  /** Seat cushions. */
  cushion: std('#5A6470', 0.0, 0.92),
  /** Harness webbing. */
  harness: std('#B98433', 0.0, 0.9),

  /** Photovoltaic cells. */
  solar: mapped(getSolarCellTexture(), 0.16, 0.46, { color: '#ffffff' }),
  /** Open steel grating. */
  grating: mapped(getGratingTexture(), 0.15, 0.78, { side: THREE.DoubleSide }),
  /** Ribbed thermal panel skin. */
  ribbed: mapped(getRibbedTexture(), 0.1, 0.78),
  /** Viewport glazing. */
  viewport: mapped(getWindowTexture(), 0.6, 0.14),

  /** Amber caution beacon lens. */
  amber: glow(PALETTE.amber, 2.6),
  /** Earth-blue data screen. */
  screen: glow(PALETTE.earthBlue, 1.7),
  /** Warm-white lamp lens. */
  lamp: glow('#FFF3DE', 3.2),
  /** Red/amber vehicle marker light. */
  marker: glow('#FF8A4C', 1.9),
  /** Unlit status pip. */
  pipOff: std('#2A2E36', 0.2, 0.6),
} as const;

/**
 * Build a one-off material for a single surface (labels, signs).
 * Remember to dispose it when the surface is unmounted.
 */
export function signMaterial(
  map: THREE.Texture,
  opts: { emissive?: number; transparent?: boolean } = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map,
    metalness: 0.1,
    roughness: 0.62,
    transparent: opts.transparent ?? false,
    emissiveMap: opts.emissive ? map : null,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: opts.emissive ?? 0,
  });
}

/** Dispose every shared material. Call when tearing the module down. */
export function disposeMaterials(): void {
  for (const mat of Object.values(M)) mat.dispose();
}
