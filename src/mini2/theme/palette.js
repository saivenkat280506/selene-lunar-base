/**
 * SELENE shared palette tokens (Mini 2).
 *
 * These mirror the project-wide art direction so the EVA crew sits inside the
 * same world as the shell, rover and base modules owned by the other minions:
 *
 *   graphite / navy  -> structure, soft goods, machinery
 *   warm-white       -> EVA suit outer fabric
 *   amber            -> restrained accent (mission marks, seals, readouts)
 *   regolith gray    -> lunar ground, dust, boots
 *   Earth blue       -> cold accent (earthshine, navy panels)
 *
 * Colors are plain hex strings so they can be fed to CSS, canvas2d painters and
 * three.js materials alike.
 */

export const SELENE_PALETTE = Object.freeze({
  graphite: '#2B313B',
  graphiteDeep: '#151A21',
  navy: '#121A2B',
  navySoft: '#1D2942',
  suitIvory: '#E7E1D6',
  suitIvoryShade: '#CDC5B6',
  suitSlate: '#D6DAE0',
  amber: '#D89A3C',
  amberDim: '#7E5720',
  amberGlow: '#F0BE6A',
  regolith: '#8C857A',
  regolithDark: '#5C5850',
  earthBlue: '#3C6FB4',
  earthBlueDim: '#1D3A66',
  visor: '#0D1116',
  steel: '#A6AEB8',
  steelDark: '#6E757E',
  dust: '#9A9287',
  bone: '#C9C3B6',
});

/** Suit variants available to the crew builder. */
export const SUIT_VARIANTS = Object.freeze({
  /** Commander: warm-white outer fabric, graphite soft goods, amber mission marks. */
  ivory: {
    id: 'ivory',
    label: 'IVORY',
    outer: '#E7E1D6',
    outerShade: '#C6BEAE',
    softGoods: '#2B313B',
    panel: '#1D2942',
    accent: '#D89A3C',
    glove: '#39404A',
    boot: '#4A505A',
    sole: '#22262D',
    patch: 'crescent',
  },
  /** Specialist: cool off-white outer fabric, navy panels, amber trim. */
  slate: {
    id: 'slate',
    label: 'SLATE',
    outer: '#D6DAE0',
    outerShade: '#B4BAC4',
    softGoods: '#232A36',
    panel: '#121A2B',
    accent: '#D89A3C',
    glove: '#2E3641',
    boot: '#3D444E',
    sole: '#1B1F26',
    patch: 'chevron',
  },
  /** Geologist: warm sand fabric and burnt-orange trim for surface work. */
  sand: {
    id: 'sand',
    label: 'SAND',
    outer: '#D9CBA9',
    outerShade: '#B9A785',
    softGoods: '#3B3327',
    panel: '#2B2118',
    accent: '#C9722C',
    glove: '#4A4238',
    boot: '#5C5347',
    sole: '#2A251F',
    patch: 'crescent',
  },
  /** Engineer: bright white-blue fabric with signal-red trim. */
  signal: {
    id: 'signal',
    label: 'SIGNAL',
    outer: '#E4E9F0',
    outerShade: '#BFC8D4',
    softGoods: '#26303E',
    panel: '#24344D',
    accent: '#B3402A',
    glove: '#333D4B',
    boot: '#424B59',
    sole: '#1E242E',
    patch: 'chevron',
  },
});

export default SELENE_PALETTE;
