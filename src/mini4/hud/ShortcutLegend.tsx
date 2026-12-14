/**
 * SELENE — First Light · Shortcut legend (mini 4)
 * ---------------------------------------------------------------------------
 * Hidden until asked for, so the HUD stays quiet over the 3D scene.
 */

import { PANEL_META } from './panels/panelMeta';

export interface ShortcutLegendProps {
  open: boolean;
  onToggle: () => void;
}

export function ShortcutLegend({ open, onToggle }: ShortcutLegendProps) {
  return (
    <div className="legend">
      {open ? (
        <div className="legend__list" role="note" aria-label="Keyboard shortcuts">
          {PANEL_META.map((meta) => (
            <div className="legend__row" key={meta.id}>
              <kbd>{meta.key}</kbd>
              <span>{meta.label} panel</span>
            </div>
          ))}
          <div className="legend__row">
            <kbd>H</kbd>
            <span>Hide or show the HUD</span>
          </div>
          <div className="legend__row">
            <kbd>Esc</kbd>
            <span>Close the open panel</span>
          </div>
          <div className="legend__row">
            <kbd>?</kbd>
            <span>Toggle this list</span>
          </div>
        </div>
      ) : null}
      <button
        type="button"
        className="legend__toggle"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={open ? 'Hide keyboard shortcuts' : 'Show keyboard shortcuts'}
      >
        ?
      </button>
    </div>
  );
}
