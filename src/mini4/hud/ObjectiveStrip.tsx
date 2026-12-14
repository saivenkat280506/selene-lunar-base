/**
 * SELENE — First Light · Objective strip (mini 4)
 * ---------------------------------------------------------------------------
 * A single glanceable line in the bottom-left: the objective in hand, and a
 * row of marks showing how much of the mission plan is closed.
 */

import type { Objective } from '../mission/types';

export interface ObjectiveStripProps {
  objectives: readonly Objective[];
  active?: Objective;
  completion: number;
}

export function ObjectiveStrip({ objectives, active, completion }: ObjectiveStripProps) {
  const done = objectives.filter((o) => o.status === 'done').length;
  return (
    <div className="objstrip">
      <div className="objstrip__mark" aria-hidden="true">
        <span className="objstrip__caret" />
      </div>
      <div className="objstrip__body">
        <span className="objstrip__label">
          {active ? active.label : 'No active objective'}
        </span>
        <div className="objstrip__meta">
          <span className="objstrip__tally">
            {done}/{objectives.length} objectives
          </span>
          <span className="objstrip__marks" aria-hidden="true">
            {objectives.map((o) => (
              <span key={o.id} className="objstrip__pip" data-status={o.status} />
            ))}
          </span>
        </div>
      </div>
      <span className="sr-only">
        Mission plan {Math.round(completion * 100)} percent complete.
      </span>
    </div>
  );
}
