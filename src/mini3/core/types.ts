/** Shared public types for the SELENE mini3 module. */

/** Plain 3-component vector used across the module's public props. */
export type Vec3 = [number, number, number];

/** What kind of object was clicked. Lets the host route interactions. */
export type InteractKind = 'rover' | 'structure' | 'equipment' | 'prop';

/**
 * Payload delivered to an `onInteract` callback.
 * `position` is in the module's local space unless the host parent is transformed.
 */
export interface InteractTarget {
  /** Stable identifier, e.g. `rover.console` or `outpost.airlock`. */
  id: string;
  /** Human readable label, already formatted for a HUD prompt. */
  label: string;
  /** Category of the hit object. */
  kind: InteractKind;
  /** World-ish position of the hit point, useful for HUD markers. */
  position: Vec3;
  /** Optional extra data (rover speed, sample id, power draw...). */
  data?: Record<string, unknown>;
}

/** Callback signature used by every interactive object in the module. */
export type InteractCallback = (target: InteractTarget) => void;

/**
 * Quality tier. Controls shadow casting, instance counts and texture density.
 * `low` is safe for handheld/low-end targets, `high` for hero shots.
 */
export type QualityTier = 'low' | 'medium' | 'high';

/** How a component obtains light. */
export type LightingMode = 'inherit' | 'self';
