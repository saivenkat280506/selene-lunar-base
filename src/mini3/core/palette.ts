/**
 * SELENE - First Light :: shared colour palette.
 *
 * The module is deliberately monochrome-industrial: graphite/navy structure,
 * warm-white thermal skins, lunar-grey regolith, a restrained amber caution
 * accent and an Earth-blue data accent. Amber is the ONLY saturated warm
 * colour in the scene, so it always reads as "caution / power / human signal".
 *
 * Hex strings are valid THREE.Color inputs.
 */
export const PALETTE = {
  /** Primary structural metal - chassis, frames, masts, brackets. */
  graphite: '#23272E',
  /** Deep shadowed structure - recessed panels, deck undersides, screens. */
  navy: '#171B26',
  /** Thermal blanket / beta-cloth white - habitat skins, insulation. */
  warmWhite: '#E8E2D6',
  /** Caution / active / beacon - used sparingly. */
  amber: '#E0A33C',
  /** Regolith, dust, tyres, concrete pads. */
  lunarGray: '#8E8C87',
  /** Earth-blue data accent - screens, cells, markings. */
  earthBlue: '#3C6FA6',

  // ---- supporting tones (derived, not new hues) ----
  /** Mid steel for machined parts and hardware. */
  steel: '#5C646F',
  /** Multi-layer insulation foil accent. */
  goldFoil: '#C8A24A',
  /** Photovoltaic cell tint. */
  panelBlue: '#22406B',
  /** Tyre carcass / rubber / cable jacket. */
  rubber: '#2B2E33',
  /** Fine airborne dust that settles on up-facing surfaces. */
  dust: '#A9A49A',
  /** Deep bay / interior darkness behind grilles. */
  darkBay: '#0E1117',
  /** Painted road / stencil marking white. */
  markingWhite: '#D8D4C8',
} as const;

export type PaletteKey = keyof typeof PALETTE;

/** Palette entry as a number, for inline THREE.Color construction. */
export function hex(key: PaletteKey): number {
  return parseInt(PALETTE[key].replace('#', ''), 16);
}
