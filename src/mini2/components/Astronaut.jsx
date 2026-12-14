/**
 * Astronaut component.
 *
 * Renders one EVA crew member and drives its rig from an
 * `AstronautController` frame. The component owns no gameplay rules - it is
 * a pure view over the controller, which makes it reusable for NPCs, ghost
 * replays and cut-scene blocking.
 *
 * Props
 *   controller  AstronautController instance (required)
 *   id          stable id used for the rig name
 *   height      stature in metres (default 1.78)
 *   build       'lean' | 'broad' silhouette
 *   variant     'ivory' | 'slate' suit variant
 *   name/role   printed on the name tape and mission patch
 *   visible     hide the character without unmounting it
 *   active      the controlled character (drives the camera target)
 */

import { useMemo, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { buildAstronautRig, applyAstronautPose } from '../rig/buildRig.js';

export function Astronaut({
  controller,
  id = 'crew',
  height,
  build,
  variant = 'ivory',
  name = 'CREW',
  role = 'EVA',
  visible = true,
  active = false,
  priority = 0,
}) {
  // single source of truth: derive the rig from the controller's own props
  // unless the host explicitly overrides them
  const rigHeight = height ?? (controller && controller.props ? controller.props.height : 1.78);
  const rigBuild = build ?? (controller && controller.props ? controller.props.build : 'lean');
  const rig = useMemo(
    () => buildAstronautRig({ id, height: rigHeight, build: rigBuild, variant, name, role }),
    [id, rigHeight, rigBuild, variant, name, role]
  );

  useEffect(() => {
    // expose the rig so hosts (and the module's own tooling) can inspect it
    if (controller) controller.rig = rig;
    return () => {
      if (controller && controller.rig === rig) controller.rig = null;
      if (rig.root.userData.dispose) rig.root.userData.dispose();
    };
  }, [rig, controller]);

  const applied = useRef(false);

  useEffect(() => {
    rig.root.visible = visible;
  }, [rig, visible]);

  useFrame((state, dt) => {
    if (!controller || !visible) return;
    applyAstronautPose(rig, controller.frame);
    applied.current = true;
  }, priority);

  return <primitive object={rig.root} />;
}

export default Astronaut;
