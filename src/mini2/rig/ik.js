/**
 * Two-bone IK.
 *
 * Legs and arms are solved analytically so feet stay planted on the regolith
 * and hands can reach the ground, the core sampler and the analysis station.
 * Everything is allocation free after the first call.
 */

import * as THREE from 'three';

const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _perp = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _kneeDir = new THREE.Vector3();
const _down = new THREE.Vector3(0, -1, 0);

/**
 * Solve a two bone chain (root -> joint -> end).
 *
 * @param {THREE.Vector3} rootWorld world position of the chain root
 * @param {THREE.Vector3} targetWorld world position of the chain end
 * @param {number} L1 length of the first bone
 * @param {number} L2 length of the second bone
 * @param {THREE.Vector3} poleWorld preferred direction for the middle joint
 * @param {object} [out] reusable result object
 * @returns {{knee:THREE.Vector3, dir:THREE.Vector3, angleRoot:number, angleKnee:number, dist:number}}
 */
export function solveTwoBone(rootWorld, targetWorld, L1, L2, poleWorld, out = {}) {
  _dir.subVectors(targetWorld, rootWorld);
  let dist = _dir.length();
  const maxLen = (L1 + L2) * 0.98;
  const minLen = Math.max(Math.abs(L1 - L2) + 1e-4, (L1 + L2) * 0.35);

  if (dist > maxLen) {
    _dir.multiplyScalar(maxLen / dist);
    dist = maxLen;
  } else if (dist < minLen) {
    if (dist < 1e-6) {
      _dir.set(0, -1, 0);
      dist = minLen;
    } else {
      _dir.multiplyScalar(minLen / dist);
      dist = minLen;
    }
  }
  _dir.normalize();

  // pole projected onto the plane orthogonal to the chain direction
  _perp.copy(poleWorld).addScaledVector(_dir, -poleWorld.dot(_dir));
  if (_perp.lengthSq() < 1e-8) {
    _perp.set(0, 1, 0).addScaledVector(_dir, -_dir.y);
    if (_perp.lengthSq() < 1e-8) _perp.set(1, 0, 0);
  }
  _perp.normalize();

  // rotation axis that swings the chain direction towards the pole
  _axis.crossVectors(_dir, _perp).normalize();

  const cosA = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
  const a = Math.acos(cosA);
  const cosB = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1);
  const b = Math.acos(cosB);

  _kneeDir.copy(_dir).applyAxisAngle(_axis, a).multiplyScalar(L1);

  if (!out.knee) out.knee = new THREE.Vector3();
  if (!out.dir) out.dir = new THREE.Vector3();
  out.knee.copy(rootWorld).add(_kneeDir);
  out.dir.copy(_dir);
  out.angleRoot = a;
  out.angleKnee = b;
  out.dist = dist;
  return out;
}

/**
 * Orientation that maps the local -Y bone axis onto a world direction.
 * @param {THREE.Vector3} dir
 * @param {THREE.Quaternion} [out]
 */
export function boneQuaternion(dir, out = new THREE.Quaternion()) {
  return out.setFromUnitVectors(_down, dir);
}

/**
 * Convert a world quaternion into the local space of a parent.
 * @param {THREE.Quaternion} worldQuat
 * @param {THREE.Object3D} parent
 * @param {THREE.Quaternion} [out]
 */
export function toLocalQuaternion(worldQuat, parent, out = new THREE.Quaternion()) {
  const parentQuat = new THREE.Quaternion();
  parent.getWorldQuaternion(parentQuat);
  parentQuat.invert();
  return out.copy(parentQuat).multiply(worldQuat);
}

export default solveTwoBone;
