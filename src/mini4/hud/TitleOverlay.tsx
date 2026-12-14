/**
 * SELENE — First Light · Title overlay (mini 4)
 * ---------------------------------------------------------------------------
 * A restrained title card before the mission starts and a handover card when
 * it ends. The overlay also carries the skip and replay controls. It never
 * authors the launch or landing animation — the cinematic itself belongs to
 * the shell module; the HUD only reports progress and offers a way out.
 */

import { useMissionSelector, useMissionStore } from '../mission/MissionProvider';
import { PHASE_LABELS } from '../mission/machine';
import { IconPlay, IconReplay } from './icons';

export function TitleOverlay() {
  const store = useMissionStore();
  const visible = useMissionSelector((s) => s.overlayVisible);
  const status = useMissionSelector((s) => s.host.status);
  const standalone = useMissionSelector((s) => !s.host.connected);
  const cinematic = useMissionSelector((s) => s.cinematic);
  const phase = useMissionSelector((s) => s.phase);

  if (!visible) return null;

  const complete = status === 'complete';

  return (
    <div className="overlay" role="dialog" aria-modal="false" aria-label={complete ? 'Mission complete' : 'Mission start'}>
      <div className="overlay__card">
        <div className="overlay__head">
          <span className="overlay__mark">SELENE</span>
          <span className="overlay__rule" aria-hidden="true" />
          <span className="overlay__tag">First Light</span>
        </div>

        <h1 className="overlay__title">
          {complete ? 'Outpost handed over' : 'First light on the Moon'}
        </h1>

        <p className="overlay__lede">
          {complete
            ? 'Habitat, power and comms are live. The surface team has the log.'
            : 'Four crew, one lunar landing, fourteen days to stand up an outpost that runs on its own.'}
        </p>

        <dl className="overlay__facts">
          <div>
            <dt>Site</dt>
            <dd>Mare Serenitatis, near the Apollo 17 rim</dd>
          </div>
          <div>
            <dt>Crew</dt>
            <dd>Four</dd>
          </div>
          <div>
            <dt>Stay</dt>
            <dd>14 days</dd>
          </div>
          <div>
            <dt>State</dt>
            <dd>{PHASE_LABELS[phase]}</dd>
          </div>
        </dl>

        {standalone ? (
          <p className="overlay__note overlay__note--warn">
            HUD-only mode — no scene module has reported in. Telemetry is
            simulated until the host connects.
          </p>
        ) : null}

        <div className="overlay__actions">
          {complete ? (
            <button type="button" className="button button--primary" onClick={() => store.replayMission()}>
              <IconReplay width={15} height={15} />
              Replay mission
            </button>
          ) : (
            <button type="button" className="button button--primary" onClick={() => store.startMission()}>
              <IconPlay width={15} height={15} />
              Begin mission
            </button>
          )}

          {cinematic.active && cinematic.skippable ? (
            <button
              type="button"
              className="button button--ghost"
              disabled={cinematic.skipPending}
              onClick={() => store.skipCinematic()}
            >
              {cinematic.skipPending ? 'Skipping…' : 'Skip sequence'}
            </button>
          ) : null}
        </div>

        <p className="overlay__hint">
          <kbd>Enter</kbd> to begin · <kbd>WASD</kbd> move · <kbd>1</kbd> samples · <kbd>2</kbd> systems ·
          <kbd>3</kbd> objectives · <kbd>4</kbd> base · <kbd>H</kbd> hide HUD
        </p>
      </div>
    </div>
  );
}
