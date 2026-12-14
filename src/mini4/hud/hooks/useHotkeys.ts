/**
 * SELENE — First Light · Global hotkeys (mini 4)
 * ---------------------------------------------------------------------------
 * Window-level shortcuts for the HUD. Typing in a field, or holding a
 * modifier, is left alone so the shortcuts never steal a keystroke.
 */

import { useEffect, useRef } from 'react';

export type HotkeyHandlers = Record<string, (event: KeyboardEvent) => void>;

const EDITABLE = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (EDITABLE.has(target.tagName)) return true;
  return target.isContentEditable;
}

/**
 * Binds single-key shortcuts for as long as the component is mounted.
 * Keys are matched case-insensitively against the handler map.
 */
export function useHotkeys(handlers: HotkeyHandlers, enabled = true): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const key = event.key.toLowerCase();
      const handler = handlersRef.current[key];
      if (!handler) return;
      handler(event);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
