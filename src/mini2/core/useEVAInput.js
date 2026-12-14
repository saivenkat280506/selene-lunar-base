/**
 * EVA input.
 *
 * Keyboard, pointer and touch all feed the same shared state object
 * (see inputState.js) so the movement code never has to care where the input
 * came from, and the touch controls can live outside the canvas.
 *
 * Key map
 *   W A S D / arrows   move (camera relative)
 *   Shift              sprint
 *   C                  crouch
 *   Space              jump
 *   E / F              context action (sample, deliver)
 */

import { useEffect } from 'react';
import { evaInput, readEVAInput, resetEVAInput } from './inputState.js';

const MOVE_KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/**
 * Attach the keyboard listeners and return the shared input state.
 * @param {{enabled?:boolean}} [options]
 */
export function useEVAInput({ enabled = true } = {}) {
  useEffect(() => {
    if (!enabled) return undefined;
    const pressed = new Set();

    const recompute = () => {
      let x = 0;
      let y = 0;
      for (const code of pressed) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      const len = Math.hypot(x, y);
      evaInput.move.x = len > 1 ? x / len : x;
      evaInput.move.y = len > 1 ? y / len : y;
      evaInput.sprint =
        pressed.has('ShiftLeft') || pressed.has('ShiftRight') || evaInput.touchSprint;
      // KeyC only: Ctrl combos (Ctrl+W etc.) are browser shortcuts, not crouch.
      evaInput.crouch = pressed.has('KeyC');
    };

    const isEditable = (target) =>
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    const onKeyDown = (event) => {
      if (isEditable(event.target)) return;
      // Space is jump: never scroll the page, never re-activate a focused HUD
      // button (blur it, since button activation happens on key-up).
      if (event.code === 'Space') {
        event.preventDefault();
        const active = document.activeElement;
        if (active instanceof HTMLElement && active.tagName === 'BUTTON') active.blur();
      }
      if (event.repeat) {
        if (MOVE_KEYS[event.code] || event.code === 'KeyC') event.preventDefault();
        return;
      }
      if (MOVE_KEYS[event.code]) event.preventDefault();
      pressed.add(event.code);
      recompute();
      if (event.code === 'KeyE' || event.code === 'KeyF') evaInput.actionQueued = true;
      if (event.code === 'Space') evaInput.jumpQueued = true;
    };

    const onKeyUp = (event) => {
      pressed.delete(event.code);
      recompute();
    };

    const onBlur = () => {
      // Full reset: a Space pressed just before Alt-Tab must not fire a jump
      // on return, and queued actions must not go stale.
      pressed.clear();
      resetEVAInput();
    };

    const onVisibility = () => {
      if (document.hidden) onBlur();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onBlur);
      resetEVAInput();
    };
  }, [enabled]);

  return evaInput;
}

export { readEVAInput, readEVAInput as readMove, evaInput, resetEVAInput };
export default useEVAInput;
