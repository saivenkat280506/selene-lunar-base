/**
 * SELENE — First Light · HUD icon set (mini 4)
 * ---------------------------------------------------------------------------
 * Line-art glyphs drawn on a 16x16 grid with a 1.25px stroke. They are
 * instrument marks rather than illustrations: a cube of regolith, a pressure
 * cell, a checklist, a truss, a log strip.
 */

import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.25,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

/** Regolith cube with a sampling core. */
export function IconSample(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M8 1.6 14 5v6l-6 3.4L2 11V5z" />
      <path d="M2 5l6 3.4L14 5" />
      <path d="M8 8.4v6" />
    </svg>
  );
}

/** Pressure cell with a trace line. */
export function IconLifeSupport(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="8" cy="8" r="6.4" />
      <path d="M2.6 8h2.1l1.3-2.6 1.6 5.2 1.3-3.1 1 1.5h3.5" />
    </svg>
  );
}

/** Checklist with ticks. */
export function IconObjectives(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M2 4.2l1.3 1.3L5.6 3" />
      <path d="M2 10.2l1.3 1.3L5.6 9" />
      <path d="M8 4.2h6" />
      <path d="M8 10.2h6" />
    </svg>
  );
}

/** Outpost truss with a dome. */
export function IconConstruction(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M1.6 12.8h12.8" />
      <path d="M4 12.8V7.6a4 4 0 0 1 8 0v5.2" />
      <path d="M8 3.6v9.2" />
    </svg>
  );
}

/** Systems log strip. */
export function IconLog(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="1.8" y="2.6" width="12.4" height="10.8" rx="1" />
      <path d="M4.6 6h6.8" />
      <path d="M4.6 8.6h6.8" />
      <path d="M4.6 11.2h4" />
    </svg>
  );
}

/** Small downward chevron used by the tab rail. */
export function IconChevron(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4.5 6.5 8 10l3.5-3.5" />
    </svg>
  );
}

/** Close glyph. */
export function IconClose(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 4l8 8" />
      <path d="M12 4l-8 8" />
    </svg>
  );
}

/** Play glyph for the start control. */
export function IconPlay(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5.5 3.4 12.5 8l-7 4.6z" />
    </svg>
  );
}

/** Rewind glyph for the replay control. */
export function IconReplay(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 8a5 5 0 1 1 1.8 3.8" />
      <path d="M2.4 4.2v3.4h3.4" />
    </svg>
  );
}
