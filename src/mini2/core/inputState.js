/**
 * Shared EVA input state.
 *
 * The input lives outside the react-three-fiber tree so touch controls can be
 * rendered as plain DOM (outside the canvas) while the simulation reads the
 * same object every frame.
 */

export const evaInput = {
  /** keyboard / arrow movement, normalised */
  move: { x: 0, y: 0 },
  /** virtual stick movement, normalised */
  touchMove: { x: 0, y: 0 },
  sprint: false,
  crouch: false,
  /** latched by the touch SPRINT toggle; survives keyboard recompute */
  touchSprint: false,
  actionQueued: false,
  jumpQueued: false,
};

/** Merge keyboard + touch vectors into a single move vector. */
export function readEVAInput(out = { x: 0, y: 0 }) {
  const kb = evaInput.move;
  const touch = evaInput.touchMove;
  let x = kb.x + touch.x;
  let y = kb.y + touch.y;
  const len = Math.hypot(x, y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  out.x = x;
  out.y = y;
  return out;
}

/** Clear every queued/continuous input (used when the crew is not active). */
export function resetEVAInput() {
  evaInput.move.x = 0;
  evaInput.move.y = 0;
  evaInput.touchMove.x = 0;
  evaInput.touchMove.y = 0;
  evaInput.sprint = false;
  evaInput.touchSprint = false;
  evaInput.crouch = false;
  evaInput.actionQueued = false;
  evaInput.jumpQueued = false;
}

export default evaInput;
