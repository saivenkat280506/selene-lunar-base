/**
 * SELENE — First Light · Base construction panel (mini 4)
 * ---------------------------------------------------------------------------
 * Work packages for the outpost, reported by the outpost and science modules.
 */

import { useMissionSelector } from '../../mission/MissionProvider';
import type { ConstructionStatus } from '../../mission/types';

export function ConstructionPanel() {
  const items = useMissionSelector((s) => s.construction);
  const completion = useMissionSelector((s) =>
    s.construction.length
      ? s.construction.reduce((sum, item) => sum + item.progress, 0) / s.construction.length
      : 0,
  );

  if (!items.length) {
    return (
      <div className="panel__empty">
        <p className="panel__empty-lead">No work packages reported.</p>
        <p className="panel__empty-note">
          Construction progress appears once the outpost module reports in.
        </p>
      </div>
    );
  }

  return (
    <div className="panel__body">
      <div className="panel__meterline">
        <span className="panel__meterline-label">Outpost complete</span>
        <span className="panel__meterline-value">{Math.round(completion * 100)}%</span>
      </div>
      <div className="panel__track" role="meter" aria-valuenow={Math.round(completion * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Outpost completion">
        <div className="panel__fill" style={{ width: `${(completion * 100).toFixed(1)}%` }} />
      </div>

      <ul className="work">
        {items.map((item) => (
          <li className="work__item" key={item.id} data-status={item.status}>
            <div className="work__head">
              <span className="work__label">{item.label}</span>
              <span className="work__status">{statusLabel(item.status)}</span>
            </div>
            <div className="work__meta">
              <span>{item.stage}</span>
              {item.crew ? <span>{item.crew}</span> : null}
              <span>{Math.round(item.progress * 100)}%</span>
            </div>
            <div className="work__track">
              <div
                className="work__fill"
                style={{ width: `${Math.round(item.progress * 100)}%` }}
              />
            </div>
            {item.note ? <p className="work__note">{item.note}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function statusLabel(status: ConstructionStatus): string {
  switch (status) {
    case 'building':
      return 'building';
    case 'ready':
      return 'ready';
    case 'delayed':
      return 'delayed';
    default:
      return 'planned';
  }
}
