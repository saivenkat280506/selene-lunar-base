/**
 * Astronaut animation + locomotion controller.
 *
 * The controller is a plain JS class (no React state) so it can be driven at
 * frame rate without re-rendering anything. It owns:
 *
 *  - locomotion with lunar buoyancy (slow, gliding, asymmetric bob)
 *  - a procedural gait with planted feet (world space, two-bone IK targets)
 *  - idle / walk / crouch / turn / reach / tool-use poses
 *  - the kneeling sampling clip and the sample hand-over clip
 *
 * The React layer only reads controller.frame and applies it to the rig.
 */

import * as THREE from 'three';
import { astronautProportions } from '../geom/astronautGeometry.js';
import { TERRAIN_COLLIDERS } from '../../scene/terrainColliders';

export const EVA_STATES = Object.freeze({
  IDLE: 'idle',
  MOVE: 'move',
  RUN: 'run',
  CROUCH: 'crouch',
  KNEEL: 'kneel',
  TOOL: 'tool',
  STAND: 'stand',
  CARRY: 'carry',
  ANALYZE: 'analyze',
});

const KNEE_FLEX = -0.046;

const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const smooth = (t) => t * t * (3 - 2 * t);

/** Frame-rate independent damping. */
export function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/** Angle interpolation that respects the 2*PI wrap. */
export function approachAngle(current, target, maxDelta) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

const UP = new THREE.Vector3(0, 1, 0);

export class AstronautController {
  /**
   * @param {{id?:string, height?:number, build?:string, position?:number[], yaw?:number,
   *          speed?:number, runSpeed?:number, seed?:number, emit?:Function}} options
   */
  constructor(options = {}) {
    const {
      id = 'crew',
      height = 1.78,
      build = 'lean',
      position = [0, 0, 0],
      yaw = 0,
      speed = 1.15,
      runSpeed = 1.95,
      seed = 1,
      emit = null,
    } = options;

    this.id = id;
    this.emit = emit;
    this.props = astronautProportions(height, build);
    this.rootPos = new THREE.Vector3(position[0], position[1], position[2]);
    this.yaw = yaw;
    this.targetYaw = yaw;
    this.walkSpeed = speed;
    this.runSpeed = runSpeed;

    this.state = EVA_STATES.IDLE;
    this.speed = 0;
    this.gaitPhase = 0;
    this.time = seed * 3.7;
    this.crouch = 0;
    this.jump = null;
    this.landDip = 0;
    this.clip = null;
    this.carrying = false;
    this.crouchTarget = 0;
    this._wasMoving = false;
    this._moveYaw = yaw;
    this._sprinting = false;
    this._headYaw = 0;
    this._dt = 1 / 60;
    /** Optional scripted destination: the controller walks here on its own. */
    this.walkTarget = null;

    // legs[0] is the rig's LEFT leg (side -1), legs[1] the right (+1)
    this.legs = [this._makeLeg(-1), this._makeLeg(1)];

    this.frame = {
      position: new THREE.Vector3().copy(this.rootPos),
      yaw,
      speed: 0,
      state: EVA_STATES.IDLE,
      breathe: 0.5,
      pelvis: { y: 0, pitch: 0, roll: 0 },
      chest: { pitch: 0, yaw: 0, roll: 0 },
      head: { pitch: 0, yaw: 0 },
      feet: [
        { target: new THREE.Vector3(), yaw: 0, pitch: 0, pole: null },
        { target: new THREE.Vector3(), yaw: 0, pitch: 0, pole: null },
      ],
      hands: [
        { offset: new THREE.Vector3(), world: null },
        { offset: new THREE.Vector3(), world: null },
      ],
      tool: { visible: false, progress: 0, spin: 0 },
      canister: { visible: false, sealed: false, mode: 'none', stationPos: new THREE.Vector3() },
    };

    this._snapLegsToRoot();

    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._tmpC = new THREE.Vector3();
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
  }

  /** Base hardware footprints in world XZ (host outpost offset z = -11). */
  static _colliderCapsules = [
    { x1: -5.6, z1: -11, x2: 0.8, z2: -11, r: 2.55 }, // habitat COMMON-01
    { x1: 2.5, z1: -11, x2: 6.5, z2: -11, r: 2.0 }, // GEO-01 lab
    { x1: -1.6, z1: -14.7, x2: -1.6, z2: -18.1, r: 1.85 }, // BIO-01 lab
    { x1: 1.7, z1: -11, x2: 1.7, z2: -11, r: 1.3 }, // corridor east
    { x1: -1.6, z1: -14, x2: -1.6, z2: -14, r: 1.3 }, // corridor south
    { x1: -3.4, z1: -7.7, x2: -3.4, z2: -7.7, r: 1.5 }, // airlock AL-01
    { x1: 7.4, z1: -14.4, x2: 7.4, z2: -14.4, r: 1.9 }, // power unit
    { x1: -7.6, z1: -3.4, x2: -7.6, z2: -3.4, r: 0.9 }, // comms dish mast
    { x1: -9.5, z1: 5.5, x2: -9.5, z2: 5.5, r: 2.2 }, // landed descent stage
    { x1: -11.6, z1: -11, x2: -11.6, z2: -11, r: 2.4 }, // solar field centre
    { x1: -3.6, z1: -2.4, x2: -3.6, z2: -2.4, r: 0.45 }, // work-pad floodlight W
    { x1: 3.8, z1: -2.4, x2: 3.8, z2: -2.4, r: 0.45 }, // work-pad floodlight E
    { x1: -7.4, z1: 8.4, x2: -7.4, z2: 8.4, r: 0.4 }, // mission flag pole
  ];

  _makeLeg(side) {
    return {
      side,
      target: new THREE.Vector3(),
      planted: new THREE.Vector3(),
      next: new THREE.Vector3(),
      swingFrom: new THREE.Vector3(),
      plantYaw: 0,
      swingYaw: 0,
      inSwing: false,
      hasPlant: false,
      footStrike: false,
      footY: 0,
      pitch: 0,
      pendingSwing: false,
      swingT: 0,
      swingDur: 0.3,
    };
  }

  /** Plant both feet under the hips at the current root (spawn / teleport). */
  _snapLegsToRoot() {
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    for (let i = 0; i < 2; i += 1) {
      const leg = this.legs[i];
      const stagger = (i === 0 ? 0.035 : -0.035) * this.props.S;
      leg.target
        .set(
          this.rootPos.x + rx * leg.side * this.props.hipX + fx * stagger,
          this.rootPos.y + this.props.ankle,
          this.rootPos.z + rz * leg.side * this.props.hipX + fz * stagger
        );
      leg.planted.copy(leg.target);
      leg.next.copy(leg.target);
      leg.swingFrom.copy(leg.target);
      leg.plantYaw = this.yaw;
      leg.swingYaw = this.yaw;
      leg.inSwing = false;
      leg.hasPlant = true;
      leg.footStrike = false;
      leg.footY = 0;
      leg.pitch = 0;
      leg.pendingSwing = false;
      leg.swingT = 0;
      const foot = this.frame.feet[i];
      foot.target.copy(leg.target);
      foot.yaw = this.yaw;
      foot.pitch = 0;
      foot.pole = null;
    }
    this._wasMoving = false;
  }

  /* ------------------------------------------------------------------ */
  /* Public API                                                          */
  /* ------------------------------------------------------------------ */

  /** World position of the character (feet on the ground). */
  get position() {
    return this.rootPos;
  }

  /** Teleport (used by the host to re-seat a crew member). */
  setPosition(x, y, z) {
    this.rootPos.set(x, y, z);
    this.frame.position.copy(this.rootPos);
    this.speed = 0;
    this.jump = null;
    this.landDip = 0;
    this.walkTarget = null;
    this._snapLegsToRoot();
  }

  setYaw(yaw) {
    this.yaw = yaw;
    this.targetYaw = yaw;
  }

  /**
   * Start the kneeling sampling sequence.
   * @param {{site:THREE.Vector3, workSpot:THREE.Vector3, facing:number,
   *          onToolDeploy?:Function, onToolUse?:Function, onSeal?:Function, onDone?:Function}} data
   */
  playKneelSample(data) {
    this.walkTarget = null;
    if (data && data.facing != null) this.targetYaw = data.facing;
    this.clip = {
      name: 'kneelSample',
      t: 0,
      dur: 6.0,
      data,
      fired: {},
      footFrom: this.frame.feet.map((f) => f.target.clone()),
    };
    this._setState(EVA_STATES.KNEEL);
  }

  /**
   * Start the hand-over sequence at the analysis station.
   * @param {{station:THREE.Vector3, facing:number, onDeliver?:Function, onDone?:Function}} data
   */
  playDelivery(data) {
    this.walkTarget = null;
    if (data && data.facing != null) this.targetYaw = data.facing;
    this.clip = {
      name: 'deliver',
      t: 0,
      dur: 3.6,
      data,
      fired: {},
      footFrom: this.frame.feet.map((f) => f.target.clone()),
    };
    this._setState(EVA_STATES.ANALYZE);
  }

  cancelClip() {
    if (!this.clip) return;
    const done = this.clip.data && this.clip.data.onDone;
    this.clip = null;
    this._syncLegsToFrame();
    this._setState(this.carrying ? EVA_STATES.CARRY : EVA_STATES.IDLE);
    if (done) done();
  }

  /** Copy the currently displayed foot poses back into the gait state so a
   *  clip ending does not snap the feet to stale pre-clip targets. */
  _syncLegsToFrame() {
    for (let i = 0; i < 2; i += 1) {
      const leg = this.legs[i];
      const foot = this.frame.feet[i];
      leg.target.copy(foot.target);
      leg.planted.copy(foot.target);
      leg.planted.y = (this.groundY ?? 0) + this.props.ankle;
      leg.next.copy(leg.planted);
      leg.swingFrom.copy(leg.planted);
      leg.plantYaw = foot.yaw;
      leg.pitch = foot.pitch;
      leg.inSwing = false;
      leg.hasPlant = true;
      leg.footStrike = false;
      leg.footY = 0;
      leg.pendingSwing = false;
      leg.swingT = 0;
    }
    this._wasMoving = false;
  }

  _setState(next) {
    if (this.state === next) return;
    const previous = this.state;
    this.state = next;
    if (this.emit) this.emit('state', { state: next, previous });
  }

  /* ------------------------------------------------------------------ */
  /* Frame update                                                        */
  /* ------------------------------------------------------------------ */

  /**
   * @param {number} dt seconds
   * @param {{input?:object, bounds?:object, groundY?:number, cameraAzimuth?:number}} [ctx]
   */
  update(dt, ctx = {}) {
    dt = Math.min(dt, 0.1);
    this._dt = dt;
    this.time += dt;

    const input = ctx.input || {};
    const groundY = ctx.groundY ?? 0;
    this.groundY = groundY;
    const cameraAzimuth = ctx.cameraAzimuth ?? 0;

    const clip = this.clip;
    if (clip) {
      clip.t += dt;
      if (clip.t >= clip.dur) {
        this.clip = null;
        this._syncLegsToFrame();
        const data = clip.data || {};
        if (data.onDone) data.onDone();
      }
    }

    this._updateLocomotion(dt, input, ctx.bounds, groundY, cameraAzimuth);
    this._updateGait(dt);
    this._updateCrouch(dt, input);
    this._updateJump(dt, groundY);

    const f = this.frame;
    f.position.copy(this.rootPos);
    f.yaw = this.yaw;
    f.speed = this.speed;
    f.state = this.state;

    if (clip && clip.t < clip.dur) {
      this._applyClip(clip, clip.t / clip.dur, groundY);
    } else {
      this._applyBasePose();
    }
    return f;
  }

  _updateLocomotion(dt, input, bounds, groundY, cameraAzimuth) {
    const frozen = !!this.clip && !this.clip.data?.allowMove;
    const desired = this._tmpA.set(0, 0, 0);
    let moveFraction = 1;

    // manual input magnitude (touch stick is analog: preserve it)
    let manualMag = 0;
    if (input.move) manualMag = Math.hypot(input.move.x || 0, input.move.y || 0);
    if (!frozen && manualMag > 0.08 && this.walkTarget) {
      // the player grabbed the controls: click-to-move must not fight them
      this.walkTarget = null;
    }

    // scripted walk (pointer / host driven move to a target)
    if (!frozen && this.walkTarget) {
      const toTarget = this._tmpC.subVectors(this.walkTarget, this.rootPos);
      toTarget.y = 0;
      const dist = toTarget.length();
      if (dist < 0.15) {
        this.walkTarget = null;
      } else {
        desired.copy(toTarget).multiplyScalar(1 / dist);
        // ease into the arrival instead of stopping dead 0.6 m short
        moveFraction = clamp(dist / 0.8, 0.18, 1);
      }
    }

    if (!frozen && !desired.lengthSq() && input.move && manualMag > 0.08) {
      const az = cameraAzimuth;
      const fx = Math.sin(az);
      const fz = Math.cos(az);
      const rx = -Math.cos(az);
      const rz = Math.sin(az);
      const nx = input.move.x / manualMag;
      const ny = input.move.y / manualMag;
      desired.set(fx * ny + rx * nx, 0, fz * ny + rz * nx);
      if (desired.lengthSq() > 0) desired.normalize();
      // remap the deadzone so a full keyboard deflection is exactly 1
      moveFraction = clamp((manualMag - 0.08) / 0.92, 0, 1);
    }

    const wantsMove = desired.lengthSq() > 0.01;
    const sprint = wantsMove && input.sprint && !this.walkTarget;
    this._sprinting = sprint;
    let target = 0;
    if (wantsMove) {
      this._moveYaw = Math.atan2(desired.x, desired.z);
      target = (sprint ? this.runSpeed : this.walkSpeed) * (this.carrying ? 0.86 : 1);
      if (this.crouch > 0.5) target *= 0.42;
      target *= moveFraction;
      // Turn before translating: scale speed by heading alignment so a
      // 180-degree reversal slows to a turn-in-place instead of moonwalking
      // sideways with feet planted along the old heading.
      let yawErr = this._moveYaw - this.yaw;
      while (yawErr > Math.PI) yawErr -= Math.PI * 2;
      while (yawErr < -Math.PI) yawErr += Math.PI * 2;
      const align = Math.max(0, Math.cos(yawErr));
      target *= align * align * 0.85 + align * 0.15;
    }
    this.speed = damp(this.speed, target, 7.5, dt);

    if (wantsMove) {
      this.targetYaw = this._moveYaw;
      if (this.speed > 0.02) {
        this.rootPos.addScaledVector(desired, this.speed * dt);
      }
    }

    this.yaw = approachAngle(this.yaw, this.targetYaw, dt * 5.0);

    if (bounds) {
      const minX = bounds.minX ?? -Infinity;
      const maxX = bounds.maxX ?? Infinity;
      const minZ = bounds.minZ ?? -Infinity;
      const maxZ = bounds.maxZ ?? Infinity;
      this.rootPos.x = clamp(this.rootPos.x, minX, maxX);
      this.rootPos.z = clamp(this.rootPos.z, minZ, maxZ);
      // The lunar work area is a flat disc (r <= 27 m): keep the crew inside
      // the inscribed circle instead of letting square corners bury them in
      // the cratered rim.
      const width = maxX - minX;
      if (width >= 40 && Number.isFinite(width)) {
        const cx = (minX + maxX) / 2;
        const cz = (minZ + maxZ) / 2;
        const radiusLimit = width / 2 - 1;
        const dx = this.rootPos.x - cx;
        const dz = this.rootPos.z - cz;
        const rr = Math.hypot(dx, dz);
        if (rr > radiusLimit && rr > 1e-6) {
          this.rootPos.x = cx + (dx / rr) * radiusLimit;
          this.rootPos.z = cz + (dz / rr) * radiusLimit;
        }
      }
    }
    this._applyColliders();
    this.rootPos.y = groundY;

    if (!this.clip) {
      if (this.carrying) this._setState(EVA_STATES.CARRY);
      else if (this.speed > 0.06 && this._sprinting && this.speed > this.walkSpeed * 1.25)
        this._setState(EVA_STATES.RUN);
      else if (this.speed > 0.06) this._setState(EVA_STATES.MOVE);
      else if (this.crouch > 0.05) this._setState(EVA_STATES.CROUCH);
      else this._setState(EVA_STATES.IDLE);
    }
  }

  /** Push the root out of base hardware footprints (world XZ). The outpost
   *  sits at z = -11 in the host scene; capsules are hull radius + body. */
  _applyColliders() {
    const p = this.rootPos;
    const capsules = AstronautController._colliderCapsules;
    for (let i = 0; i < capsules.length; i += 1) {
      const c = capsules[i];
      const abx = c.x2 - c.x1;
      const abz = c.z2 - c.z1;
      const len2 = abx * abx + abz * abz;
      let t = len2 > 0 ? ((p.x - c.x1) * abx + (p.z - c.z1) * abz) / len2 : 0;
      t = clamp(t, 0, 1);
      const cx = c.x1 + abx * t;
      const cz = c.z1 + abz * t;
      let dx = p.x - cx;
      let dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < c.r * c.r) {
        if (d2 < 1e-8) {
          dx = 0;
          dz = -1;
          p.x = cx + dx * c.r;
          p.z = cz + dz * c.r;
        } else {
          const d = Math.sqrt(d2);
          p.x = cx + (dx / d) * c.r;
          p.z = cz + (dz / d) * c.r;
        }
      }
    }
    // rover OBB (centre 6.2, 1.8, yaw -0.6, half extents incl. body radius)
    if (p.x > 3.2 && p.x < 9.2 && p.z > -1.2 && p.z < 4.8) {
      const cos = Math.cos(0.6);
      const sin = Math.sin(0.6);
      const dx = p.x - 6.2;
      const dz = p.z - 1.8;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const hx = 2.29 + 0.35;
      const hz = 1.1 + 0.35;
      if (Math.abs(lx) < hx && Math.abs(lz) < hz) {
        const pushX = hx - Math.abs(lx);
        const pushZ = hz - Math.abs(lz);
        let rx = dx;
        let rz = dz;
        if (pushZ < pushX) {
          const s = lz >= 0 ? 1 : -1;
          const nlz = s * hz;
          rx = lx * cos + nlz * sin + 6.2 - p.x;
          rz = -lx * sin + nlz * cos + 1.8 - p.z;
          p.x += rx;
          p.z += rz;
        } else {
          const s = lx >= 0 ? 1 : -1;
          const nlx = s * hx;
          rx = nlx * cos + lz * sin + 6.2 - p.x;
          rz = -nlx * sin + lz * cos + 1.8 - p.z;
          p.x += rx;
          p.z += rz;
        }
      }
    }
    // berm rectangle (local -6.9,0 size 4.4 x 8.0 -> world z -15..-7)
    if (p.x > -9.45 && p.x < -4.35 && p.z > -15.35 && p.z < -6.65) {
      const dl = p.x + 9.45;
      const dr = -4.35 - p.x;
      const dn = p.z + 15.35;
      const ds = -6.65 - p.z;
      const m = Math.min(dl, dr, dn, ds);
      if (m === dl) p.x = -9.45;
      else if (m === dr) p.x = -4.35;
      else if (m === dn) p.z = -15.35;
      else p.z = -6.65;
    }
    // terrain boulders inside the operational disc
    for (let i = 0; i < TERRAIN_COLLIDERS.length; i += 1) {
      const c = TERRAIN_COLLIDERS[i];
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < c.r * c.r && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        p.x = c.x + (dx / d) * c.r;
        p.z = c.z + (dz / d) * c.r;
      }
    }
  }

  _updateGait(dt) {
    const d = this.props;
    const speedN = clamp(this.speed / this.walkSpeed, 0, 1.6);
    const moving = this.speed > 0.06 && !this.clip;
    const fwd = this._forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    // proper local +X (right) for this yaw convention: fwd=(sin,0,cos)
    const right = this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const airborne = this.jump ? this.jump.y : 0;
    const ankle = d.ankle;

    // Stride shortens at low speed and in a crouch so slow steps are not
    // full-length lunges, and heel strike stays inside the leg's reach.
    const strideBase = d.thigh * 1.24;
    const stride = strideBase * clamp(0.45 + 0.62 * speedN, 0.45, 1.18) * (1 - 0.4 * this.crouch);
    const stepHeight = 0.075 * d.S * clamp(speedN, 0.35, 1.25);

    const startSwing = (leg, dur) => {
      leg.inSwing = true;
      leg.pendingSwing = false;
      leg.swingT = 0;
      leg.swingDur = dur;
      leg.swingFrom.copy(leg.planted);
      leg.swingYaw = this.yaw;
      leg.pitch = moving ? 0.3 : leg.pitch;
    };

    // first step from rest: the right foot steps forward first
    if (moving && !this._wasMoving && !this.clip) {
      this.legs[1].pendingSwing = true;
    }
    this._wasMoving = moving;

    for (let i = 0; i < 2; i += 1) {
      const leg = this.legs[i];
      const foot = this.frame.feet[i];
      foot.pole = null;

      if (!leg.hasPlant) {
        leg.planted.copy(leg.target);
        leg.hasPlant = true;
      }

      if (!moving) {
        /* --- settle: finish any swing, then step feet back under the hips.
           Feet are never lerped across the ground (that read as skating). --- */
        const stagger = (i === 0 ? 0.035 : -0.035) * d.S;
        const idleX = this.rootPos.x + right.x * leg.side * d.hipX + fwd.x * stagger;
        const idleZ = this.rootPos.z + right.z * leg.side * d.hipX + fwd.z * stagger;
        if (leg.inSwing) {
          // finish the step to the landing spot chosen for this swing
          leg.swingT += dt / leg.swingDur;
          const t = clamp(leg.swingT, 0, 1);
          leg.target.set(
            leg.swingFrom.x + (leg.next.x - leg.swingFrom.x) * smooth(t),
            leg.swingFrom.y,
            leg.swingFrom.z + (leg.next.z - leg.swingFrom.z) * smooth(t)
          );
          leg.footY = stepHeight * 0.7 * Math.pow(Math.sin(Math.PI * t), 0.9);
          leg.pitch *= Math.exp(-8 * dt);
          if (leg.swingT >= 1) {
            leg.inSwing = false;
            leg.planted.copy(leg.next);
            leg.planted.y = this.groundY + ankle;
            leg.target.copy(leg.planted);
            leg.plantYaw = this.yaw;
            leg.footY = 0;
            leg.footStrike = true;
          }
        } else {
          const dx = leg.planted.x - idleX;
          const dz = leg.planted.z - idleZ;
          if (dx * dx + dz * dz > 0.0036) {
            leg.next.set(idleX, this.groundY + ankle, idleZ);
            startSwing(leg, 0.3);
          } else {
            leg.target.copy(leg.planted);
            leg.footY = 0;
            leg.pitch *= Math.exp(-8 * dt);
          }
        }
      } else if (leg.inSwing) {
        /* --- swing: landing spot is recomputed every frame from current
           yaw/speed, so turns mid-step land in front of the body --- */
        leg.swingT += dt / leg.swingDur;
        const t = clamp(leg.swingT, 0, 1);
        const remaining = (1 - t) * leg.swingDur;
        const advance = this.speed * remaining + stride * 0.5;
        const landX = this.rootPos.x + fwd.x * advance + right.x * leg.side * d.hipX;
        const landZ = this.rootPos.z + fwd.z * advance + right.z * leg.side * d.hipX;
        leg.next.set(landX, this.groundY + ankle, landZ);
        leg.target.set(
          leg.swingFrom.x + (landX - leg.swingFrom.x) * smooth(t),
          leg.swingFrom.y,
          leg.swingFrom.z + (landZ - leg.swingFrom.z) * smooth(t)
        );
        leg.footY = stepHeight * Math.pow(Math.sin(Math.PI * t), 0.85);
        // toe-off plantarflexion releasing into dorsiflexion for heel strike
        leg.pitch = lerp(0.3, -0.22, smooth(t));
        if (leg.swingT >= 1) {
          leg.inSwing = false;
          leg.planted.set(landX, this.groundY + ankle, landZ);
          leg.target.copy(leg.planted);
          leg.plantYaw = this.yaw;
          leg.footY = 0;
          leg.pitch = -0.22;
          leg.footStrike = true;
        }
      } else {
        /* --- stance: foot stays planted in the world until the body has
           travelled half a stride past it --- */
        const offF =
          (leg.planted.x - this.rootPos.x) * fwd.x + (leg.planted.z - this.rootPos.z) * fwd.z;
        leg.target.copy(leg.planted);
        leg.footY = 0;
        const st = clamp(0.5 - offF / stride, 0, 1);
        // heel strike (toe up) -> flat -> toe off (toe down)
        leg.pitch =
          st < 0.16 ? lerp(-0.22, -0.02, st / 0.16) : lerp(-0.02, 0.3, (st - 0.16) / 0.84);
        // a sharp heading change replants both feet instead of stretching
        // the stance leg across the turn
        let yawErr = this.targetYaw - this.yaw;
        while (yawErr > Math.PI) yawErr -= Math.PI * 2;
        while (yawErr < -Math.PI) yawErr += Math.PI * 2;
        if (leg.pendingSwing || offF < -stride * 0.5 || Math.abs(yawErr) > 1.9) {
          const v = Math.max(this.speed, this.walkSpeed * 0.55);
          startSwing(leg, clamp(stride / v, 0.16, 0.55));
        }
      }

      foot.target.copy(leg.target);
      foot.target.y = this.groundY + ankle + leg.footY + airborne;
      foot.yaw = leg.inSwing ? this.yaw : leg.plantYaw;
      foot.pitch = leg.pitch;

      if (leg.footStrike) {
        leg.footStrike = false;
        if (this.emit) {
          this.emit('footstep', {
            foot: leg.side > 0 ? 'right' : 'left',
            position: leg.target.clone(),
            speed: this.speed,
          });
        }
      }
    }

    // gaitPhase is derived from the left leg for the arm swing / bob in
    // _applyBasePose: stance 0..0.5, swing 0.5..1.
    const leg0 = this.legs[0];
    if (leg0.inSwing) {
      this.gaitPhase = 0.5 + 0.5 * clamp(leg0.swingT, 0, 1);
    } else {
      const offF =
        (leg0.planted.x - this.rootPos.x) * fwd.x + (leg0.planted.z - this.rootPos.z) * fwd.z;
      this.gaitPhase = clamp(0.5 - offF / stride, 0, 0.5);
    }
  }

  _updateCrouch(dt, input) {
    const want = input.crouch && !this.clip ? 1 : 0;
    this.crouchTarget = want;
    this.crouch = damp(this.crouch, want, 8, dt);
  }

  _updateJump(dt, groundY) {
    this.landDip *= Math.exp(-7 * dt);
    if (this.jump) {
      // sub-step the ballistic arc so height is fps-independent
      const steps = 3;
      const h = dt / steps;
      for (let s = 0; s < steps; s += 1) {
        this.jump.vy -= 1.62 * h; // lunar gravity
        this.jump.y += this.jump.vy * h;
      }
      if (this.jump.y <= 0) {
        this.jump = null;
        this.landDip = 0.09 * this.props.S;
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Poses                                                               */
  /* ------------------------------------------------------------------ */

  /** Shoulder joint position, approximated in world space. */
  shoulderWorld(side, out = new THREE.Vector3()) {
    const d = this.props;
    const height = d.hipY + this.frame.pelvis.y + d.spine + d.chest + d.shoulderY;
    const az = this.yaw;
    const fx = Math.sin(az);
    const fz = Math.cos(az);
    const rx = Math.cos(az);
    const rz = -Math.sin(az);
    const sideX = side < 0 ? -1 : 1;
    out.set(
      this.rootPos.x + rx * sideX * d.shoulderX + fx * 0.02,
      this.rootPos.y + height + (this.jump ? this.jump.y : 0),
      this.rootPos.z + rz * sideX * d.shoulderX + fz * 0.02
    );
    return out;
  }

  /** Convert a root-frame offset to a world position. */
  localToWorld(offset, out = new THREE.Vector3()) {
    const az = this.yaw;
    const fx = Math.sin(az);
    const fz = Math.cos(az);
    const rx = Math.cos(az);
    const rz = -Math.sin(az);
    out.set(
      this.rootPos.x + fx * offset.z + rx * offset.x,
      this.rootPos.y + offset.y,
      this.rootPos.z + fz * offset.z + rz * offset.x
    );
    return out;
  }

  _applyBasePose() {
    const f = this.frame;
    const d = this.props;
    const S = d.S;
    const breathe = Math.sin(this.time * 1.15) * 0.5 + 0.5;
    f.breathe = breathe;
    const cycle = this.gaitPhase * Math.PI * 2;
    const speedBlend = smooth(clamp(this.speed / Math.max(this.walkSpeed, 0.01), 0, 1));
    const moving = this.speed > 0.05;
    const speedN = clamp(this.speed / this.walkSpeed, 0, 1.4);

    // pelvis: lunar bob (once per step) plus a slow drift
    const bob = moving
      ? Math.sin(cycle * 2 - 0.55) * 0.022 * S * speedN
      : Math.sin(this.time * 0.7) * 0.006 * S;
    // A small permanent hip drop keeps the knees flexed. The suit's leg chain
    // is exactly ground-length when the hips are level, which used to lock the
    // IK into a stiff, straight-legged stance.
    const kneeFlex = KNEE_FLEX * S;
    const crouchDrop = -this.crouch * 0.26 * S;
    f.pelvis.y =
      kneeFlex + bob + crouchDrop - this.landDip + (this.jump ? this.jump.y : 0);

    // torso lean is shared between pelvis and chest; the head counter-pitches
    // so the helmet keeps looking at the horizon instead of the toes
    const lean = (moving ? 0.1 + 0.1 * speedN : 0.015) + this.crouch * 0.3;
    f.pelvis.pitch = lean * 0.55;
    f.pelvis.roll = (moving ? Math.sin(cycle) * 0.055 : Math.sin(this.time * 0.55) * 0.018) * (1 + speedN);
    f.chest.yaw = moving ? -Math.sin(cycle) * 0.085 * speedN : Math.sin(this.time * 0.4) * 0.02;
    f.chest.pitch = lean * 0.45 + breathe * 0.012;
    f.chest.roll = -f.pelvis.roll * 0.5;
    f.head.pitch = -lean * 0.62 + (moving ? -0.02 : 0);
    // head looks toward the direction of travel while moving, wanders at idle
    let headYawTarget = Math.sin(this.time * 0.31) * 0.09 * (1 - speedBlend);
    if (this.speed > 0.1) {
      let diff = this._moveYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      headYawTarget += clamp(diff, -0.7, 0.7) * 0.55 * speedBlend;
    }
    this._headYaw = damp(this._headYaw, headYawTarget, 5, this._dt || 1 / 60);
    f.head.yaw = this._headYaw;

    // arms: counterphase to the same-side leg, blended in with speed
    const armLen = d.upperArm + d.foreArm;
    const stride = d.thigh * 1.24;
    for (let i = 0; i < 2; i += 1) {
      const hand = f.hands[i];
      hand.world = null;
      // opposite leg's phase (arm i=0 is left, opposite leg is legs[1])
      const oppPhase = (this.gaitPhase + ((i === 0 ? 1 : 0) * 0.5)) % 1;
      const legFwd =
        oppPhase < 0.5
          ? stride * (0.5 - 2 * oppPhase)
          : stride * (-0.5 + 2 * (oppPhase - 0.5));
      const swing = -legFwd * 0.55 * speedBlend;
      const idleSway = Math.sin(this.time * 0.8 + i * 2.1) * 0.012 * (1 - speedBlend);
      const side = i === 0 ? -1 : 1;

      let dx;
      let dy;
      let dz;
      if (this.carrying && i === 0) {
        // left arm holds the canister against the hip
        dx = side * 0.03;
        dy = -armLen * 0.82;
        dz = 0.12;
      } else if (this.crouch > 0.05) {
        dx = side * 0.04;
        dy = -armLen * 0.62;
        dz = 0.26;
      } else {
        dx = side * 0.045;
        dy = -armLen * 0.84;
        dz = swing + idleSway;
      }
      // never ask the arm IK for more than it can reach
      const len = Math.hypot(dx, dy, dz);
      const maxLen = armLen * 0.92;
      if (len > maxLen) {
        dx *= maxLen / len;
        dy *= maxLen / len;
        dz *= maxLen / len;
      }
      // damp toward the desired offset so branch changes (carry/crouch/
      // reversal) can never snap a hand across the body in one frame
      const k = 1 - Math.exp(-14 * (this._dt || 1 / 60));
      hand.offset.x += (dx - hand.offset.x) * k;
      hand.offset.y += (dy - hand.offset.y) * k;
      hand.offset.z += (dz - hand.offset.z) * k;
    }

    // stowed sampling hardware
    f.tool.visible = false;
    f.canister.visible = this.carrying;
    f.canister.sealed = this.carrying;
    f.canister.mode = this.carrying ? 'hip' : 'none';
  }

  _applyClip(clip, t, groundY) {
    const f = this.frame;
    if (clip.name === 'kneelSample') this._applyKneelClip(clip, t, groundY);
    else if (clip.name === 'deliver') this._applyDeliverClip(clip, t, groundY);
  }

  _fire(clip, key, name, payload) {
    if (clip.fired[key]) return;
    clip.fired[key] = true;
    if (this.emit) this.emit(name, payload || {});
    const data = clip.data || {};
    const callback = {
      toolDeployed: data.onToolDeployed,
      toolUsed: data.onToolUsed,
      canisterSealed: data.onSeal,
      sampleDelivered: data.onDeliver,
    }[name];
    if (callback) callback(payload || {});
  }

  /**
   * Kneel -> deploy sampler -> drive -> withdraw -> seal -> stand up.
   */
  _applyKneelClip(clip, t, groundY) {
    const f = this.frame;
    const d = this.props;
    const data = clip.data || {};
    const site = data.site || this.rootPos;
    const work = data.workSpot || this.rootPos;
    const facing = data.facing ?? this.yaw;

    // step into the work position (dt-based so it is fps-independent);
    // locomotion turns the body toward targetYaw during the clip
    const settle = clamp(t / 0.14, 0, 1);
    this.rootPos.lerp(work, smooth(settle) * (1 - Math.exp(-7 * (this._dt || 1 / 60))));
    this.targetYaw = facing;

    const kneel = smooth(clamp((t - 0.14) / 0.16, 0, 1));
    const stand = smooth(clamp((t - 0.84) / 0.16, 0, 1));
    const crouchAmount = kneel * (1 - stand);

    f.pelvis.y = KNEE_FLEX * d.S - 0.4 * d.S * crouchAmount + (this.jump ? this.jump.y : 0);
    f.breathe = 0.5 + 0.5 * Math.sin(this.time * 1.15);
    f.pelvis.pitch = 0.34 * crouchAmount;
    f.pelvis.roll = 0.1 * crouchAmount;
    f.chest.pitch = 0.3 * crouchAmount;
    f.chest.yaw = 0;
    f.chest.roll = -0.06 * crouchAmount;
    f.head.pitch = -0.28 * crouchAmount;

    // planted foot (forward) and kneeling leg (rear, shin flat on the ground).
    // Feet blend from their pre-clip plants into the pose and back out, so
    // applying the clip never teleports a boot.
    const az = facing;
    const fx = Math.sin(az);
    const fz = Math.cos(az);
    const ankle = d.ankle;
    const footF = f.feet[0];
    const footB = f.feet[1];
    const blendIn = smooth(clamp((t - 0.08) / 0.2, 0, 1));
    const blendOut = smooth(clamp((t - 0.86) / 0.12, 0, 1));
    const footBlend = blendIn * (1 - blendOut);
    const arc = Math.sin(Math.PI * blendIn) * (1 - blendOut) * 0.07 + Math.sin(Math.PI * blendOut) * 0.05;
    const fromF = clip.footFrom ? clip.footFrom[0] : footF.target;
    const fromB = clip.footFrom ? clip.footFrom[1] : footB.target;
    const frontX = work.x + fx * 0.28;
    const frontZ = work.z + fz * 0.28;
    const rearDist = 0.05 + d.shin * 0.95;
    const rearX = work.x - fx * rearDist;
    const rearZ = work.z - fz * rearDist;
    // standing back up steps the feet to under the hips at the current root
    // (not back to the pre-clip spot, which the root has since left)
    const prx = Math.cos(az);
    const prz = -Math.sin(az);
    const standFX = this.rootPos.x + prx * -1 * d.hipX + fx * 0.035 * d.S;
    const standFZ = this.rootPos.z + prz * -1 * d.hipX + fz * 0.035 * d.S;
    const standBX = this.rootPos.x + prx * 1 * d.hipX - fx * 0.035 * d.S;
    const standBZ = this.rootPos.z + prz * 1 * d.hipX - fz * 0.035 * d.S;
    let posFX;
    let posFZ;
    let posBX;
    let posBZ;
    if (blendOut > 0) {
      posFX = frontX + (standFX - frontX) * blendOut;
      posFZ = frontZ + (standFZ - frontZ) * blendOut;
      posBX = rearX + (standBX - rearX) * blendOut;
      posBZ = rearZ + (standBZ - rearZ) * blendOut;
    } else {
      posFX = fromF.x + (frontX - fromF.x) * blendIn;
      posFZ = fromF.z + (frontZ - fromF.z) * blendIn;
      posBX = fromB.x + (rearX - fromB.x) * blendIn;
      posBZ = fromB.z + (rearZ - fromB.z) * blendIn;
    }
    footF.target.set(posFX, groundY + ankle + arc, posFZ);
    footF.yaw = az;
    footF.pitch = 0.06 * footBlend;
    footF.pole = null;
    footB.target.set(posBX, groundY + ankle + arc, posBZ);
    footB.yaw = az;
    // kneeling rear foot: toes pointed back (plantarflexed), knee pole down-back
    footB.pitch = 1.05 * footBlend;
    if (!footB.pole) footB.pole = new THREE.Vector3();
    footB.pole.set(-fx * 0.45, -0.85, -fz * 0.45).normalize();

    // right hand drives the core sampler
    const armLen = d.upperArm + d.foreArm;
    const rightHand = f.hands[1];
    const leftHand = f.hands[0];
    let handHeight = 0.78;
    let toolVisible = false;
    let toolProgress = 0;
    let spin = 0;

    if (t < 0.3) {
      handHeight = lerp(0.86, 0.78, clamp(t / 0.3, 0, 1));
    } else if (t < 0.4) {
      handHeight = lerp(0.78, 0.5, smooth(clamp((t - 0.3) / 0.1, 0, 1)));
      toolVisible = true;
      this._fire(clip, 'deploy', 'toolDeployed', { site });
    } else if (t < 0.62) {
      const drive = clamp((t - 0.4) / 0.22, 0, 1);
      handHeight = lerp(0.5, 0.44, drive);
      toolProgress = drive;
      toolVisible = true;
      spin = drive * 26;
      this._fire(clip, 'use', 'toolUsed', { site });
    } else if (t < 0.74) {
      const pull = clamp((t - 0.62) / 0.12, 0, 1);
      handHeight = lerp(0.44, 0.74, smooth(pull));
      toolVisible = true;
      toolProgress = 1;
    } else {
      // capping the canister: right hand travels from a low carry point
      // toward the left shoulder (seal hand height is pelvis-relative)
      const seal = clamp((t - 0.74) / 0.1, 0, 1);
      toolVisible = false;
      const leftTarget = this._tmpB;
      this.shoulderWorld(-1, leftTarget);
      this.localToWorld(
        { x: -0.16, y: d.hipY + f.pelvis.y - armLen * 0.6, z: 0.26 },
        this._tmpC
      );
      const rw = rightHand.world || (rightHand.world = new THREE.Vector3());
      rw.copy(this._tmpC).lerp(leftTarget, seal * 0.55);
      this._fire(clip, 'seal', 'canisterSealed', { site });
    }

    if (t < 0.74) {
      const rw = rightHand.world || (rightHand.world = new THREE.Vector3());
      rw.set(site.x, groundY + handHeight, site.z);
    }

    // left hand steadies on the knee, then holds the canister
    leftHand.world = null;
    leftHand.offset.set(-0.03, -armLen * 0.58, 0.26 - 0.06 * crouchAmount);
    if (t > 0.66) {
      leftHand.offset.set(-0.02, -armLen * 0.62, 0.3);
    }

    f.tool.visible = toolVisible;
    f.tool.progress = toolProgress;
    f.tool.spin = spin;
    f.canister.visible = t > 0.66;
    f.canister.sealed = t >= 0.74;
    f.canister.mode = t > 0.66 && t < 0.84 ? 'hand' : t >= 0.84 ? 'hip' : 'none';

    if (t > 0.3 && t < 0.84) this._setState(EVA_STATES.TOOL);
    else if (t >= 0.84) this._setState(EVA_STATES.STAND);
  }

  /**
   * Hand the sealed canister to the analysis station.
   */
  _applyDeliverClip(clip, t, groundY) {
    const f = this.frame;
    const d = this.props;
    const data = clip.data || {};
    const station = data.station || this.rootPos;
    const facing = data.facing ?? this.yaw;
    const armLen = d.upperArm + d.foreArm;

    this.targetYaw = facing;

    const reach = smooth(clamp((t - 0.15) / 0.3, 0, 1));
    const retract = smooth(clamp((t - 0.65) / 0.35, 0, 1));

    f.pelvis.y = KNEE_FLEX * d.S;
    f.breathe = 0.5 + 0.5 * Math.sin(this.time * 1.15);
    f.pelvis.pitch = 0.02;
    f.pelvis.roll = 0;
    f.chest.pitch = 0.05 + 0.1 * reach;
    f.chest.yaw = 0;
    f.chest.roll = 0;
    f.head.pitch = -0.12 * reach;

    const rightHand = f.hands[1];
    const leftHand = f.hands[0];
    rightHand.world = null;
    leftHand.world = null;

    const reachTarget = this._tmpB.set(station.x, groundY + 1.06, station.z);
    rightHand.offset.set(0.045, -armLen * 0.82 + reach * 0.1, 0.12 + reach * 0.42);
    if (reach > 0.02 && retract < 0.98) {
      // clamp the reach to what the arm can actually extend to
      const shoulder = this.shoulderWorld(1, this._tmpC);
      const clamped = this._tmpA.copy(reachTarget).sub(shoulder);
      const len = clamped.length();
      const maxLen = armLen * 0.85;
      if (len > maxLen) clamped.multiplyScalar(maxLen / len);
      clamped.add(shoulder);
      const rw = rightHand.world || (rightHand.world = new THREE.Vector3());
      rw.copy(shoulder).lerp(clamped, reach);
    }
    leftHand.offset.set(-0.045, -armLen * 0.86, 0.06);

    f.tool.visible = false;
    f.canister.visible = true;
    f.canister.sealed = true;
    if (t > 0.45) {
      f.canister.mode = 'station';
      f.canister.stationPos.copy(station);
      this._fire(clip, 'deliver', 'sampleDelivered', { site: data.site });
    } else {
      f.canister.mode = 'hand';
    }
  }
}

export default AstronautController;
