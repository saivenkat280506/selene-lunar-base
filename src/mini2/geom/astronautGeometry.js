/**
 * Procedural EVA suit construction.
 *
 * The suit is built from layered primitives that are merged per material, so a
 * full astronaut costs ~8 draw calls. Every part carries a purpose:
 *
 *   soft goods (charcoal quilted) -> restraint layer
 *   outer EVA fabric (warm white)  -> micrometeoroid / thermal layer
 *   panels + amber accents         -> service hardware, mission marks
 *   steel rings, fasteners, ports  -> neck ring, seals, umbilicals
 *
 * Nothing is a placeholder: every visible surface is a shaped mesh with
 * proportional scaling driven by the astronaut's height and build.
 */

import * as THREE from 'three';
import { deform, limb, box, lathe, tube, ring, cyl, ball, fastener } from './sculpt.js';
import { suitMaterials, crewNameTape } from './materials.js';

/** Canonical skeleton dimensions for a 1.845 m reference figure. */
export const REFERENCE_HEIGHT = 1.845;

/**
 * Bone lengths and offsets, scaled to the requested stature.
 * @param {number} height metres, crown of the helmet
 */
export function astronautProportions(height = 1.78, build = 'lean') {
  const S = height / REFERENCE_HEIGHT;
  const B = BUILD[build] || BUILD.lean;
  return {
    S,
    height,
    build,
    hipY: 0.95 * S,
    spine: 0.1 * S,
    chest: 0.28 * S,
    neck: 0.24 * S,
    head: 0.12 * S,
    shoulderX: 0.193 * S * B.shoulder,
    shoulderY: 0.18 * S,
    upperArm: 0.3 * S,
    foreArm: 0.28 * S,
    hand: 0.1 * S,
    hipX: 0.095 * S * B.hip,
    thigh: 0.44 * S,
    shin: 0.42 * S,
    // Boot tread bottoms sit 0.108 m below the ankle bone, so the ankle
    // target must clear that or boots sink ~2 cm into the regolith.
    ankle: 0.108 * S,
    helmetR: 0.155 * S,
    torso: B.torso,
    limbScale: B.limb,
    armScale: B.arm,
  };
}

const BUILD = {
  lean: { shoulder: 0.95, torso: 0.93, limb: 0.93, hip: 0.95, arm: 1.04 },
  broad: { shoulder: 1.11, torso: 1.1, limb: 1.1, hip: 1.05, arm: 0.96 },
};

const P = (x, y, z) => [x, y, z];

/**
 * Build every mesh of the suit, grouped by bone.
 *
 * @param {{height?:number, build?:string, variant?:string, name?:string, role?:string}} spec
 * @returns {{bones: Record<string, any[]>, props: object}}
 */
export function buildAstronautParts(spec = {}) {
  const { height = 1.78, build = 'lean', variant = 'ivory', name = 'CREW', role = 'EVA' } = spec;
  const d = astronautProportions(height, build);
  const M = suitMaterials(variant);
  const S = d.S;
  const L = d.limbScale;
  const bones = {};

  const put = (bone, part) => {
    (bones[bone] || (bones[bone] = [])).push(part);
  };

  const tape = crewNameTape(name, role);

  /* ---------------------------------------------------------------- */
  /* Pelvis - soft goods, waist ring, hip ball sockets                 */
  /* ---------------------------------------------------------------- */
  put('pelvis', { geometry: box(0.3 * d.torso, 0.24 * S, 0.21 * d.torso, 0.075), material: M.softGoods, position: P(0, 0.02, 0) });
  put('pelvis', { geometry: box(0.245 * d.torso, 0.2, 0.025, 0.02), material: M.panel, position: P(0, 0.02, 0.107 * d.torso) });
  put('pelvis', { geometry: ring(0.148 * d.torso, 0.021), material: M.fabricShade, position: P(0, 0.125, 0), rotation: [Math.PI / 2, 0, 0] });
  put('pelvis', { geometry: cyl(0.152 * d.torso, 0.152 * d.torso, 0.028, 20), material: M.steelDark, position: P(0, 0.125, 0) });
  put('pelvis', { geometry: box(0.06, 0.035, 0.022, 0.008), material: M.steel, position: P(0.1, 0.125, 0.1 * d.torso) });
  for (const side of [-1, 1]) {
    put('pelvis', { geometry: ball(0.076 * L, 20, 14, [1, 0.92, 1]), material: M.softGoods, position: P(side * d.hipX, 0, 0) });
    put('pelvis', { geometry: ring(0.072 * L, 0.009), material: M.fabricShade, position: P(side * d.hipX, 0, 0), rotation: [0, 0, Math.PI / 2] });
  }

  /* ---------------------------------------------------------------- */
  /* Lower torso (spine) - quilted restraint, zipper, pockets           */
  /* ---------------------------------------------------------------- */
  put('spine', { geometry: box(0.345 * d.torso, 0.3 * S, 0.235 * d.torso, 0.085), material: M.fabric, position: P(0, 0.02, 0) });
  put('spine', { geometry: box(0.3 * d.torso, 0.26, 0.03, 0.025), material: M.fabricShade, position: P(0, 0.02, 0.118 * d.torso) });
  put('spine', { geometry: box(0.016, 0.3 * S, 0.014), material: M.steel, position: P(0, 0.02, 0.132 * d.torso) });
  put('spine', { geometry: box(0.034, 0.05, 0.016, 0.006), material: M.steelDark, position: P(0.022, -0.075, 0.138 * d.torso) });
  for (let i = 0; i < 7; i += 1) {
    put('spine', { geometry: fastener(0.008, 0.008, 'z'), material: M.steel, position: P(0, -0.09 + i * 0.045, 0.139 * d.torso) });
  }
  for (const side of [-1, 1]) {
    put('spine', { geometry: box(0.012, 0.28 * S, 0.012), material: M.fabricShade, position: P(side * 0.172 * d.torso, 0.02, 0) });
  }
  put('spine', { geometry: box(0.1, 0.075, 0.03, 0.012), material: M.panel, position: P(-0.115 * d.torso, -0.055, 0.122 * d.torso) });
  put('spine', { geometry: box(0.07, 0.055, 0.022, 0.01), material: M.panel, position: P(0.115 * d.torso, -0.02, 0.122 * d.torso) });
  put('spine', { geometry: ring(0.165 * d.torso, 0.014), material: M.fabricShade, position: P(0, 0.175, 0), rotation: [Math.PI / 2, 0, 0] });

  /* ---------------------------------------------------------------- */
  /* Upper torso (chest) - yoke, DMS, mission marks, tether points       */
  /* ---------------------------------------------------------------- */
  put('chest', { geometry: box(0.4 * d.torso, 0.27 * S, 0.245 * d.torso, 0.09), material: M.fabric, position: P(0, 0, 0) });
  put('chest', { geometry: box(0.455 * d.torso, 0.17 * S, 0.255 * d.torso, 0.075), material: M.fabricShade, position: P(0, 0.115, 0) });
  put('chest', { geometry: ring(0.185 * d.torso, 0.013), material: M.fabricShade, position: P(0, -0.125, 0), rotation: [Math.PI / 2, 0, 0] });
  // Display & control module
  put('chest', { geometry: box(0.145, 0.115, 0.05, 0.02), material: M.panel, position: P(0.062, -0.012, 0.126 * d.torso), rotation: [-0.14, 0, 0.05] });
  put('chest', { geometry: new THREE.PlaneGeometry(0.088, 0.052), material: M.screen, position: P(0.055, 0.014, 0.153 * d.torso), rotation: [-0.14, 0, 0.05] });
  for (let i = 0; i < 3; i += 1) {
    put('chest', { geometry: cyl(0.009, 0.011, 0.014, 10), material: M.steelDark, position: P(0.022 + i * 0.036, -0.052, 0.152 * d.torso), rotation: [Math.PI / 2, 0, 0] });
  }
  for (let i = 0; i < 2; i += 1) {
    put('chest', { geometry: ring(0.013, 0.004, 8, 14), material: M.steel, position: P(0.108 + i * 0.028, -0.02, 0.155 * d.torso), rotation: [0, 0, Math.PI / 2] });
  }
  // Mission marks
  put('chest', { geometry: new THREE.PlaneGeometry(0.1, 0.1), material: M.patch, position: P(0.155 * d.torso, 0.05, 0.118 * d.torso) });
  put('chest', { geometry: new THREE.PlaneGeometry(0.105, 0.038), material: tape, position: P(-0.09 * d.torso, 0.075, 0.124 * d.torso) });
  put('chest', { geometry: new THREE.PlaneGeometry(0.055, 0.016), material: M.accent, position: P(-0.09 * d.torso, 0.038, 0.124 * d.torso) });
  put('chest', { geometry: new THREE.PlaneGeometry(0.03, 0.018), material: M.accent, position: P(0.155 * d.torso, -0.03, 0.118 * d.torso) });
  for (const side of [-1, 1]) {
    put('chest', { geometry: ring(0.019, 0.005, 8, 14), material: M.steel, position: P(side * 0.21 * d.torso, 0.105, 0.03), rotation: [Math.PI / 2, 0, 0] });
    put('chest', { geometry: box(0.05, 0.016, 0.05, 0.008), material: M.accent, position: P(side * 0.185 * d.torso, 0.165, 0.02) });
  }
  // Microphone boom
  put('chest', { geometry: tube([[-0.12 * d.torso, 0.09, 0.12 * d.torso], [-0.13, 0.16, 0.14], [-0.07, 0.2, 0.11]], 0.007, 16, 6), material: M.rubber, position: P(0, 0, 0) });
  put('chest', { geometry: ball(0.018, 12, 8, [1, 1, 1.6]), material: M.steelDark, position: P(-0.065, 0.2, 0.115) });

  /* ---------------------------------------------------------------- */
  /* Life support backpack                                             */
  /* ---------------------------------------------------------------- */
  put('pack', { geometry: box(0.335 * d.torso, 0.45 * S, 0.155, 0.048), material: M.panel, position: P(0, 0, 0) });
  put('pack', { geometry: box(0.31 * d.torso, 0.07, 0.15, 0.028), material: M.steelDark, position: P(0, 0.245, -0.005) });
  // oxygen tanks lie horizontally across the top of the pack
  for (const side of [-1, 1]) {
    put('pack', { geometry: limb(0.05, 0.05, 0.2, { radial: 18, flatten: 1 }), material: M.fabricShade, position: P(side * 0.088, 0.26, -0.02), rotation: [0, 0, Math.PI / 2] });
    put('pack', { geometry: ring(0.052, 0.007, 8, 18), material: M.steel, position: P(side * 0.088, 0.26, -0.02), rotation: [0, Math.PI / 2, 0] });
    put('pack', { geometry: cyl(0.018, 0.018, 0.05, 10), material: M.steelDark, position: P(side * 0.19, 0.26, -0.02), rotation: [0, 0, Math.PI / 2] });
  }
  for (let i = 0; i < 4; i += 1) {
    put('pack', { geometry: box(0.32 * d.torso, 0.011, 0.05), material: M.steelDark, position: P(0, 0.15 - i * 0.095, -0.088) });
  }
  put('pack', { geometry: cyl(0.038, 0.052, 0.085, 16), material: M.steelDark, position: P(0, -0.27, -0.03), rotation: [0.18, 0, 0] });
  put('pack', { geometry: ring(0.05, 0.007, 8, 18), material: M.steel, position: P(0, -0.3, -0.035), rotation: [0.18, 0, 0] });
  put('pack', { geometry: cyl(0.007, 0.005, 0.2, 8), material: M.steel, position: P(0.135, 0.35, 0.01), rotation: [0.1, 0, -0.08] });
  put('pack', { geometry: ball(0.013, 10, 8), material: M.accent, position: P(0.148, 0.45, 0.012) });
  put('pack', { geometry: new THREE.PlaneGeometry(0.15, 0.075), material: M.stencil, position: P(0, 0.1, -0.085), rotation: [0, Math.PI, 0] });
  // Hoses: pack -> chest module and pack -> neck ring
  put('chest', { geometry: tube([[0.15, 0.24, -0.05], [0.215, 0.30, 0.02], [0.185, 0.31, 0.115], [0.072, 0.27, 0.15]], 0.02, 28, 8), material: M.rubber, position: P(0, 0, 0) });
  put('chest', { geometry: tube([[-0.11, 0.12, -0.05], [-0.17, 0.04, 0.04], [-0.05, 0.02, 0.13]], 0.017, 22, 8), material: M.rubber, position: P(0, 0, 0) });
  put('chest', { geometry: ring(0.026, 0.008, 8, 16), material: M.steel, position: P(0.072, 0.27, 0.152), rotation: [0.5, 0, 0] });

  /* ---------------------------------------------------------------- */
  /* Neck ring + collar                                                */
  /* ---------------------------------------------------------------- */
  put('neck', { geometry: ring(0.078, 0.019, 10, 24), material: M.steel, position: P(0, 0, 0), rotation: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    put('neck', { geometry: box(0.026, 0.03, 0.03, 0.006), material: M.steelDark, position: P(Math.cos(a) * 0.082, 0, Math.sin(a) * 0.082), rotation: [0, -a, 0] });
    put('neck', { geometry: fastener(0.008, 0.01, 'y'), material: M.steel, position: P(Math.cos(a) * 0.082, 0.02, Math.sin(a) * 0.082) });
  }
  put('neck', { geometry: cyl(0.09, 0.098, 0.06, 22, true), material: M.fabric, position: P(0, -0.02, 0) });
  put('neck', { geometry: cyl(0.072, 0.072, 0.03, 18), material: M.inner, position: P(0, 0.01, 0) });

  /* ---------------------------------------------------------------- */
  /* Helmet + visor                                                    */
  /* ---------------------------------------------------------------- */
  const R = d.helmetR;
  put('head', { geometry: ball(R, 40, 26), material: M.fabric, position: P(0, 0, 0) });
  // Visor surround (slightly larger shell segment)
  put('head', {
    geometry: new THREE.SphereGeometry(R * 1.035, 40, 26, Math.PI / 2 - 1.16, 2.32, 0.58, 1.44),
    material: M.visorFrame,
    position: P(0, 0, 0),
  });
  // mirrored visor glass, sitting proud of the frame
  put('head', {
    geometry: new THREE.SphereGeometry(R * 1.062, 40, 26, Math.PI / 2 - 1.04, 2.08, 0.66, 1.32),
    material: M.visor,
    position: P(0, 0, 0),
  });
  // soft reflection sweep across the glass
  put('head', {
    geometry: new THREE.SphereGeometry(R * 1.075, 36, 24, Math.PI / 2 - 1.0, 2.0, 0.68, 1.28),
    material: M.visorSheen,
    position: P(0, 0, 0),
  });
  put('head', { geometry: ball(R * 0.86, 24, 16), material: M.inner, position: P(0, -0.008, 0) });
  // Warm cabin glow inside the helmet
  put('head', { geometry: new THREE.PlaneGeometry(0.07, 0.028), material: M.lamp, position: P(0, -0.085, R * 0.62) });
  for (const side of [-1, 1]) {
    put('head', { geometry: box(0.03, 0.045, 0.035, 0.008), material: M.steel, position: P(side * R * 0.92, 0.012, 0.012) });
    put('head', { geometry: cyl(0.016, 0.016, 0.02, 10), material: M.steelDark, position: P(side * R * 0.72, -0.03, -R * 0.72), rotation: [Math.PI / 2, 0, 0] });
  }
  // Helmet lamp
  put('head', { geometry: cyl(0.026, 0.03, 0.05, 14), material: M.steel, position: P(0, R * 0.86, R * 0.5), rotation: [0.5, 0, 0] });
  put('head', { geometry: cyl(0.021, 0.021, 0.012, 14), material: M.lamp, position: P(0, R * 0.88, R * 0.62), rotation: [0.5, 0, 0] });
  // Helmet seam + amber trim ring
  put('head', { geometry: ring(R * 0.99, 0.008, 8, 30), material: M.accent, position: P(0, -R * 0.52, 0), rotation: [Math.PI / 2, 0, 0] });
  put('head', { geometry: ring(R * 0.97, 0.006, 8, 30), material: M.fabricShade, position: P(0, -R * 0.16, 0), rotation: [Math.PI / 2, 0, 0] });

  /* ---------------------------------------------------------------- */
  /* Arms                                                              */
  /* ---------------------------------------------------------------- */
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    const armR = d.armScale;
    // shoulder ball + armhole cover
    put('clav' + tag, { geometry: ball(0.079 * L, 20, 14, [1.06, 0.62, 0.96]), material: M.fabricShade, position: P(0, -0.006, 0) });
    put('clav' + tag, { geometry: ring(0.088 * L, 0.009, 8, 22), material: M.accent, position: P(0, 0, 0), rotation: [0, 0, Math.PI / 2] });
    // upper arm
    const ua = d.upperArm;
    put('upperArm' + tag, {
      geometry: limb(0.072 * L * armR, 0.062 * L * armR, ua - 0.072 * L * armR - 0.062 * L * armR),
      material: M.fabric,
      position: P(0, -ua / 2, 0),
    });
    put('upperArm' + tag, { geometry: ring(0.066 * L, 0.01, 8, 20), material: M.panel, position: P(0, -ua + 0.03, 0), rotation: [Math.PI / 2, 0, 0] });
    put('upperArm' + tag, { geometry: box(0.075, 0.09, 0.012, 0.004), material: M.accent, position: P(0, -ua * 0.55, 0.072 * L) });
    // elbow + forearm
    put('foreArm' + tag, { geometry: ball(0.07 * L, 18, 12), material: M.panel, position: P(0, 0, 0) });
    put('foreArm' + tag, { geometry: ring(0.071 * L, 0.012, 8, 20), material: M.fabricShade, position: P(0, 0, 0), rotation: [Math.PI / 2, 0, 0] });
    const fa = d.foreArm;
    put('foreArm' + tag, {
      geometry: limb(0.063 * L, 0.05 * L, fa - 0.063 * L - 0.05 * L),
      material: M.fabric,
      position: P(0, -fa / 2, 0),
    });
    put('foreArm' + tag, { geometry: cyl(0.056 * L, 0.05 * L, 0.075, 16), material: M.panel, position: P(0, -fa + 0.05, 0) });
    put('foreArm' + tag, { geometry: ring(0.05 * L, 0.011, 8, 20), material: M.steel, position: P(0, -fa, 0), rotation: [Math.PI / 2, 0, 0] });
    put('foreArm' + tag, { geometry: box(0.04, 0.032, 0.022, 0.006), material: M.steelDark, position: P(side * 0.048, -fa + 0.03, 0) });
    // glove
    put('hand' + tag, { geometry: box(0.078, 0.105, 0.048, 0.022), material: M.glove, position: P(0, -0.052, 0.006) });
    put('hand' + tag, { geometry: box(0.062, 0.075, 0.014, 0.01), material: M.steelDark, position: P(0, -0.05, -0.024) });
    for (let f = 0; f < 4; f += 1) {
      const fx = (f - 1.5) * 0.02;
      const len = [0.052, 0.06, 0.056, 0.045][f];
      put('hand' + tag, { geometry: limb(0.0125, 0.0115, len - 0.024, { radial: 10 }), material: M.glove, position: P(fx, -0.115, 0.012), rotation: [0.28, 0, 0] });
      put('hand' + tag, { geometry: limb(0.011, 0.0095, 0.022, { radial: 10 }), material: M.glove, position: P(fx, -0.115 - Math.cos(0.28) * len * 0.5, 0.012 + Math.sin(0.28) * len * 0.5), rotation: [0.9, 0, 0] });
    }
    put('hand' + tag, { geometry: limb(0.014, 0.012, 0.03, { radial: 10 }), material: M.glove, position: P(side * 0.036, -0.052, 0.024), rotation: [-0.5, 0, side * 0.7] });
    put('hand' + tag, { geometry: limb(0.012, 0.01, 0.024, { radial: 10 }), material: M.glove, position: P(side * 0.062, -0.085, 0.04), rotation: [-0.35, 0, side * 0.9] });
  }

  /* ---------------------------------------------------------------- */
  /* Legs                                                              */
  /* ---------------------------------------------------------------- */
  for (const side of [-1, 1]) {
    const tag = side < 0 ? 'L' : 'R';
    const th = d.thigh;
    put('thigh' + tag, {
      geometry: limb(0.098 * L, 0.079 * L, th - 0.098 * L - 0.079 * L),
      material: M.fabric,
      position: P(0, -th / 2, 0),
    });
    put('thigh' + tag, { geometry: ring(0.1 * L, 0.011, 8, 22), material: M.fabricShade, position: P(0, -0.02, 0), rotation: [Math.PI / 2, 0, 0] });
    put('thigh' + tag, { geometry: box(0.09, 0.11, 0.014, 0.006), material: M.accent, position: P(0, -th * 0.45, 0.093 * L) });
    // knee
    put('shin' + tag, { geometry: ball(0.088 * L, 20, 14, [1, 0.95, 1]), material: M.panel, position: P(0, 0, 0) });
    put('shin' + tag, { geometry: ring(0.089 * L, 0.013, 8, 22), material: M.fabricShade, position: P(0, 0, 0), rotation: [Math.PI / 2, 0, 0] });
    put('shin' + tag, { geometry: box(0.115, 0.095, 0.045, 0.02), material: M.panel, position: P(0, -0.035, 0.075 * L) });
    const sh = d.shin;
    put('shin' + tag, {
      geometry: limb(0.079 * L, 0.053 * L, sh - 0.079 * L - 0.053 * L),
      material: M.fabric,
      position: P(0, -sh / 2, 0),
    });
    for (let i = 0; i < 3; i += 1) {
      put('shin' + tag, { geometry: ring(0.066 * L, 0.008, 8, 20), material: M.fabricShade, position: P(0, -sh + 0.13 + i * 0.05, 0), rotation: [Math.PI / 2, 0, 0] });
    }
    put('shin' + tag, { geometry: ring(0.05 * L, 0.011, 8, 20), material: M.steel, position: P(0, -sh, 0), rotation: [Math.PI / 2, 0, 0] });
    // boot
    put('foot' + tag, { geometry: box(0.108, 0.11, 0.165, 0.042), material: M.boot, position: P(0, -0.03, 0.028) });
    put('foot' + tag, { geometry: ball(0.058, 18, 12, [1, 0.78, 1.15]), material: M.boot, position: P(0, -0.052, 0.108) });
    put('foot' + tag, { geometry: ring(0.054, 0.016, 8, 20), material: M.boot, position: P(0, -0.006, -0.012), rotation: [Math.PI / 2, 0, 0] });
    put('foot' + tag, { geometry: box(0.122, 0.034, 0.285, 0.014), material: M.sole, position: P(0, -0.082, 0.032) });
    for (let i = 0; i < 5; i += 1) {
      put('foot' + tag, { geometry: box(0.11, 0.016, 0.026), material: M.sole, position: P(0, -0.1, -0.08 + i * 0.058) });
    }
    put('foot' + tag, { geometry: box(0.1, 0.03, 0.07, 0.012), material: M.sole, position: P(0, -0.084, -0.09) });
    put('foot' + tag, { geometry: cyl(0.062, 0.064, 0.055, 16), material: M.dust, position: P(0, -0.055, 0.02) });
  }

  return { bones, props: d };
}

export default buildAstronautParts;
