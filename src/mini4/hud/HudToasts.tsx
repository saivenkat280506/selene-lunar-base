/**
 * SELENE — First Light · Toasts (mini 4)
 * ---------------------------------------------------------------------------
 * One short line, bottom centre, for events worth announcing. The HUD only
 * reports what the modules reported; it never invents an event.
 */

import { useEffect, useState } from 'react';

import { useMissionStore } from '../mission/MissionProvider';
import { PHASE_LABELS } from '../mission/machine';
import type { LogLevel, Toast } from '../mission/types';

const TOAST_MS = 4600;

export function HudToasts() {
  const store = useMissionStore();
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    let counter = 0;
    const timers = new Set<number>();

    const push = (message: string, level: LogLevel) => {
      counter += 1;
      const id = `toast-${counter}`;
      setToasts((current) => {
        // The phase machine can report the same transition more than once;
        // never stack duplicate lines on top of each other.
        if (current.some((t) => t.message === message)) return current;
        return [...current.slice(-2), { id, message, level }];
      });
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setToasts((current) => current.filter((t) => t.id !== id));
      }, TOAST_MS);
      timers.add(timer);
    };

    const bus = store.bus;
    const offs = [
      bus.on('sample:secured', (payload) =>
        push(
          `${payload.id} sealed${payload.storage ? ` in ${payload.storage}` : ''}`,
          'good',
        ),
      ),
      bus.on('mission:phase', (payload) =>
        push(`Mission state — ${PHASE_LABELS[payload.phase]}`, 'info'),
      ),
    ];

    return () => {
      offs.forEach((off) => off());
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, [store]);

  if (!toasts.length) return null;

  return (
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div className="toast" key={toast.id} data-level={toast.level}>
          {toast.message}
        </div>
      ))}
    </div>
  );
}
