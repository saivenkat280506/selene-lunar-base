/**
 * SELENE — First Light · Mission HUD (mini 4)
 * ---------------------------------------------------------------------------
 * The complete HUD layer: top rail, phase line, objective strip, panel stack,
 * cinematic rail, toasts and the title overlay. It renders nothing of the
 * 3D scene and owns none of it — every number it shows was reported by a
 * host module through the shared mission events.
 *
 *   <MissionProvider adapter={adapter}>
 *     <MissionHUD />
 *   </MissionProvider>
 */

import { useState } from 'react';

import {
  useMissionSelector,
  useMissionStore,
} from '../mission/MissionProvider';
import {
  formatMet,
  selectMet,
  selectPhaseHint,
  selectPhaseLabel,
} from '../mission/selectors';
import { PhaseSpine } from './PhaseSpine';
import { ResourceStrip } from './ResourceStrip';
import { ObjectiveStrip } from './ObjectiveStrip';
import { PanelStack } from './PanelStack';
import { TitleOverlay } from './TitleOverlay';
import { CinematicRail } from './CinematicRail';
import { HudToasts } from './HudToasts';
import { ShortcutLegend } from './ShortcutLegend';
import { LinkStatus } from './LinkStatus';
import { useHotkeys } from './hooks/useHotkeys';
import type { ToggleablePanelId } from '../mission/types';

export interface MissionHUDProps {
  /** Extra class names, so a host can position the layer in its own layout. */
  className?: string;
}

export function MissionHUD({ className }: MissionHUDProps) {
  const store = useMissionStore();
  const [legendOpen, setLegendOpen] = useState(false);

  const hudVisible = useMissionSelector((s) => s.hudVisible);
  const openPanels = useMissionSelector((s) => s.openPanels);
  const reducedMotion = useMissionSelector((s) => s.reducedMotion);
  const phase = useMissionSelector((s) => s.phase);
  const met = useMissionSelector(selectMet);
  const phaseLabel = useMissionSelector(selectPhaseLabel);
  const phaseHint = useMissionSelector(selectPhaseHint);
  const day = useMissionSelector((s) => s.host.day);
  const modules = useMissionSelector((s) => s.host.modules);
  const overlayVisible = useMissionSelector((s) => s.overlayVisible);
  const hostStatus = useMissionSelector((s) => s.host.status);
  const lifeSupport = useMissionSelector((s) => s.lifeSupport);
  const power = useMissionSelector((s) => s.power);
  const comms = useMissionSelector((s) => s.comms);
  const rover = useMissionSelector((s) => s.rover);
  const objectives = useMissionSelector((s) => s.objectives);
  const activeObjective = useMissionSelector((s) =>
    s.objectives.find((o) => o.status === 'active'),
  );
  const objectiveCompletion = useMissionSelector((s) =>
    s.objectives.length
      ? s.objectives.filter((o) => o.status === 'done').length / s.objectives.length
      : 0,
  );

  useHotkeys({
    // Number keys, never WASD letters: A/D strafe and C crouches in EVA, and
    // the old letter shortcuts toggled panels at key-repeat rate while moving.
    '1': () => { if (store.getState().phase !== 'cinematic') store.togglePanel('samples'); },
    '2': () => { if (store.getState().phase !== 'cinematic') store.togglePanel('life_support'); },
    '3': () => { if (store.getState().phase !== 'cinematic') store.togglePanel('objectives'); },
    '4': () => { if (store.getState().phase !== 'cinematic') store.togglePanel('construction'); },
    h: () => store.setHudVisible(!store.getState().hudVisible),
    '?': () => setLegendOpen((open) => !open),
    escape: () => {
      const state = store.getState();
      if (state.openPanels.length) store.togglePanel(state.openPanels[0] as ToggleablePanelId, false);
    },
    enter: () => {
      const state = store.getState();
      if (state.overlayVisible && state.host.status === 'title') store.startMission();
      else if (state.overlayVisible && state.host.status === 'complete') store.replayMission();
    },
    s: () => {
      const state = store.getState();
      if (state.cinematic.active) store.skipCinematic();
    },
    r: () => {
      const state = store.getState();
      if (state.host.status === 'complete') store.replayMission();
    },
  });

  return (
    <div
      className={['hud', className].filter(Boolean).join(' ')}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-visible={hudVisible ? 'true' : 'false'}
      data-panel-open={openPanels.length ? 'true' : 'false'}
      data-phase={phase}
    >
      {hudVisible ? (
        <>
          <header className="topbar">
            <div className="topbar__left">
              <div className="identity">
                <span className="identity__mark">SELENE</span>
                <span className="identity__sub">First Light</span>
              </div>

              <div className="clock">
                <span className="clock__value">{formatMet(met)}</span>
                <span className="clock__day">Day {day}</span>
              </div>
            </div>

            <div className="topbar__spine">
              <PhaseSpine phase={phase} />
            </div>

            <div className="topbar__right">
              <ResourceStrip
                lifeSupport={lifeSupport}
                power={power}
                comms={comms}
                rover={rover}
              />

              <LinkStatus modules={modules} />
            </div>
          </header>

          <div className="phaseline">
            <span className="phaseline__state">{phaseLabel}</span>
            <span className="phaseline__hint">
              {overlayVisible && hostStatus === 'title'
                ? 'Standing by for launch'
                : phaseHint}
            </span>
          </div>

          <div className="band">
            <ObjectiveStrip
              objectives={objectives}
              active={activeObjective}
              completion={objectiveCompletion}
            />
            <ShortcutLegend open={legendOpen} onToggle={() => setLegendOpen((open) => !open)} />
          </div>

          {phase === 'cinematic' ? null : <PanelStack />}
          <CinematicRail />
          <HudToasts />
        </>
      ) : null}

      {overlayVisible ? <TitleOverlay /> : null}
    </div>
  );
}
