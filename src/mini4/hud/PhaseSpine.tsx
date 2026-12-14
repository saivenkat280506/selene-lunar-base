/**
 * SELENE — First Light · Phase spine (mini 4)
 * ---------------------------------------------------------------------------
 * The signature element of the HUD: seven etched segments standing for the
 * seven mission states. Completed segments are filled, the active segment
 * carries an amber caret, and the rest stay dashed. It is a readout, not a
 * control, so it never pretends to be clickable.
 */

import { PHASE_ORDER } from '../mission/machine';
import type { MissionPhase } from '../mission/types';

export interface PhaseSpineProps {
  phase: MissionPhase;
  /** Progress through the current segment, 0-1, when the host reports it. */
  segmentProgress?: number;
}

export function PhaseSpine({ phase }: PhaseSpineProps) {
  const activeIndex = PHASE_ORDER.indexOf(phase);
  return (
    <ol className="spine" aria-label="Mission progress">
      {PHASE_ORDER.map((step, index) => {
        const state =
          index < activeIndex ? 'done' : index === activeIndex ? 'active' : 'pending';
        return (
          <li className="spine__step" key={step} data-state={state}>
            <span className="spine__bar" aria-hidden="true" />
            <span className="spine__label">{shortLabel(step)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function shortLabel(phase: MissionPhase): string {
  switch (phase) {
    case 'cinematic':
      return 'Sequence';
    case 'landed':
      return 'Landed';
    case 'eva':
      return 'EVA';
    case 'sampling':
      return 'Sampling';
    case 'sample_secured':
      return 'Secured';
    case 'base_construction':
      return 'Base';
    case 'mission_complete':
      return 'Complete';
    default:
      return phase;
  }
}
