/**
 * Touch input overlay.
 *
 * Minimal in-game controls for touch devices: a thumb stick on the left and
 * context buttons on the right. The overlay is rendered into a portal so it
 * sits above the canvas, and it can be switched off entirely so a HUD module
 * can provide its own controls.
 */

import { useRef, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { evaInput } from '../core/inputState.js';

export function EVAInputOverlay({ input, actions = {}, visible = true }) {
  const [mounted, setMounted] = useState(false);
  const [sprintOn, setSprintOn] = useState(false);
  const stick = useRef(null);
  const knob = useRef(null);
  const active = useRef(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!visible) return undefined;
    const el = stick.current;
    if (!el) return undefined;

    const radius = 52;

    const onDown = (event) => {
      event.preventDefault();
      event.stopPropagation();
      const rect = el.getBoundingClientRect();
      active.current = {
        id: event.pointerId,
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
      };
      el.setPointerCapture(event.pointerId);
      move(event);
    };

    const move = (event) => {
      if (!active.current || event.pointerId !== active.current.id) return;
      const dx = event.clientX - active.current.cx;
      const dy = event.clientY - active.current.cy;
      const len = Math.hypot(dx, dy);
      const clamped = len > radius ? (radius / len) : 1;
      const nx = (dx * clamped) / radius;
      const ny = (dy * clamped) / radius;
      evaInput.touchMove.x = nx;
      evaInput.touchMove.y = -ny;
      if (knob.current) {
        knob.current.style.transform = 'translate(' + dx * clamped + 'px,' + dy * clamped + 'px)';
      }
    };

    const onUp = (event) => {
      if (!active.current || event.pointerId !== active.current.id) return;
      active.current = null;
      evaInput.touchMove.x = 0;
      evaInput.touchMove.y = 0;
      if (knob.current) knob.current.style.transform = 'translate(0px, 0px)';
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      // never leave a phantom stick/sprint behind if unmounted mid-drag
      evaInput.touchMove.x = 0;
      evaInput.touchMove.y = 0;
      evaInput.touchSprint = false;
    };
  }, [visible, input]);

  if (!mounted || !visible) return null;

  const btn = (label, onClick, accent, bottom) => (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      style={{
        position: 'absolute',
        right: 18,
        bottom,
        width: 62,
        height: 62,
        borderRadius: '50%',
        border: '1px solid rgba(216,154,60,0.55)',
        background: accent
          ? 'rgba(216,154,60,0.28)'
          : 'rgba(10,14,20,0.55)',
        color: '#E7E1D6',
        font: '600 12px/1 "DejaVu Sans", Arial, sans-serif',
        letterSpacing: '0.08em',
        backdropFilter: 'blur(3px)',
      }}
    >
      {label}
    </button>
  );

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      <div
        ref={stick}
        style={{
          position: 'absolute',
          left: 22,
          bottom: 26,
          width: 124,
          height: 124,
          borderRadius: '50%',
          border: '1px solid rgba(230,236,245,0.22)',
          background: 'rgba(10,14,20,0.32)',
          pointerEvents: 'auto',
          touchAction: 'none',
        }}
      >
        <div
          ref={knob}
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 48,
            height: 48,
            marginLeft: -24,
            marginTop: -24,
            borderRadius: '50%',
            background: 'rgba(216,154,60,0.45)',
            border: '1px solid rgba(240,190,106,0.6)',
          }}
        />
      </div>

      {btn('SAMPLE', () => { evaInput.actionQueued = true; }, true, 26)}
      {btn('JUMP', () => { evaInput.jumpQueued = true; }, false, 100)}
      {btn('SPRINT', () => {
        const next = !evaInput.touchSprint;
        evaInput.touchSprint = next;
        setSprintOn(next);
      }, sprintOn, 174)}
    </div>,
    document.body
  );
}

export default EVAInputOverlay;
