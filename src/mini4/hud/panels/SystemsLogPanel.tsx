/**
 * SELENE — First Light · Systems log panel (mini 4)
 * ---------------------------------------------------------------------------
 * The tail of the mission log. Every module may append to it through the
 * inbound "log" event; the HUD renders it without inventing entries.
 */

import { useMissionSelector } from '../../mission/MissionProvider';

export function SystemsLogPanel() {
  const log = useMissionSelector((s) => s.log);

  if (!log.length) {
    return (
      <div className="panel__empty">
        <p className="panel__empty-lead">Systems log is empty.</p>
        <p className="panel__empty-note">
          Modules append entries as events occur.
        </p>
      </div>
    );
  }

  const entries = [...log].reverse();

  return (
    <div className="panel__body">
      <ul className="log">
        {entries.map((entry) => (
          <li className="log__item" key={entry.id} data-level={entry.level}>
            <span className="log__time">{formatTime(entry.met)}</span>
            <span className="log__message">{entry.message}</span>
            {entry.source ? <span className="log__source">{entry.source}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}
