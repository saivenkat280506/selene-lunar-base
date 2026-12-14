import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import './mini4/styles/tokens.css';
import './mini4/styles/hud.css';
import {
  MissionProvider,
  MissionHUD,
  createEventBus,
  createMissionStore,
  useMissionSelector,
  type MissionHostAdapter,
} from './mini4/mission/integration';
import { SELENE_EVENTS, missionBus, EVAInputOverlay } from './mini2';
import type { InteractTarget } from './mini3';
import { CinematicSequence } from './story/CinematicSequence';
import { LunarSurfaceScene } from './scene/LunarSurfaceScene';
import { TitleBackdrop } from './scene/TitleBackdrop';

const CINEMATIC_DURATION = 13;

interface SceneHostProps {
  eventBus: ReturnType<typeof createEventBus>;
}

const SceneHost: React.FC<SceneHostProps> = ({ eventBus }) => {
  const phase = useMissionSelector((s) => s.phase);
  const cinematicActive = useMissionSelector((s) => s.cinematic.active);

  const handleCinematicProgress = useCallback(
    (progress: number, title: string, skippable: boolean) => {
      eventBus.emit('cinematic:progress', { progress, title, skippable });
    },
    [eventBus]
  );

  const handleCinematicComplete = useCallback(() => {
    window.dispatchEvent(new CustomEvent('selene:cinematic:done'));
  }, []);

  const handleOutpostInteract = useCallback((target: InteractTarget) => {
    window.dispatchEvent(
      new CustomEvent('selene:outpost:interact', { detail: target })
    );
  }, []);

  // The cinematic owns its own clock inside the render loop, so the shell
  // never has to re-render React at frame rate.
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
      camera={{ position: [8.2, 1.8, 12.5], fov: 48, near: 0.1, far: 400 }}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      {phase === 'cinematic' ? (
        cinematicActive ? (
          <CinematicSequence
            duration={CINEMATIC_DURATION}
            active={cinematicActive}
            onProgress={handleCinematicProgress}
            onComplete={handleCinematicComplete}
          />
        ) : (
          <>
            {/* Live hero shot of the base behind the title card. */}
            <LunarSurfaceScene
              evaActive={false}
              onOutpostInteract={handleOutpostInteract}
            />
            <TitleBackdrop />
          </>
        )
      ) : (
        <LunarSurfaceScene
          evaActive
          onOutpostInteract={handleOutpostInteract}
        />
      )}
    </Canvas>
  );
};

/** Touch joystick/buttons, only on coarse-pointer devices and only in EVA. */
const TouchControls: React.FC = () => {
  const phase = useMissionSelector((s) => s.phase);
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const update = () => setCoarse(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  if (!coarse) return null;
  return <EVAInputOverlay input={null} visible={phase !== 'cinematic'} />;
};

export const App: React.FC = () => {
  const { store, eventBus, adapter, finishCinematic } = useMemo(() => {
    const bus = createEventBus();

    const startSurfaceTelemetry = () => {
      bus.emit('power:state', {
        batteryKwh: 18.4,
        solarKw: 6.8,
        generatorKw: 1.5,
        loadKw: 3.1,
        batteryPct: 94,
        status: 'nominal',
      });
      bus.emit('life_support:state', {
        o2Pct: 98,
        co2Ppm: 390,
        waterL: 418,
        cabinTempC: 21.4,
        cabinPressureKpa: 70.3,
        consumablesMarginPct: 96,
        status: 'nominal',
      });
      bus.emit('comms:state', {
        signalPct: 92,
        delayS: 1.28,
        status: 'nominal',
      });
      bus.emit('rover:state', {
        batteryPct: 96,
        mode: 'docked',
      });
    };

    const finish = () => {
      bus.emit('cinematic:skipped', {});
      bus.emit('mission:phase', { phase: 'landed' });
      startSurfaceTelemetry();
      bus.emit('log', {
        level: 'info',
        message: 'Touchdown confirmed at Mare Tranquillitatis. Crew ready for EVA.',
      });
      setTimeout(() => {
        bus.emit('mission:phase', { phase: 'eva' });
      }, 600);
    };

    const adp: MissionHostAdapter = {
      id: 'selene-host',
      onStart: () => {
        bus.emit('mission:begin', {});
        bus.emit('ui:overlay', { visible: false });
        bus.emit('cinematic:progress', {
          progress: 0,
          title: 'Launchpad Ignition — Earth Liftoff',
          skippable: true,
        });
        bus.emit('log', { level: 'info', message: 'Launch sequence initiated.' });
      },
      onSkip: () => {
        finish();
      },
      onReplay: () => {
        bus.emit('mission:reset', {});
        bus.emit('mission:phase', { phase: 'cinematic' });
        bus.emit('ui:overlay', { visible: false });
        bus.emit('cinematic:progress', {
          progress: 0,
          title: 'Launchpad Ignition — Earth Liftoff',
          skippable: true,
        });
      },
    };

    const st = createMissionStore({
      bus,
      adapter: adp,
      initialState: {
        phase: 'cinematic',
        overlayVisible: true,
      },
    });

    return { store: st, eventBus: bus, adapter: adp, finishCinematic: finish };
  }, []);

  // Wire host readiness and Mini 2 <-> Mini 4 event bridge
  useEffect(() => {
    eventBus.emit('host:ready', { module: 'cinematic', build: '1.0.0' });
    eventBus.emit('host:ready', { module: 'eva', build: '1.0.0' });
    eventBus.emit('host:ready', { module: 'outpost', build: '1.0.0' });

    const unsubs: Array<() => void> = [];

    unsubs.push(
      missionBus.on(SELENE_EVENTS.EVA_START, () => {
        eventBus.emit('mission:phase', { phase: 'eva' });
        eventBus.emit('log', {
          level: 'info',
          message: 'EVA commenced. Crew exited lander/rover.',
        });
      })
    );

    unsubs.push(
      missionBus.on(SELENE_EVENTS.SAMPLE_STARTED, (p: any) => {
        eventBus.emit('mission:phase', { phase: 'sampling' });
        eventBus.emit('log', {
          level: 'info',
          message: `Sampling started at ${p?.siteId ?? 'site'}.`,
        });
      })
    );

    unsubs.push(
      missionBus.on(SELENE_EVENTS.SAMPLE_COLLECTED, (p: any) => {
        eventBus.emit('mission:phase', { phase: 'sample_secured' });
        eventBus.emit('log', {
          level: 'info',
          message: `Core sample ${p?.canisterId ?? ''} sealed and stowed.`,
        });
      })
    );

    unsubs.push(
      missionBus.on(SELENE_EVENTS.ANALYSIS_COMPLETE, (p: any) => {
        eventBus.emit('mission:phase', { phase: 'base_construction' });
        eventBus.emit('log', {
          level: 'info',
          message: `Lab analysis complete for ${p?.canisterId ?? 'sample'}.`,
        });
      })
    );

    const onCinematicDone = () => finishCinematic();

    const onOutpostInteract = (e: Event) => {
      const detail = (e as CustomEvent<InteractTarget>).detail;
      if (!detail) return;
      eventBus.emit('log', {
        level: 'info',
        message: `Inspected ${detail.label ?? detail.id ?? 'outpost module'}.`,
      });
    };

    window.addEventListener('selene:cinematic:done', onCinematicDone);
    window.addEventListener('selene:outpost:interact', onOutpostInteract);

    return () => {
      unsubs.forEach((u) => u());
      window.removeEventListener('selene:cinematic:done', onCinematicDone);
      window.removeEventListener('selene:outpost:interact', onOutpostInteract);
    };
  }, [store, eventBus, finishCinematic]);

  return (
    <MissionProvider store={store} bus={eventBus} adapter={adapter}>
      <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
        <SceneHost eventBus={eventBus} />
        <MissionHUD />
        <TouchControls />
      </div>
    </MissionProvider>
  );
};

export default App;
