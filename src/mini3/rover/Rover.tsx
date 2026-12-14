import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Interactive } from '../core/interaction';
import { getTreadPrintTexture } from '../core/textures';
import { RoverChassis } from './RoverChassis';
import { RoverCabin } from './RoverCabin';
import { RoverEquipment } from './RoverEquipment';
import { RoverWheel } from './RoverWheel';
import { ROVER, WHEEL_POSITIONS } from './roverDims';
import type { RoverHandle, RoverProps } from './roverTypes';
import type { Vec3 } from '../core/types';

/**
 * SELENE lunar survey rover.
 *
 * A four-seat, car-sized rover: 4.62 m long, 2.30 m across the tyres, 2.34 m
 * to the top of the camera mast. It is a vehicle, not a truck - there is no
 * cargo bed, and every piece of equipment is sized to what a crew of four
 * would actually carry.
 *
 * The component owns no player controller. The host positions it with the
 * `position`/`rotation` props, or drives it through the imperative handle:
 *
 * ```tsx
 * const rover = useRef<RoverHandle>(null);
 * <Rover ref={rover} position={[6, 0, 6]} onInteract={handleInteract} />
 * rover.current?.setDrive(1.4, 0.25);
 * ```
 */
export const Rover = forwardRef<RoverHandle, RoverProps>(function Rover(props, ref) {
  const {
    position = [0, 0, 0],
    rotation = 0,
    scale = 1,
    active = false,
    headlights = true,
    showTracks = false,
    onInteract,
    steer: steerProp = 0,
    wheelSpin: wheelSpinProp = 0,
  } = props;

  const bodyRef = useRef<THREE.Group>(null);
  const steerRefs = useRef<Array<THREE.Group | null>>([]);
  const spinRefs = useRef<Array<THREE.Group | null>>([]);
  const steerRef = useRef(steerProp);
  const speedRef = useRef(0);
  const spinRef = useRef(wheelSpinProp);

  const [isActive, setIsActive] = useState(active);
  const [lightsOn, setLightsOn] = useState(headlights);
  const [tracksOn, setTracksOn] = useState(showTracks);

  const pose = useRef({
    position: new THREE.Vector3(position[0], position[1], position[2]),
    yaw: rotation,
  });
  const lastPropPose = useRef({ position: [...position] as Vec3, yaw: rotation });

  // The host may teleport the rover by changing its props.
  useEffect(() => {
    const prev = lastPropPose.current;
    const moved =
      Math.abs(prev.position[0] - position[0]) > 1e-4 ||
      Math.abs(prev.position[1] - position[1]) > 1e-4 ||
      Math.abs(prev.position[2] - position[2]) > 1e-4 ||
      Math.abs(prev.yaw - rotation) > 1e-4;
    if (moved) {
      pose.current.position.set(position[0], position[1], position[2]);
      pose.current.yaw = rotation;
      lastPropPose.current = { position: [...position], yaw: rotation };
    }
  }, [position, rotation]);

  useEffect(() => setIsActive(active), [active]);
  useEffect(() => setLightsOn(headlights), [headlights]);
  useEffect(() => setTracksOn(showTracks), [showTracks]);

  /* ---------------- tyre track trail ---------------- */

  const TRAIL_MAX = 48;
  const trailLeft = useRef<THREE.InstancedMesh>(null);
  const trailRight = useRef<THREE.InstancedMesh>(null);
  const trailPoints = useRef<Array<{ p: THREE.Vector3; yaw: number }>>([]);
  const travelSinceMark = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const trailMat = useMemo(() => {
    const map = getTreadPrintTexture().clone();
    map.needsUpdate = true;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1, 2);
    return new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 1,
      metalness: 0,
      opacity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
  }, []);

  const trailGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.34, 0.86);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  const refreshTrail = useCallback(() => {
    const left = trailLeft.current;
    const right = trailRight.current;
    if (!left || !right) return;
    const pts = trailPoints.current;
    for (let i = 0; i < TRAIL_MAX; i++) {
      const item = pts[i];
      if (!item) {
        dummy.position.set(0, -999, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        left.setMatrixAt(i, dummy.matrix);
        right.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const rightVec = new THREE.Vector3(Math.sin(item.yaw), 0, Math.cos(item.yaw));
      for (const [mesh, sign] of [
        [left, -1],
        [right, 1],
      ] as const) {
        dummy.position.copy(item.p).addScaledVector(rightVec, sign * ROVER.trackHalf);
        dummy.position.y += 0.012;
        dummy.rotation.set(0, item.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
    }
    left.instanceMatrix.needsUpdate = true;
    right.instanceMatrix.needsUpdate = true;
    left.count = Math.min(pts.length, TRAIL_MAX);
    right.count = Math.min(pts.length, TRAIL_MAX);
  }, [dummy]);

  useEffect(
    () => () => {
      trailMat.dispose();
      trailGeo.dispose();
    },
    [trailMat, trailGeo],
  );

  /* ---------------- driving ---------------- */

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const body = bodyRef.current;
    if (!body) return;

    const speed = speedRef.current;
    const steer = steerRef.current;

    if (Math.abs(speed) > 1e-4) {
      // Bicycle model: steering changes the heading, the host owns the throttle.
      const wheelbase = ROVER.frontAxle - ROVER.rearAxle;
      const yawRate = (speed / wheelbase) * Math.tan(steer);
      pose.current.yaw += yawRate * dt;
      const forward = new THREE.Vector3(
        Math.cos(pose.current.yaw),
        0,
        -Math.sin(pose.current.yaw),
      );
      pose.current.position.addScaledVector(forward, speed * dt);

      spinRef.current -= (speed * dt) / ROVER.wheelRadius;

      if (tracksOn) {
        travelSinceMark.current += Math.abs(speed * dt);
        if (travelSinceMark.current > 0.62) {
          travelSinceMark.current = 0;
          trailPoints.current.unshift({
            p: pose.current.position.clone(),
            yaw: pose.current.yaw,
          });
          if (trailPoints.current.length > TRAIL_MAX) trailPoints.current.pop();
          refreshTrail();
        }
      }
    }

    body.position.copy(pose.current.position);
    body.rotation.y = pose.current.yaw;
    body.scale.setScalar(scale);

    for (let i = 0; i < WHEEL_POSITIONS.length; i++) {
      const steerGroup = steerRefs.current[i];
      if (steerGroup) steerGroup.rotation.y = WHEEL_POSITIONS[i].steerable ? steer : 0;
      const spinGroup = spinRefs.current[i];
      if (spinGroup) spinGroup.rotation.z = spinRef.current;
    }
  });

  useImperativeHandle(
    ref,
    (): RoverHandle => ({
      setPose(next, yaw) {
        pose.current.position.set(next[0], next[1], next[2]);
        if (typeof yaw === 'number') pose.current.yaw = yaw;
      },
      getPose() {
        return {
          position: [pose.current.position.x, pose.current.position.y, pose.current.position.z],
          yaw: pose.current.yaw,
        };
      },
      setDrive(speed, steer = 0) {
        speedRef.current = speed;
        steerRef.current = steer;
      },
      stop() {
        speedRef.current = 0;
      },
      setLights(on) {
        setLightsOn(on);
      },
      setActive(on) {
        setIsActive(on);
      },
      setTrackTrail(on) {
        setTracksOn(on);
      },
      dispose() {
        speedRef.current = 0;
        trailPoints.current = [];
        refreshTrail();
      },
    }),
    [refreshTrail],
  );

  return (
    <group>
      {/* tyre impressions live in the parent space, not on the rover */}
      <instancedMesh
        ref={trailLeft}
        args={[trailGeo, trailMat, TRAIL_MAX]}
        frustumCulled={false}
        renderOrder={2}
      />
      <instancedMesh
        ref={trailRight}
        args={[trailGeo, trailMat, TRAIL_MAX]}
        frustumCulled={false}
        renderOrder={2}
      />

      <group ref={bodyRef}>
        <Interactive id="rover" label="Survey rover" kind="rover" onInteract={onInteract} data={{ asset: 'LRV-01' }}>
          <RoverChassis />
          <RoverCabin lightsOn={lightsOn} active={isActive} onInteract={onInteract} />
          <RoverEquipment lightsOn={lightsOn} active={isActive} onInteract={onInteract} />

          {WHEEL_POSITIONS.map((w, i) => (
            <group
              key={i}
              ref={(el) => {
                steerRefs.current[i] = el;
              }}
              position={w.position}
            >
              <RoverWheel
                position={[0, 0, 0]}
                radius={ROVER.wheelRadius}
                width={ROVER.tyreWidth}
                onSpinGroup={(g) => {
                  spinRefs.current[i] = g;
                }}
              />
            </group>
          ))}
        </Interactive>
      </group>
    </group>
  );
});
