/**
 * SELENE — First Light · Objectives panel (mini 4)
 * ---------------------------------------------------------------------------
 * The mission plan as the host reports it. The HUD never advances an
 * objective itself; it shows what the mission modules have closed.
 */

import { useMissionSelector } from '../../mission/MissionProvider';
import type { ObjectiveStatus } from '../../mission/types';

export function ObjectivesPanel() {
  const objectives = useMissionSelector((s) => s.objectives);
  const completion = useMissionSelector((s) =>
    s.objectives.length
      ? s.objectives.filter((o) => o.status === 'done').length / s.objectives.length
      : 0,
  );

  if (!objectives.length) {
    return (
      <div className="panel__empty">
        <p className="panel__empty-lead">No mission plan received.</p>
        <p className="panel__empty-note">
          The objectives panel fills in once the host publishes the plan.
        </p>
      </div>
    );
  }

  return (
    <div className="panel__body">
      <div className="panel__meterline">
        <span className="panel__meterline-label">Plan complete</span>
        <span className="panel__meterline-value">
          {Math.round(completion * 100)}%
        </span>
      </div>
      <div className="panel__track" role="meter" aria-valuenow={Math.round(completion * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Mission plan completion">
        <div className="panel__fill" style={{ width: `${(completion * 100).toFixed(1)}%` }} />
      </div>

      <ol className="objectives">
        {objectives.map((objective) => (
          <li className="objectives__item" key={objective.id} data-status={objective.status}>
            <span className="objectives__glyph" aria-hidden="true" />
            <div className="objectives__text">
              <span className="objectives__label">{objective.label}</span>
              {objective.detail ? (
                <span className="objectives__detail">{objective.detail}</span>
              ) : null}
              {objective.status === 'active' && typeof objective.progress === 'number' ? (
                <span className="objectives__progress">
                  <span
                    className="objectives__progress-fill"
                    style={{
                      width: `${Math.round(objective.progress * 100)}%`,
                    }}
                  />
                </span>
              ) : null}
            </div>
            <span className="objectives__status">{statusLabel(objective.status)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function statusLabel(status: ObjectiveStatus): string {
  switch (status) {
    case 'done':
      return 'done';
    case 'active':
      return 'in progress';
    case 'blocked':
      return 'blocked';
    default:
      return 'open';
  }
}
