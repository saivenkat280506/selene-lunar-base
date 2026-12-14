/**
 * EVAController - the Mini 2 gameplay component.
 *
 * Drop it inside the host's <Canvas> and it owns the living crew: movement,
 * camera follow, the surface science loop and every callback the rest of the
 * game listens to.
 *
 * It deliberately renders NO shell, NO rover and NO base hardware, and no
 * HUD - those belong to Mini 1, Mini 3 and Mini 4.
 *
 * Props (all optional except `characters`):
 *
 *   characters          [{ id, name, role, height, build, variant,
 *                          startPosition:[x,y,z], startYaw }]
 *   activeCharacterId   controlled character (defaults to the first)
 *   bounds              { minX, maxX, minZ, maxZ } walkable rectangle
 *   groundY             ground height (default 0)
 *   labStation          { position:[x,y,z], radius, label } delivery target
 *   sampleSites         [{ id, label, hint, position, profile }] (optional)
 *   controls            { keyboard, pointer, touch, overlay, sprint, jump, crouch }
 *   speed               { walk, run }
 *   camera              { distance, height, elevation, azimuth }
 *   internalLighting    add the module's own sun/fill (default true)
 *   environment         add the procedural lunar IBL (default true)
 *   showFootprints      record the trail (default true)
 *   showMarkers         draw the site markers (default true)
 *   showLabMarker       draw the analysis station marker (default true)
 *   reducedMotion       override the prefers-reduced-motion detection
 *   autoStartEVA        fire onExitRover/onEVAStart on mount (default true)
 *
 * Callbacks:
 *   onExitRover({ astronautId })          crew leaves the rover
 *   onEVAStart({ astronautId })
 *   onEVAEnd({ astronautId })
 *   onSampleCollected({ astronautId, siteId, canisterId, composition, ... })
 *   onAnalysisComplete({ astronautId, siteId, canisterId, analysis, grade, ... })
 *   onSampleDelivered({ ... })
 *   onSiteDiscovered({ ... })
 *   onEvent(type, payload)               every mission event
 */

import {
  forwardRef,
  useMemo,
  useRef,
  useEffect,
  useCallback,
  useState,
  useImperativeHandle,
} from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';

import { AstronautController } from '../rig/AstronautController.js';
import { EVAQuest } from '../core/evaQuest.js';
import { defaultSites } from '../core/sites.js';
import { SELENE_EVENTS, missionBus } from '../core/events.js';
import { useEVAInput } from '../core/useEVAInput.js';
import { evaInput, readEVAInput } from '../core/inputState.js';
import { useReducedMotion } from '../core/useReducedMotion.js';
import { createLunarEnvironment } from '../geom/environment.js';
import { Astronaut } from './Astronaut.jsx';
import { SampleSite } from './SampleSite.jsx';
import { LabStation } from './LabStation.jsx';
import { FootprintTrail } from './FootprintTrail.jsx';

export const DEFAULT_CHARACTERS = [
  {
    id: 'aria',
    name: 'ARIA',
    role: 'CMD',
    height: 1.78,
    build: 'lean',
    variant: 'ivory',
    startPosition: [2.6, 0, 4.2],
    startYaw: Math.PI,
    primary: true,
  },
  {
    id: 'bo',
    name: 'BO',
    role: 'SURV',
    height: 1.87,
    build: 'broad',
    variant: 'slate',
    startPosition: [4.1, 0, 5.0],
    startYaw: Math.PI * 0.96,
  },
  {
    id: 'jun',
    name: 'JUN',
    role: 'GEO',
    height: 1.7,
    build: 'lean',
    variant: 'sand',
    startPosition: [-4.2, 0, -3.4],
    startYaw: -2.65,
  },
  {
    id: 'mara',
    name: 'MARA',
    role: 'ENG',
    height: 1.82,
    build: 'broad',
    variant: 'signal',
    startPosition: [8.8, 0, 0.2],
    startYaw: -1.0,
  },
];

const DEFAULT_BOUNDS = { minX: -26, maxX: 26, minZ: -26, maxZ: 26 };
const DEFAULT_LAB = { position: [0.2, 0, -4.6], radius: 2.4, label: 'ANALYSIS STATION' };
const DEFAULT_CONTROLS = {
  keyboard: true,
  pointer: true,
  touch: true,
  overlay: true,
  sprint: true,
  jump: true,
  crouch: true,
};
const DEFAULT_SPEED = { walk: 1.15, run: 1.95 };
const DEFAULT_CAMERA = { distance: 4.6, height: 1.12, elevation: 0.26, azimuth: Math.PI };

/** Installs the procedural lunar image based lighting. */
function LunarEnvironment({ enabled = true }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    if (!enabled) return undefined;
    const texture = createLunarEnvironment(gl);
    scene.environment = texture;
    return () => {
      if (scene.environment === texture) scene.environment = null;
      texture.dispose();
    };
  }, [gl, scene, enabled]);
  return null;
}

/**
 * Stable signature for a crew member configuration.
 * Used to decide whether a controller has to be rebuilt or can be reused.
 */
function characterSignature(character) {
  return [
    character.id,
    character.height ?? 1.78,
    character.build ?? 'lean',
    character.variant ?? 'ivory',
    character.name ?? '',
    character.role ?? '',
    (character.startPosition || [0, 0, 0]).join(','),
    character.startYaw ?? 0,
  ].join('|');
}

/**
 * Build one crew controller and wire its animation events to the mission bus.
 */
function createCrewController(character, speed, emitEvent, getTrail, showFootprints) {
  const controller = new AstronautController({
    id: character.id,
    height: character.height ?? 1.78,
    build: character.build ?? 'lean',
    position: character.startPosition ?? [0, 0, 0],
    yaw: character.startYaw ?? 0,
    speed: speed.walk,
    runSpeed: speed.run,
    emit: (kind, payload) => {
      if (kind === 'state') {
        emitEvent(SELENE_EVENTS.ASTRONAUT_STATE, {
          astronautId: character.id,
          state: payload.state,
          previous: payload.previous,
        });
        return;
      }
      if (kind === 'footstep') {
        const trail = getTrail ? getTrail() : null;
        if (trail && showFootprints) {
          trail.add({
            position: payload.position,
            yaw: controller.yaw,
            foot: payload.foot,
          });
        }
        emitEvent(SELENE_EVENTS.FOOTSTEP, {
          astronautId: character.id,
          foot: payload.foot,
          position: payload.position.toArray(),
          speed: payload.speed,
        });
      }
    },
  });
  return controller;
}

export const EVAController = forwardRef(function EVAController(props, ref) {
  const {
    characters = DEFAULT_CHARACTERS,
    activeCharacterId = null,
    bounds = DEFAULT_BOUNDS,
    groundY = 0,
    labStation = DEFAULT_LAB,
    sampleSites = null,
    controls = DEFAULT_CONTROLS,
    speed = DEFAULT_SPEED,
    camera: cameraProps = DEFAULT_CAMERA,
    internalLighting = true,
    environment = true,
    showFootprints = true,
    showMarkers = true,
    showLabMarker = true,
    reducedMotion: reducedMotionProp,
    autoStartEVA = true,
    onExitRover,
    onEVAStart,
    onEVAEnd,
    onSampleCollected,
    onAnalysisComplete,
    onSampleDelivered,
    onSiteDiscovered,
    onEvent,
  } = props;

  const propsRef = useRef(props);
  propsRef.current = props;

  const reduced = useReducedMotion(reducedMotionProp);
  const input = useEVAInput({ enabled: controls.keyboard });
  // the input object is the shared singleton - touch controls read the same state

  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);

  const [activeId, setActiveId] = useState(
    activeCharacterId || (characters[0] && characters[0].id) || null
  );
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  const [evaStarted, setEvaStarted] = useState(false);
  const evaRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const progressRef = useRef(0);

  const trailRef = useRef(null);
  const moveVec = useRef({ x: 0, y: 0 });
  const camState = useRef({
    azimuth: cameraProps.azimuth ?? DEFAULT_CAMERA.azimuth,
    elevation: cameraProps.elevation ?? DEFAULT_CAMERA.elevation,
    distance: cameraProps.distance ?? DEFAULT_CAMERA.distance,
    target: new THREE.Vector3(),
    look: new THREE.Vector3(),
    desired: new THREE.Vector3(),
    snap: true,
  });

  /* ---------------------------------------------------------------- */
  /* Event plumbing                                                     */
  /* ---------------------------------------------------------------- */

  const emit = useCallback((type, payload) => {
    missionBus.emit(type, payload);
    const p = propsRef.current;
    if (p.onEvent) p.onEvent(type, payload);
    switch (type) {
      case SELENE_EVENTS.SAMPLE_COLLECTED:
        if (p.onSampleCollected) p.onSampleCollected(payload);
        break;
      case SELENE_EVENTS.ANALYSIS_COMPLETE:
        if (p.onAnalysisComplete) p.onAnalysisComplete(payload);
        break;
      case SELENE_EVENTS.SAMPLE_DELIVERED:
        if (p.onSampleDelivered) p.onSampleDelivered(payload);
        break;
      case SELENE_EVENTS.SITE_DISCOVERED:
        if (p.onSiteDiscovered) p.onSiteDiscovered(payload);
        break;
      default:
        break;
    }
  }, []);

  /* ---------------------------------------------------------------- */
  /* Crew + quest                                                       */
  /* ---------------------------------------------------------------- */

  // Controllers are reconciled, never rebuilt: a host that passes an inline
  // array literal for `characters` must not reset the crew every render.
  const controllersRef = useRef({});
  const controllerSignature = characters.map(characterSignature).join(';');

  const controllers = useMemo(() => {
    const map = {};
    const next = {};
    for (const character of characters) {
      const signature = characterSignature(character);
      const existing = controllersRef.current[character.id];
      const controller =
        existing && existing.signature === signature
          ? existing.controller
          : createCrewController(character, speed, emit, () => trailRef.current, showFootprints);
      controller.walkSpeed = speed.walk;
      controller.runSpeed = speed.run;
      map[character.id] = controller;
      next[character.id] = { controller, signature };
    }
    controllersRef.current = next;
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controllerSignature]);

  // Same rule for the quest: it is rebuilt only when the site layout or the
  // station really changes, never because of an inline prop identity.
  const siteSignature = (sampleSites || []).map((site) => site.id + ':' + (site.position || []).join(',')).join(';');
  const labSignature = (labStation.position || DEFAULT_LAB.position).join(',');

  const quest = useMemo(
    () =>
      new EVAQuest({
        sites: sampleSites || defaultSites(4, 13),
        labStation,
        emit,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [siteSignature, labSignature, emit]
  );

  const questRef = useRef(quest);
  questRef.current = quest;

  /* ---------------------------------------------------------------- */
  /* Pointer orbit                                                      */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!controls.pointer) return undefined;
    const el = gl.domElement;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (event) => {
      if (event.pointerType === 'touch') return; // touch orbits are handled by the overlay
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      try { el.setPointerCapture(event.pointerId); } catch { /* noop */ }
      // A focused HUD button would otherwise fire on Space during EVA.
      const activeEl = document.activeElement;
      if (activeEl instanceof HTMLElement && activeEl.tagName === 'BUTTON') activeEl.blur();
    };
    const onMove = (event) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      const cam = camState.current;
      const az = cam.azimuth - dx * 0.006;
      cam.azimuth = Math.atan2(Math.sin(az), Math.cos(az));
      cam.elevation = THREE.MathUtils.clamp(
        cam.elevation + dy * 0.004,
        0.05,
        1.25
      );
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (event) => {
      event.preventDefault();
      const cam = camState.current;
      cam.distance = THREE.MathUtils.clamp(
        cam.distance * Math.exp(event.deltaY * 0.0011),
        2.2,
        9
      );
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onUp);
    };
  }, [gl, controls.pointer]);

  /* ---------------------------------------------------------------- */
  /* EVA hand-off                                                       */
  /* ---------------------------------------------------------------- */

  const beginEVA = useCallback(() => {
    if (evaRef.current) return;
    evaRef.current = true;
    setEvaStarted(true);
    const astronautId = activeIdRef.current;
    const payload = { astronautId };
    emit(SELENE_EVENTS.EXIT_ROVER, payload);
    emit(SELENE_EVENTS.EVA_START, payload);
    const p = propsRef.current;
    if (p.onExitRover) p.onExitRover(payload);
    if (p.onEVAStart) p.onEVAStart(payload);
  }, [emit]);

  useEffect(() => {
    if (!autoStartEVA) return undefined;
    const timer = setTimeout(beginEVA, 450);
    return () => clearTimeout(timer);
  }, [autoStartEVA, beginEVA]);

  /* ---------------------------------------------------------------- */
  /* Frame loop                                                         */
  /* ---------------------------------------------------------------- */

  const emptyInput = useRef({ move: { x: 0, y: 0 }, sprint: false, crouch: false }).current;
  const activeInputRef = useRef({ move: { x: 0, y: 0 }, sprint: false, crouch: false });

  useFrame((state, dt) => {
    const active = controllers[activeIdRef.current];
    const isActive = !!active;

    // keyboard + touch (reused object: no per-frame allocation)
    const move = readEVAInput(moveVec.current);
    const activeInput = activeInputRef.current;
    activeInput.move = move;
    activeInput.sprint = controls.sprint ? input.sprint : false;
    activeInput.crouch = controls.crouch ? input.crouch : false;

    // context action (queue is always consumed so it can never fire stale)
    if (input.actionQueued) {
      input.actionQueued = false;
      if (!isActive) {
        // dropped: no active controller to act with
      } else {
      const handled = questRef.current.requestAction({
        controller: active,
        astronautId: activeIdRef.current,
      });
      if (!handled) {
        emit(SELENE_EVENTS.LOG, {
          text: 'NO SAMPLE IN REACH',
          level: 'info',
          astronautId: activeIdRef.current,
        });
      }
      }
    }

    // jump: grounded only, and the queue is always consumed this frame so a
    // press mid-clip or mid-air can never fire later (no infinite hover).
    if (input.jumpQueued) {
      input.jumpQueued = false;
      if (controls.jump && isActive && active && !active.clip && !active.jump) {
        active.jump = { vy: 1.75, y: 0.02 };
      }
    }

    // simulate every character (the inactive one keeps breathing)
    for (const character of characters) {
      const controller = controllers[character.id];
      if (!controller) continue;
      const isCurrent = character.id === activeIdRef.current;
      controller.update(dt, {
        input: isCurrent ? activeInput : emptyInput,
        bounds,
        groundY,
        cameraAzimuth: camState.current.azimuth,
      });
    }

    // quest (dt clamped to match the controller's own clamp)
    if (active) {
      questRef.current.update(Math.min(dt, 0.05), {
        controller: active,
        astronautId: activeIdRef.current,
        active: isActive,
      });
      progressRef.current = questRef.current.analysisProgress;
      const analyzing = !!questRef.current.analysis;
      if (analyzing !== busy) setBusy(analyzing);
    }

    // camera follow + orbit
    if (active) {
      const cam = camState.current;
      const height = cameraProps.height ?? 1.15;
      cam.target.set(active.position.x, active.position.y + height, active.position.z);
      const az = cam.azimuth;
      const el = cam.elevation;
      const dist = cam.distance;
      const desired = cam.desired.set(
        cam.target.x - Math.sin(az) * Math.cos(el) * dist,
        cam.target.y + Math.sin(el) * dist,
        cam.target.z - Math.cos(az) * Math.cos(el) * dist
      );
      // Never sink the camera under the regolith (flat disc inside r<=27 m).
      desired.y = Math.max(desired.y, groundY + 0.4);
      const lambda = reduced ? 4 : 9;
      if (cam.snap) {
        camera.position.copy(desired);
        cam.look.copy(cam.target);
        cam.snap = false;
      } else {
        camera.position.lerp(desired, 1 - Math.exp(-lambda * dt));
        cam.look.lerp(cam.target, 1 - Math.exp(-(reduced ? 4 : 10) * dt));
      }
      camera.lookAt(cam.look);
    }
  }, -1);

  /* ---------------------------------------------------------------- */
  /* Imperative API                                                     */
  /* ---------------------------------------------------------------- */

  useImperativeHandle(
    ref,
    () => ({
      /** Reveal the crew and tell the host the rover can be stowed. */
      beginEVA,
      /** End EVA (the host puts the crew back in the rover). */
      endEVA() {
        if (!evaRef.current) return;
        evaRef.current = false;
        setEvaStarted(false);
        const payload = { astronautId: activeIdRef.current };
        emit(SELENE_EVENTS.EVA_END, payload);
        const p = propsRef.current;
        if (p.onEVAEnd) p.onEVAEnd(payload);
      },
      /** Switch the controlled character. */
      setActiveCharacter(id) {
        if (!controllers[id]) return;
        const previousId = activeIdRef.current;
        setActiveId(id);
        activeIdRef.current = id;
        camState.current.snap = true;
        emit(SELENE_EVENTS.ASTRONAUT_ACTIVATED, {
          astronautId: id,
          previousId,
        });
      },
      /** Walk the active character to a site and start the sampling loop. */
      focusSite(siteId) {
        const controller = controllers[activeIdRef.current];
        const site = questRef.current.sites.find((s) => s.id === siteId);
        if (!controller || !site) return false;
        controller.walkTarget = site.position.clone();
        return true;
      },
      /** Force the context action (sample / deliver). */
      requestAction() {
        return questRef.current.requestAction({
          controller: controllers[activeIdRef.current],
          astronautId: activeIdRef.current,
        });
      },
      /** Move a character to an explicit position. */
      teleport(id, x, z) {
        const controller = controllers[id];
        if (!controller) return;
        controller.setPosition(x, groundY, z);
        if (id === activeIdRef.current) camState.current.snap = true;
      },
      /** Raw controller access (advanced use). */
      getController(id) {
        return controllers[id || activeIdRef.current];
      },
      /** Snapshot of the surface science state. */
      getState() {
        const q = questRef.current;
        return {
          activeCharacterId: activeIdRef.current,
          evaActive: evaRef.current,
          prompt: q.prompt,
          carrying: q.carrying
            ? {
                id: q.carrying.id,
                siteId: q.carrying.siteId,
                label: q.carrying.label,
              }
            : null,
          analysisProgress: q.analysisProgress,
          sites: q.sites.map((site) => ({
            id: site.id,
            label: site.label,
            state: site.state,
            sampled: site.sampled,
            position: site.position.toArray(),
          })),
          canisters: q.canisters.map((canister) => ({
            id: canister.id,
            siteId: canister.siteId,
            sealed: canister.sealed,
          })),
          characters: characters.map((character) => {
            const controller = controllers[character.id];
            return {
              id: character.id,
              name: character.name,
              state: controller ? controller.state : 'idle',
              position: controller ? controller.position.toArray() : [0, 0, 0],
              carrying: controller ? controller.carrying : false,
            };
          }),
        };
      },
    }),
    [beginEVA, controllers, emit, characters, groundY]
  );

  /* ---------------------------------------------------------------- */
  /* Render                                                             */
  /* ---------------------------------------------------------------- */

  const activeController = controllers[activeId];
  const labPos = labStation.position || DEFAULT_LAB.position;

  return (
    <>
      <LunarEnvironment enabled={environment} />

      {internalLighting ? (
        <>
          <directionalLight
            castShadow
            position={[6.5, 9.5, 7.5]}
            intensity={3.1}
            color="#FFF6E6"
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-camera-near={1}
            shadow-camera-far={46}
            shadow-camera-left={-16}
            shadow-camera-right={16}
            shadow-camera-top={16}
            shadow-camera-bottom={-16}
            shadow-bias={-0.0012}
            shadow-normalBias={0.02}
          />
          <hemisphereLight args={['#9DB4D8', '#6E675C', 0.55]} />
          <directionalLight position={[-7, 3.5, -6]} intensity={0.5} color="#BFD0E8" />
        </>
      ) : null}

      {characters.map((character, index) => (
        <Astronaut
          key={character.id}
          controller={controllers[character.id]}
          id={character.id}
          name={character.name}
          role={character.role}
          height={character.height ?? 1.78}
          build={character.build ?? 'lean'}
          variant={character.variant ?? (index === 0 ? 'ivory' : 'slate')}
          active={character.id === activeId}
          visible={evaStarted || !autoStartEVA}
        />
      ))}

      {showMarkers
        ? quest.sites.map((site, index) => (
            <SampleSite
              key={site.id}
              site={site}
              index={index}
              discovered={site.state !== 'hidden'}
              reducedMotion={reduced}
              onSelect={(target) => {
                const controller = controllers[activeIdRef.current];
                if (controller) controller.walkTarget = target.position.clone();
              }}
            />
          ))
        : null}

      {showLabMarker ? (
        <LabStation
          position={labPos}
          label={labStation.label || DEFAULT_LAB.label}
          progressRef={progressRef}
          busy={busy}
          reducedMotion={reduced}
          onSelect={() => {
            const controller = controllers[activeIdRef.current];
            if (controller) controller.walkTarget = new THREE.Vector3(...labPos);
          }}
        />
      ) : null}

      {showFootprints ? <FootprintTrail ref={trailRef} /> : null}
    </>
  );
});

export default EVAController;
