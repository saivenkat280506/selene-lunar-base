/**
 * Rig construction and pose application.
 *
 * The rig is a plain three.js hierarchy (not JSX) so it can be created once,
 * disposed deterministically and mutated every frame without React churn.
 */

import * as THREE from 'three';
import { buildAstronautParts } from '../geom/astronautGeometry.js';
import { mergeParts } from '../geom/sculpt.js';
import { suitMaterials } from '../geom/materials.js';
import { solveTwoBone, boneQuaternion } from './ik.js';

/* ------------------------------------------------------------------ */
/* Shared sampling tools                                              */
/* ------------------------------------------------------------------ */

let toolGeo = null;
let canisterGeo = null;

function buildToolGeometry() {
  if (toolGeo) return toolGeo;
  const steel = new THREE.MeshStandardMaterial({ color: '#9AA3AD', roughness: 0.32, metalness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: '#33393F', roughness: 0.6, metalness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#6E5A3A', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.65,
  });
  const regolith = new THREE.MeshStandardMaterial({ color: '#6E675C', roughness: 0.95 });

  const parts = [];
  // shaft
  parts.push({ geometry: new THREE.CylinderGeometry(0.026, 0.026, 0.4, 18), material: steel, position: [0, -0.2, 0] });
  // cutting bit + flutes
  parts.push({ geometry: new THREE.ConeGeometry(0.027, 0.07, 18), material: dark, position: [0, -0.435, 0], rotation: [Math.PI, 0, 0] });
  for (let i = 0; i < 3; i += 1) {
    parts.push({
      geometry: new THREE.BoxGeometry(0.008, 0.07, 0.012),
      material: dark,
      position: [Math.cos((i / 3) * Math.PI * 2) * 0.019, -0.43, Math.sin((i / 3) * Math.PI * 2) * 0.019],
      rotation: [0, -(i / 3) * Math.PI * 2, 0],
    });
  }
  // core window
  parts.push({ geometry: new THREE.BoxGeometry(0.02, 0.2, 0.06), material: glass, position: [0, -0.17, 0] });
  parts.push({ geometry: new THREE.CylinderGeometry(0.019, 0.019, 0.16, 14), material: regolith, position: [0, -0.17, 0] });
  // T handle
  parts.push({ geometry: new THREE.CylinderGeometry(0.014, 0.014, 0.17, 14), material: steel, position: [0, -0.03, 0], rotation: [0, 0, Math.PI / 2] });
  parts.push({ geometry: new THREE.CylinderGeometry(0.022, 0.022, 0.06, 14), material: dark, position: [0, -0.02, 0] });
  parts.push({ geometry: new THREE.TorusGeometry(0.028, 0.006, 8, 18), material: steel, position: [0, -0.005, 0], rotation: [Math.PI / 2, 0, 0] });
  toolGeo = { meshes: mergeParts(parts), label: 'core-sampler' };
  return toolGeo;
}

function buildCanisterGeometry() {
  if (canisterGeo) return canisterGeo;
  const shell = new THREE.MeshStandardMaterial({ color: '#C9C3B6', roughness: 0.5, metalness: 0.25 });
  const cap = new THREE.MeshStandardMaterial({ color: '#D89A3C', roughness: 0.45, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2B313B', roughness: 0.7, metalness: 0.15 });
  const parts = [];
  parts.push({ geometry: new THREE.CylinderGeometry(0.046, 0.046, 0.17, 20), material: shell, position: [0, 0, 0] });
  parts.push({ geometry: new THREE.SphereGeometry(0.046, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), material: shell, position: [0, 0.085, 0] });
  parts.push({ geometry: new THREE.SphereGeometry(0.046, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), material: shell, position: [0, -0.085, 0] });
  parts.push({ geometry: new THREE.CylinderGeometry(0.05, 0.05, 0.028, 20), material: cap, position: [0, 0.088, 0] });
  parts.push({ geometry: new THREE.TorusGeometry(0.05, 0.006, 8, 20), material: dark, position: [0, 0.072, 0], rotation: [Math.PI / 2, 0, 0] });
  parts.push({ geometry: new THREE.TorusGeometry(0.05, 0.006, 8, 20), material: dark, position: [0, -0.078, 0], rotation: [Math.PI / 2, 0, 0] });
  parts.push({ geometry: new THREE.BoxGeometry(0.03, 0.05, 0.012), material: dark, position: [0.048, 0.01, 0] });
  canisterGeo = { meshes: mergeParts(parts), label: 'regolith-canister' };
  return canisterGeo;
}

/* ------------------------------------------------------------------ */
/* Rig                                                                */
/* ------------------------------------------------------------------ */

/**
 * Build the full hierarchy for one astronaut.
 *
 * @param {{id?:string, height?:number, build?:string, variant?:string, name?:string, role?:string}} spec
 */
export function buildAstronautRig(spec = {}) {
  const { bones: parts, props } = buildAstronautParts(spec);
  const root = new THREE.Group();
  root.name = 'astronaut:' + (spec.id || 'crew');

  const bones = {};
  const add = (name, parent, offset) => {
    const group = new THREE.Group();
    group.name = name;
    if (offset) group.position.set(offset[0], offset[1], offset[2]);
    parent.add(group);
    bones[name] = group;
    const meshes = mergeParts(parts[name] || []);
    for (const mesh of meshes) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  };

  add('pelvis', root, [0, props.hipY, 0]);
  add('spine', bones.pelvis, [0, props.spine, 0]);
  add('chest', bones.spine, [0, props.chest, 0]);
  add('neck', bones.chest, [0, props.neck, 0]);
  add('head', bones.neck, [0, props.head, 0]);

  for (const [tag, sign] of [['L', -1], ['R', 1]]) {
    add('clav' + tag, bones.chest, [sign * props.shoulderX, props.shoulderY, 0]);
    add('upperArm' + tag, bones['clav' + tag], [0, 0, 0]);
    add('foreArm' + tag, bones['upperArm' + tag], [0, -props.upperArm, 0]);
    add('hand' + tag, bones['foreArm' + tag], [0, -props.foreArm, 0]);
    add('thigh' + tag, bones.pelvis, [sign * props.hipX, 0, 0]);
    add('shin' + tag, bones['thigh' + tag], [0, -props.thigh, 0]);
    add('foot' + tag, bones['shin' + tag], [0, -props.shin, 0]);
  }

  add('pack', bones.chest, [0, 0.01, -0.165]);

  // sampling hardware travels with the character
  const tool = new THREE.Group();
  tool.name = 'tool';
  tool.visible = false;
  // clone: the meshes are shared between crews, but a mesh can only live in
  // one parent at a time
  for (const mesh of buildToolGeometry().meshes) {
    const copy = mesh.clone();
    copy.castShadow = true;
    tool.add(copy);
  }
  root.add(tool);
  bones.tool = tool;

  const canister = new THREE.Group();
  canister.name = 'canister';
  canister.visible = false;
  for (const mesh of buildCanisterGeometry().meshes) {
    const copy = mesh.clone();
    copy.castShadow = true;
    canister.add(copy);
  }
  root.add(canister);
  bones.canister = canister;

  root.userData.dispose = () => {
    // tool/canister geometries are module-cached and shared between rigs:
    // never dispose them from one rig's teardown
    const shared = new Set();
    for (const m of (toolGeo ? toolGeo.meshes : [])) shared.add(m.geometry);
    for (const m of (canisterGeo ? canisterGeo.meshes : [])) shared.add(m.geometry);
    root.traverse((obj) => {
      if (obj.isMesh && !shared.has(obj.geometry)) {
        obj.geometry.dispose();
      }
    });
  };

  return { root, bones, props, materials: suitMaterials(spec.variant || 'ivory') };
}

/* ------------------------------------------------------------------ */
/* Pose application                                                   */
/* ------------------------------------------------------------------ */

const _hip = new THREE.Vector3();
const _target = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _parentQuat = new THREE.Quaternion();
const _world = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _ikLeg = {};
const _ikArm = {};

/**
 * Apply a controller frame to a rig.
 * @param {object} rig
 * @param {object} frame
 */
export function applyAstronautPose(rig, frame) {
  const b = rig.bones;
  const props = rig.props;

  rig.root.position.copy(frame.position);
  rig.root.rotation.set(0, frame.yaw, 0);

  b.pelvis.position.y = props.hipY + frame.pelvis.y;
  b.pelvis.rotation.set(frame.pelvis.pitch, 0, frame.pelvis.roll);
  // distribute torso pitch across spine+chest and head across neck+head so
  // no single joint folds the suit at the waist or neck
  b.spine.rotation.set(frame.pelvis.pitch * 0.4, 0, frame.pelvis.roll * 0.3);
  b.chest.rotation.set(
    frame.chest.pitch - frame.pelvis.pitch * 0.4,
    frame.chest.yaw,
    frame.chest.roll - frame.pelvis.roll * 0.3,
    'YXZ'
  );
  b.neck.rotation.set(frame.head.pitch * 0.45, frame.head.yaw * 0.35, 0, 'YXZ');
  b.head.rotation.set(frame.head.pitch * 0.55, frame.head.yaw * 0.65, 0, 'YXZ');
  // subtle breathing: the chest cavity expands a couple of percent
  const br = frame.breathe != null ? frame.breathe : 0.5;
  b.chest.scale.set(1 + br * 0.015, 1 + br * 0.02, 1 + br * 0.03);

  rig.root.updateMatrixWorld(true);

  const yaw = frame.yaw;
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  // true local +X (right) for the frame convention fwd = (sin, 0, cos)
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);

  /* legs */
  for (let i = 0; i < 2; i += 1) {
    const tag = i === 0 ? 'L' : 'R';
    const thigh = b['thigh' + tag];
    const shin = b['shin' + tag];
    const foot = b['foot' + tag];

    thigh.getWorldPosition(_hip);
    _target.copy(frame.feet[i].target);
    if (frame.feet[i].pole) _pole.copy(frame.feet[i].pole);
    else _pole.set(fx, 0.35, fz).normalize();
    solveTwoBone(_hip, _target, props.thigh, props.shin, _pole, _ikLeg);
    // aim the shin at the clamped endpoint so an unreachable target plants
    // the foot at full extension instead of floating short of it
    _target.copy(_hip).addScaledVector(_ikLeg.dir, _ikLeg.dist);

    _dir.subVectors(_ikLeg.knee, _hip).normalize();
    thigh.parent.getWorldQuaternion(_parentQuat).invert();
    thigh.quaternion.copy(_parentQuat).multiply(boneQuaternion(_dir, _quat));
    thigh.updateMatrixWorld(true);

    _dir.subVectors(_target, _ikLeg.knee).normalize();
    shin.parent.getWorldQuaternion(_parentQuat).invert();
    shin.quaternion.copy(_parentQuat).multiply(boneQuaternion(_dir, _quat));
    shin.updateMatrixWorld(true);

    _euler.set(frame.feet[i].pitch, frame.feet[i].yaw, 0, 'YXZ');
    _quat.setFromEuler(_euler);
    shin.getWorldQuaternion(_parentQuat).invert();
    foot.quaternion.copy(_parentQuat).multiply(_quat);
  }

  /* arms */
  for (let i = 0; i < 2; i += 1) {
    const tag = i === 0 ? 'L' : 'R';
    const clav = b['clav' + tag];
    const upper = b['upperArm' + tag];
    const fore = b['foreArm' + tag];
    const handBone = b['hand' + tag];

    clav.getWorldPosition(_hip);
    const hand = frame.hands[i];
    if (hand.world) {
      _target.copy(hand.world);
    } else {
      // proper rotation: world = clav + right*offset.x + up*offset.y + fwd*offset.z
      _target.set(
        _hip.x + rx * hand.offset.x + fx * hand.offset.z,
        _hip.y + hand.offset.y,
        _hip.z + rz * hand.offset.x + fz * hand.offset.z
      );
    }

    // elbow pole: outwards and slightly behind
    const side = i === 0 ? -1 : 1;
    _pole.set(rx * side * 0.82 - fx * 0.5, -0.12, rz * side * 0.82 - fz * 0.5).normalize();
    solveTwoBone(_hip, _target, props.upperArm, props.foreArm, _pole, _ikArm);
    _target.copy(_hip).addScaledVector(_ikArm.dir, _ikArm.dist);

    _dir.subVectors(_ikArm.knee, _hip).normalize();
    upper.parent.getWorldQuaternion(_parentQuat).invert();
    upper.quaternion.copy(_parentQuat).multiply(boneQuaternion(_dir, _quat));
    upper.updateMatrixWorld(true);

    _dir.subVectors(_target, _ikArm.knee).normalize();
    fore.parent.getWorldQuaternion(_parentQuat).invert();
    fore.quaternion.copy(_parentQuat).multiply(boneQuaternion(_dir, _quat));
    fore.updateMatrixWorld(true);

    handBone.quaternion.identity();
  }

  rig.root.updateMatrixWorld(true);

  /* sampling hardware */
  const tool = b.tool;
  tool.visible = !!frame.tool.visible;
  if (tool.visible) {
    b.handR.getWorldPosition(_world);
    _world.y -= 0.02;
    rig.root.worldToLocal(_world);
    tool.position.copy(_world);
    _euler.set(0, frame.tool.spin, 0, 'YXZ');
    _quat.setFromEuler(_euler);
    rig.root.getWorldQuaternion(_parentQuat).invert();
    tool.quaternion.copy(_parentQuat).multiply(_quat);
  }

  const canister = b.canister;
  canister.visible = !!frame.canister.visible;
  if (canister.visible) {
    if (frame.canister.mode === 'hand') {
      b.handL.getWorldPosition(_world);
      _world.y += 0.02;
      rig.root.worldToLocal(_world);
      canister.position.copy(_world);
    } else if (frame.canister.mode === 'station') {
      _world.copy(frame.canister.stationPos);
      _world.y += 0.12;
      rig.root.worldToLocal(_world);
      canister.position.copy(_world);
    } else {
      // hip carry sits on the left (-X local), under the carrying hand
      _world.set(-rx * 0.2, props.hipY - 0.02, -rz * 0.2);
      _world.add(rig.root.position);
      rig.root.worldToLocal(_world);
      canister.position.copy(_world);
    }
    _euler.set(0, 0, 0.15, 'YXZ');
    _quat.setFromEuler(_euler);
    rig.root.getWorldQuaternion(_parentQuat).invert();
    canister.quaternion.copy(_parentQuat).multiply(_quat);
  }
}

export default buildAstronautRig;
