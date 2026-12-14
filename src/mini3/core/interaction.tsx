import { useCallback, useEffect, type ReactNode } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import type { InteractCallback, InteractKind, Vec3 } from './types';

export interface InteractiveProps {
  /** Stable id, e.g. `rover.console`. */
  id: string;
  /** Short label shown by the host HUD. */
  label: string;
  /** Category of the hit object. */
  kind: InteractKind;
  /** Fired on click / tap. Omit to make the object purely decorative. */
  onInteract?: InteractCallback;
  /** Extra payload merged into the interaction event. */
  data?: Record<string, unknown>;
  /** Optional fallback position, used when no pointer event supplies one. */
  position?: Vec3;
  children: ReactNode;
}

/**
 * Wraps any subtree so it becomes clickable.
 *
 * The reported `position` is the world-space point that was hit, which is
 * what a HUD marker needs. The host decides what a click means - this module
 * never opens its own UI.
 */
export function Interactive({
  id,
  label,
  kind,
  onInteract,
  data,
  position,
  children,
}: InteractiveProps) {
  const handleClick = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      if (!onInteract) return;
      event.stopPropagation();
      // A camera-orbit drag ending over this object is not a click (delta is
      // the pointer travel between down and up, in pixels).
      if (event.delta > 6) return;
      onInteract({
        id,
        label,
        kind,
        position: [event.point.x, event.point.y, event.point.z],
        data,
      });
    },
    [id, label, kind, onInteract, data],
  );

  const handlePointerOver = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      if (!onInteract) return;
      event.stopPropagation();
      document.body.style.cursor = 'pointer';
    },
    [onInteract],
  );

  const handlePointerOut = useCallback(() => {
    if (!onInteract) return;
    document.body.style.cursor = 'auto';
  }, [onInteract]);

  useEffect(() => () => {
    document.body.style.cursor = 'auto';
  }, []);

  return (
    <group
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      userData={{ interactId: id, interactLabel: label, interactPosition: position }}
    >
      {children}
    </group>
  );
}
