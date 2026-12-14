/**
 * SELENE — First Light · Cinematic rail (mini 4)
 * ---------------------------------------------------------------------------
 * The only chrome that belongs to the cinematic sequence: a chapter title, a
 * progress line and a skip control. The sequence itself is owned by the shell
 * module; this rail only mirrors what that module reports.
 */

import { useMissionSelector, useMissionStore } from '../mission/MissionProvider';

export function CinematicRail() {
  const store = useMissionStore();
  const cinematic = useMissionSelector((s) => s.cinematic);
  const overlayVisible = useMissionSelector((s) => s.overlayVisible);

  if (!cinematic.active || overlayVisible) return null;

  return (
    <div className="cinematic" role="status" aria-live="polite">
      <div className="cinematic__text">
        <span className="cinematic__title">{cinematic.title ?? 'Mission sequence'}</span>
        <span className="cinematic__pct">{Math.round(cinematic.progress * 100)}%</span>
      </div>
      <div className="cinematic__track">
        <div
          className="cinematic__fill"
          style={{ width: `${(cinematic.progress * 100).toFixed(1)}%` }}
        />
      </div>
      {cinematic.skippable ? (
        <button
          type="button"
          className="button button--ghost button--tiny"
          disabled={cinematic.skipPending}
          onClick={() => store.skipCinematic()}
        >
          {cinematic.skipPending ? 'Skipping…' : 'Skip'}
        </button>
      ) : null}
    </div>
  );
}
