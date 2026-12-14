/**
 * SELENE — First Light · Dev host (mini 4)
 * ---------------------------------------------------------------------------
 * A stand-in for the real shell. It hosts the HUD, answers the player
 * intents that the HUD sends through the adapter, and offers a small control
 * strip to drive the mission by hand. It creates no scene geometry.
 */

import { useEffect, useMemo, useRef } from 'react';

import { MissionProvider, MissionHUD } from '../mission/integration';
import { createEventBus } from '../mission/events';
import { createBusAdapter } from '../mission/adapters';
import { PHASE_ORDER } from '../mission/machine';
import type { MissionPhase } from '../mission/types';
import { startTelemetry } from './mockTelemetry';

export function DevHost() {
  const bus = useMemo(() => createEventBus(), []);
  const adapter = useMemo(() => createBusAdapter(bus, 'dev-harness'), [bus]);
  const cinematicTimer = useRef<number | null>(null);

  // ?standalone=1 simulates a host that never reports in, which is how the
  // fallback behaviour is exercised.
  const standalone =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('standalone') === '1';

  useEffect(() => {
    if (standalone) return;

    // Modules reporting in, exactly as minis 1-3 would.
    bus.emit('host:ready', { module: 'cinematic', build: 'shell@0.1.0' });
    bus.emit('host:ready', { module: 'eva', build: 'eva@0.1.0' });
    bus.emit('host:ready', { module: 'rover', build: 'rover@0.1.0' });

    const telemetry = startTelemetry(bus);

    // The player asked to begin: run the sequence, then land.
    const offStart = bus.onOut('mission:start_requested', () => {
      let progress = 0;
      if (cinematicTimer.current) window.clearInterval(cinematicTimer.current);
      cinematicTimer.current = window.setInterval(() => {
        progress = Math.min(1, progress + 0.05);
        bus.emit('cinematic:progress', {
          progress,
          title: progress < 0.4 ? 'Launch' : progress < 0.75 ? 'Trans-lunar injection' : 'Descent',
          skippable: true,
        });
        if (progress >= 1) {
          if (cinematicTimer.current) window.clearInterval(cinematicTimer.current);
          cinematicTimer.current = null;
          bus.emit('mission:phase', { phase: 'landed', reason: 'sequence complete' });
        }
      }, 220);
    });

    const offSkip = bus.onOut('mission:skip_requested', () => {
      if (cinematicTimer.current) window.clearInterval(cinematicTimer.current);
      cinematicTimer.current = null;
      bus.emit('cinematic:skipped', {});
      bus.emit('mission:phase', { phase: 'landed', reason: 'sequence skipped' });
    });

    const offReplay = bus.onOut('mission:replay_requested', () => {
      if (cinematicTimer.current) window.clearInterval(cinematicTimer.current);
      cinematicTimer.current = null;
      bus.emit('mission:phase', { phase: 'cinematic', reason: 'replay' });
    });

    const offSecure = bus.onOut('sample:secure_requested', ({ id }) => {
      bus.emit('sample:secured', { id, storage: 'glovebox 1' });
    });

    return () => {
      telemetry.stop();
      if (cinematicTimer.current) window.clearInterval(cinematicTimer.current);
      offStart();
      offSkip();
      offReplay();
      offSecure();
    };
  }, [bus, standalone]);

  return (
    <MissionProvider bus={bus} adapter={adapter}>
      <div className="standby">
        <div className="standby__inner">
          <span className="standby__mark">Scene host standby</span>
          <p className="standby__text">
            Mini 4 renders the mission HUD only. The lunar scene is owned by
            minis 1-3 and is not part of this build.
          </p>
        </div>
      </div>
      <MissionHUD />
      <HarnessControls bus={bus} />
    </MissionProvider>
  );
}

function HarnessControls({ bus }: { bus: ReturnType<typeof createEventBus> }) {
  return (
    <div className="harness">
      <span className="harness__title">Harness</span>

      <div className="harness__group">
        <span className="harness__label">Mission state</span>
        <div className="harness__row">
          {PHASE_ORDER.map((phase: MissionPhase) => (
            <button
              key={phase}
              type="button"
              className="harness__btn"
              onClick={() => bus.emit('mission:phase', { phase, reason: 'harness' })}
            >
              {phase.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="harness__group">
        <span className="harness__label">Samples</span>
        <div className="harness__row">
          <button
            type="button"
            className="harness__btn"
            onClick={() => {
              bus.emit('sample:collected', {
                id: 'S-01',
                label: 'Apex 2 bulk regolith',
                site: 'Apex 2, 2.1 m below the rim',
              });
              bus.emit('sample:analysis', {
                id: 'S-01',
                analytes: [
                  { name: 'FeO', value: 4.7, unit: ' wt%', method: 'XRF', confidence: 94 },
                  { name: 'TiO₂', value: 11.8, unit: ' wt%', method: 'XRF', confidence: 94 },
                  { name: 'Olivine (Fo₉₀)', value: 42, unit: ' wt%', method: 'Petrography', confidence: 88 },
                  { name: 'Solar-wind H₂O', value: 142, unit: ' ppm', method: 'SIMS', confidence: 71 },
                  { name: 'δ¹⁸O (olivine)', value: 0.9, unit: ' ‰', method: 'Stable isotope', confidence: 79 },
                ],
              });
            }}
          >
            Collect S-01
          </button>
          <button
            type="button"
            className="harness__btn"
            onClick={() => {
              bus.emit('sample:collected', {
                id: 'S-02',
                label: 'Apex 2 drilled core',
                site: 'Apex 2, 12 cm depth',
              });
              bus.emit('sample:analysis', {
                id: 'S-02',
                analytes: [
                  { name: 'Grain size', value: 118, unit: ' µm', method: 'Image analysis', confidence: 91 },
                  { name: 'FeO', value: 5.1, unit: ' wt%', method: 'XRF', confidence: 93 },
                  { name: 'Solar-wind H₂O', value: 158, unit: ' ppm', method: 'SIMS', confidence: 68 },
                ],
              });
            }}
          >
            Collect S-02
          </button>
        </div>
      </div>

      <div className="harness__group">
        <span className="harness__label">Construction</span>
        <div className="harness__row">
          <button
            type="button"
            className="harness__btn"
            onClick={() =>
              bus.emit('construction:progress', {
                items: [
                  {
                    id: 'con-habitat',
                    label: 'Habitat dome',
                    stage: 'inflation',
                    progress: 0.72,
                    status: 'building',
                    crew: 'EVA-1',
                    note: 'Regolith berm half complete',
                  },
                  {
                    id: 'con-array',
                    label: 'Solar array, 6 kW',
                    stage: 'deployment',
                    progress: 0.44,
                    status: 'building',
                    crew: 'EVA-2',
                  },
                  {
                    id: 'con-relay',
                    label: 'Ka-band relay',
                    stage: 'mast assembly',
                    progress: 1,
                    status: 'ready',
                    crew: 'Rover crew',
                  },
                  {
                    id: 'con-pad',
                    label: 'Regolith berm and landing pad',
                    stage: 'grading',
                    progress: 0.31,
                    status: 'building',
                    crew: 'Rover crew',
                  },
                  {
                    id: 'con-rack',
                    label: 'Suit charging rack',
                    stage: 'wiring',
                    progress: 0.12,
                    status: 'planned',
                  },
                ],
              })
            }
          >
            Advance base
          </button>
          <button
            type="button"
            className="harness__btn"
            onClick={() =>
              bus.emit('objectives:update', {
                objectives: [
                  {
                    id: 'obj-site',
                    label: 'Confirm landing site and mark a safe traverse corridor',
                    detail: 'Visual survey plus rover lidar pass within 300 m of the lander.',
                    status: 'done',
                  },
                  {
                    id: 'obj-rover',
                    label: 'Deploy the crewed rover and traverse to the sampling zone',
                    detail: 'Apex region, ~1.4 km from the lander.',
                    status: 'done',
                  },
                  {
                    id: 'obj-sample',
                    label: 'Collect and characterise two regolith samples',
                    detail: 'One bulk scoop and one drilled core.',
                    status: 'active',
                    progress: 0.5,
                  },
                  {
                    id: 'obj-custody',
                    label: 'Seal samples in the return capsule and log chain of custody',
                    detail: 'Log ids, seals and storage location for each sample.',
                    status: 'pending',
                  },
                  {
                    id: 'obj-base',
                    label: 'Establish power, life support and comms for a 14-day stay',
                    detail: 'Habitat, solar array, water and Ka-band relay.',
                    status: 'pending',
                  },
                  {
                    id: 'obj-handover',
                    label: 'Complete first-light outpost handover',
                    detail: 'Close the construction log and hand the base to the surface team.',
                    status: 'pending',
                  },
                ],
              })
            }
          >
            Update plan
          </button>
        </div>
      </div>
    </div>
  );
}
