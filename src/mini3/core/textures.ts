/**
 * Procedural texture factory.
 *
 * Every map used by this module is generated on a 2D canvas at runtime.
 * There are no image files, no CDN fonts and no network requests: the module
 * ships pure source. Textures are cached by a deterministic key so repeated
 * labels share a single GPU upload.
 */
import * as THREE from 'three';
import { PALETTE } from './palette';
import { makeRng, TAU } from './utils';

const cache = new Map<string, THREE.Texture>();

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  return { canvas, ctx };
}

function finish(
  canvas: HTMLCanvasElement,
  key: string,
  opts: { repeat?: [number, number]; srgb?: boolean } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  if (opts.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  cache.set(key, tex);
  return tex;
}

/** Condensed uppercase stencil lettering with letter tracking. */
function stencil(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  opts: { align?: CanvasTextAlign; tracking?: number; weight?: number; family?: string } = {},
): void {
  const { align = 'left', tracking = 1.6, weight = 700, family = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif' } = opts;
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`;
  try {
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${tracking}px`;
  } catch {
    /* letterSpacing is optional */
  }
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = align;
  ctx.fillText(text.toUpperCase(), x, y);
  ctx.restore();
}

/** Small technical-drawing corner ticks. */
function cornerTicks(ctx: CanvasRenderingContext2D, w: number, h: number, color: string, len = 14): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  const m = 8;
  const corners: Array<[number, number, number, number]> = [
    [m, m, 1, 1],
    [w - m, m, -1, 1],
    [m, h - m, 1, -1],
    [w - m, h - m, -1, -1],
  ];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + dx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * len);
    ctx.stroke();
  }
  ctx.restore();
}

/** Machine-readable looking strip - adds craft without implying real codes. */
function barcode(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  const rng = makeRng(0x51ce);
  ctx.save();
  ctx.fillStyle = color;
  let cx = x;
  while (cx < x + w) {
    const bw = 2 + Math.floor(rng() * 5);
    ctx.fillRect(cx, y, bw, h);
    cx += bw + 2 + Math.floor(rng() * 4);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ *
 *  Asset labels - the module's signature visual system.
 * ------------------------------------------------------------------ */

export interface LabelSpec {
  /** Primary stencil text, e.g. "REGOLITH LAB". */
  title: string;
  /** Secondary line, e.g. "MODULE GEO-1". */
  sub?: string;
  /** Accent bar colour. Defaults to Earth blue. */
  accent?: string;
  /** Canvas size in px. */
  size?: [number, number];
  /** Text colour. Defaults to warm white. */
  text?: string;
  /** Background colour. Defaults to navy. */
  bg?: string;
  /** Optional corner index chip, e.g. "04". */
  index?: string;
  /** Centre the title instead of left aligning. */
  center?: boolean;
}

export function getLabelTexture(spec: LabelSpec): THREE.CanvasTexture {
  const [w, h] = spec.size ?? [512, 128];
  const key = `label:${JSON.stringify(spec)}`;
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;

  const accent = spec.accent ?? PALETTE.earthBlue;
  const textCol = spec.text ?? PALETTE.warmWhite;
  const bg = spec.bg ?? PALETTE.navy;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // brushed vertical grain
  const rng = makeRng(0x9a11);
  ctx.globalAlpha = 0.05;
  for (let x = 0; x < w; x += 3) {
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(x, 0, 1, h);
  }
  ctx.globalAlpha = 1;

  // frame
  ctx.strokeStyle = 'rgba(232,226,214,0.32)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // accent bar
  ctx.fillStyle = accent;
  ctx.fillRect(18, 18, 9, h - 36);

  const x = spec.center ? w / 2 : 44;
  const align: CanvasTextAlign = spec.center ? 'center' : 'left';
  const titleSize = Math.round(h * 0.34);
  stencil(ctx, spec.title, x, h * 0.5, titleSize, textCol, { align, tracking: 2.4 });

  if (spec.sub) {
    stencil(ctx, spec.sub, x, h * 0.74, Math.round(h * 0.19), 'rgba(232,226,214,0.62)', {
      align,
      tracking: 3,
      weight: 600,
    });
  }

  if (spec.index) {
    ctx.fillStyle = accent;
    ctx.fillRect(w - 84, 18, 66, 26);
    stencil(ctx, spec.index, w - 51, 38, 17, PALETTE.navy, { align: 'center', tracking: 1 });
  }

  cornerTicks(ctx, w, h, 'rgba(224,163,60,0.55)');
  barcode(ctx, w - 150, h - 34, 120, 14, 'rgba(232,226,214,0.35)');

  return finish(canvas, key);
}

/* ------------------------------------------------------------------ *
 *  Equipment faceplate - bolts, caution marks, live readouts.
 * ------------------------------------------------------------------ */

export interface PanelSpec {
  title: string;
  sub?: string;
  accent?: string;
  readout?: 'ok' | 'warn' | 'off';
  size?: [number, number];
  caution?: boolean;
}

export function getPanelTexture(spec: PanelSpec): THREE.CanvasTexture {
  const [w, h] = spec.size ?? [512, 512];
  const key = `panel:${JSON.stringify(spec)}`;
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;

  const accent = spec.accent ?? PALETTE.amber;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = PALETTE.graphite;
  ctx.fillRect(0, 0, w, h);

  // brushed metal
  const rng = makeRng(0x4d21);
  ctx.globalAlpha = 0.08;
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(0, y, w, 1);
  }
  ctx.globalAlpha = 1;

  // recessed inner bezel
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(232,226,214,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // corner bolts
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  const bolt = 9;
  const inset = 26;
  for (const [bx, by] of [
    [inset, inset],
    [w - inset, inset],
    [inset, h - inset],
    [w - inset, h - inset],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, bolt, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,226,214,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  stencil(ctx, spec.title, 38, 74, 34, PALETTE.warmWhite, { tracking: 2.2 });
  if (spec.sub) {
    stencil(ctx, spec.sub, 38, 104, 18, 'rgba(232,226,214,0.55)', { tracking: 2.6, weight: 600 });
  }

  // readout bar graph
  const barY = 132;
  const rng2 = makeRng(0x7b3d);
  for (let i = 0; i < 9; i++) {
    const bw = 18 + Math.floor(rng2() * 26);
    const on = i < 6;
    ctx.fillStyle = on ? (i === 5 ? accent : i % 3 === 0 ? accent : PALETTE.earthBlue) : 'rgba(232,226,214,0.12)';
    ctx.fillRect(38 + i * 30, barY, bw, 12);
  }

  // caution triangle
  if (spec.caution) {
    const cx = w - 96;
    const cy = h - 96;
    const s = 52;
    ctx.save();
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s, cy + s * 0.8);
    ctx.lineTo(cx - s, cy + s * 0.8);
    ctx.closePath();
    ctx.stroke();
    stencil(ctx, '!', cx, cy + s * 0.5, 40, PALETTE.amber, { align: 'center', tracking: 0 });
    ctx.restore();
  }

  // status LED
  const readout = spec.readout ?? 'ok';
  const led = readout === 'ok' ? PALETTE.earthBlue : readout === 'warn' ? PALETTE.amber : 'rgba(232,226,214,0.15)';
  ctx.fillStyle = led;
  ctx.beginPath();
  ctx.arc(w - 52, 56, 11, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();

  cornerTicks(ctx, w, h, 'rgba(224,163,60,0.4)');

  return finish(canvas, key);
}

/* ------------------------------------------------------------------ *
 *  Surface / structure maps
 * ------------------------------------------------------------------ */

/** 45 degree caution hazard banding. */
export function getHazardTexture(stripe: string = PALETTE.amber, base: string = PALETTE.graphite): THREE.CanvasTexture {
  const key = `hazard:${stripe}:${base}`;
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const s = 256;
  const { canvas, ctx } = makeCanvas(s, s);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  ctx.save();
  ctx.translate(s / 2, s / 2);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = stripe;
  for (let x = -s; x < s; x += 64) ctx.fillRect(x, -s, 32, s * 2);
  ctx.restore();
  return finish(canvas, key, { repeat: [1, 1] });
}

/** Open steel grating for decks and platforms. */
export function getGratingTexture(): THREE.CanvasTexture {
  const key = 'grating';
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const s = 256;
  const { canvas, ctx } = makeCanvas(s, s);
  ctx.fillStyle = '#2B3037';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(172,180,190,0.55)';
  ctx.lineWidth = 7;
  for (let i = 0; i <= 4; i++) {
    const p = (i * s) / 4;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, s);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(172,180,190,0.26)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 2; i++) {
    const p = (i * s) / 2;
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(s, p);
    ctx.stroke();
  }
  return finish(canvas, key, { repeat: [1, 1] });
}

/** Photovoltaic cell array - blue cells with silver busbars. */
export function getSolarCellTexture(): THREE.CanvasTexture {
  const key = 'solar';
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const s = 512;
  const { canvas, ctx } = makeCanvas(s, s);
  ctx.fillStyle = '#0b1424';
  ctx.fillRect(0, 0, s, s);
  const cols = 8;
  const rows = 4;
  const pad = 6;
  const cw = (s - pad * (cols + 1)) / cols;
  const ch = (s - pad * (rows + 1)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * (cw + pad);
      const y = pad + r * (ch + pad);
      const g = ctx.createLinearGradient(x, y, x + cw, y + ch);
      g.addColorStop(0, '#28487a');
      g.addColorStop(0.55, '#16305a');
      g.addColorStop(1, '#0f2244');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = 'rgba(190,205,225,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + cw / 2, y);
      ctx.lineTo(x + cw / 2, y + ch);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(190,205,225,0.22)';
      ctx.lineWidth = 1;
      for (let f = 1; f < 6; f++) {
        ctx.beginPath();
        ctx.moveTo(x, y + (ch * f) / 6);
        ctx.lineTo(x + cw, y + (ch * f) / 6);
        ctx.stroke();
      }
    }
  }
  return finish(canvas, key, { repeat: [1, 1] });
}

/**
 * Module skin: ribbed thermal panel with horizontal panel seams and a grime
 * gradient where regolith dust has settled along the bottom of the module.
 * Without this, a large white cylinder reads as a blank balloon.
 */
export function getSkinTexture(): THREE.CanvasTexture {
  const key = 'skin';
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const w = 1024;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);

  ctx.fillStyle = '#C6BFB0';
  ctx.fillRect(0, 0, w, h);

  // vertical ribbing
  for (let x = 0; x < w; x += 22) {
    const g = ctx.createLinearGradient(x, 0, x + 22, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.16)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 22, h);
  }

  // horizontal panel seams
  ctx.strokeStyle = 'rgba(35,39,46,0.58)';
  ctx.lineWidth = 4;
  for (const y of [h * 0.28, h * 0.62, h * 0.86]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  for (const y of [h * 0.28 + 3, h * 0.62 + 3, h * 0.86 + 3]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // fasteners along the seams
  ctx.fillStyle = 'rgba(35,39,46,0.35)';
  for (const y of [h * 0.28, h * 0.62]) {
    for (let x = 26; x < w; x += 64) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, TAU);
      ctx.fill();
    }
  }

  // regolith grime rising from the bottom edge
  const grime = ctx.createLinearGradient(0, h, 0, h * 0.74);
  grime.addColorStop(0, 'rgba(118,114,106,0.82)');
  grime.addColorStop(0.4, 'rgba(138,134,124,0.34)');
  grime.addColorStop(1, 'rgba(150,146,136,0)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 0, w, h);

  // faint mottling
  const rng = makeRng(0x3ac1);
  ctx.globalAlpha = 0.07;
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#6b675f';
    ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 26, 1 + rng() * 3);
  }
  ctx.globalAlpha = 1;

  return finish(canvas, key, { repeat: [1, 1] });
}

/**
 * End-cap skin. A dome cap uses polar UVs, so horizontal bands in this
 * texture become concentric rings and vertical bands become radial ribs -
 * which is exactly what a pressurised end cap should look like.
 * The canvas top maps to the pole (the centre of the cap).
 */
export function getCapTexture(): THREE.CanvasTexture {
  const key = 'cap';
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const s = 256;
  const { canvas, ctx } = makeCanvas(s, s);

  ctx.fillStyle = '#C6BFB0';
  ctx.fillRect(0, 0, s, s);

  // radial ribs (canvas x = azimuth)
  for (let i = 0; i < 24; i++) {
    const x = (i * s) / 24;
    const g = ctx.createLinearGradient(x, 0, x + s / 24, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.16)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, s / 24, s);
  }

  // concentric rings (canvas y = polar angle, top = pole)
  ctx.fillStyle = 'rgba(35,39,46,0.80)';
  ctx.fillRect(0, 0, s, s * 0.045);
  for (const y of [0.17, 0.42, 0.70]) {
    ctx.fillRect(0, y * s, s, s * 0.026);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, y * s + s * 0.026, s, 2);
    ctx.fillStyle = 'rgba(35,39,46,0.80)';
  }

  // hub boss around the pole
  ctx.fillStyle = 'rgba(35,39,46,0.88)';
  ctx.beginPath();
  ctx.arc(s / 2, s * 0.02, s * 0.075, 0, TAU);
  ctx.fill();

  return finish(canvas, key, { repeat: [1, 1] });
}

/** Corrugated / ribbed thermal panel skin. */
export function getRibbedTexture(base: string = PALETTE.warmWhite): THREE.CanvasTexture {
  const key = `ribbed:${base}`;
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const s = 128;
  const { canvas, ctx } = makeCanvas(s, s);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 16) {
    const g = ctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.20)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0.20)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 16, s);
  }
  return finish(canvas, key, { repeat: [1, 1] });
}

/** Window / viewport grid with a cold blue cast. */
export function getWindowTexture(): THREE.CanvasTexture {
  const key = 'window';
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const s = 256;
  const { canvas, ctx } = makeCanvas(s, s);
  const g = ctx.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#12203a');
  g.addColorStop(1, '#0a1220');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(140,175,210,0.35)';
  ctx.lineWidth = 4;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo((i * s) / 3, 0);
    ctx.lineTo((i * s) / 3, s);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, s / 2);
  ctx.lineTo(s, s / 2);
  ctx.stroke();
  return finish(canvas, key);
}

/* ------------------------------------------------------------------ *
 *  Ground marks
 * ------------------------------------------------------------------ */

/** Chevron tyre impression, used as an alpha map on ground decals. */
export function getTreadPrintTexture(): THREE.CanvasTexture {
  const key = 'treadPrint';
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const s = 256;
  const { canvas, ctx } = makeCanvas(s, s);
  ctx.clearRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(28,26,24,0.85)';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const y = 30 + i * 80;
    ctx.beginPath();
    ctx.moveTo(18, y + 40);
    ctx.lineTo(s / 2, y);
    ctx.lineTo(s - 18, y + 40);
    ctx.stroke();
  }
  return finish(canvas, key, { repeat: [1, 1] });
}

/** Boot sole impression for foot traffic near airlocks and work areas. */
export function getBootPrintTexture(): THREE.CanvasTexture {
  const key = 'bootPrint';
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const s = 128;
  const { canvas, ctx } = makeCanvas(s, s);
  ctx.clearRect(0, 0, s, s);
  ctx.fillStyle = 'rgba(30,28,26,0.8)';
  const sole = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  sole(34, 16, 60, 46, 16);
  sole(40, 70, 48, 42, 12);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(38, 24 + i * 9, 52, 3);
    ctx.fillRect(44, 76 + i * 8, 40, 3);
  }
  ctx.globalCompositeOperation = 'source-over';
  return finish(canvas, key);
}

/** Compacted regolith / apron surface with speckle and tiny craters. */
export function getRegolithTexture(): THREE.CanvasTexture {
  const key = 'regolith';
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const s = 512;
  const { canvas, ctx } = makeCanvas(s, s);
  ctx.fillStyle = PALETTE.lunarGray;
  ctx.fillRect(0, 0, s, s);
  const rng = makeRng(0x1234);
  for (let i = 0; i < 5200; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const r = rng() * 2.4 + 0.3;
    const shade = rng();
    ctx.fillStyle = shade > 0.62 ? 'rgba(200,198,190,0.5)' : shade > 0.3 ? 'rgba(70,68,64,0.35)' : 'rgba(120,117,110,0.3)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 26; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const r = 4 + rng() * 16;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    g.addColorStop(0, 'rgba(58,56,52,0.45)');
    g.addColorStop(0.7, 'rgba(90,88,83,0.25)');
    g.addColorStop(1, 'rgba(160,157,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  return finish(canvas, key, { repeat: [1, 1] });
}

/** Painted parking outline + stencil for the vehicle bay. */
export function getParkingTexture(label: string = 'PARK 01'): THREE.CanvasTexture {
  const key = `parking:${label}`;
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const s = 512;
  const { canvas, ctx } = makeCanvas(s, s);
  ctx.clearRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(216,212,200,0.85)';
  ctx.lineWidth = 10;
  ctx.setLineDash([46, 26]);
  ctx.strokeRect(26, 26, s - 52, s - 52);
  ctx.setLineDash([]);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(224,163,60,0.9)';
  ctx.beginPath();
  ctx.moveTo(s / 2 - 40, s - 92);
  ctx.lineTo(s / 2, s - 128);
  ctx.lineTo(s / 2 + 40, s - 92);
  ctx.stroke();
  stencil(ctx, label, s / 2, s - 40, 40, 'rgba(216,212,200,0.9)', { align: 'center', tracking: 6 });
  return finish(canvas, key);
}

/** Numbered survey marker plate. */
export function getMarkerTexture(id: string, caption: string): THREE.CanvasTexture {
  const key = `marker:${id}:${caption}`;
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const w = 256;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = PALETTE.warmWhite;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(0, 0, w, 16);
  ctx.fillStyle = PALETTE.graphite;
  stencil(ctx, id, 18, 76, 58, PALETTE.graphite, { tracking: 2 });
  stencil(ctx, caption, 18, 104, 17, 'rgba(35,39,46,0.7)', { tracking: 2.4, weight: 600 });
  ctx.strokeStyle = 'rgba(35,39,46,0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  return finish(canvas, key);
}

/** Small numeric plate for crates. */
export function getCrateNumberTexture(n: string, caption: string): THREE.CanvasTexture {
  const key = `crateNum:${n}:${caption}`;
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const w = 256;
  const h = 128;
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = PALETTE.darkBay;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PALETTE.earthBlue;
  ctx.fillRect(0, 0, 10, h);
  stencil(ctx, n, 26, 70, 52, PALETTE.warmWhite, { tracking: 2 });
  stencil(ctx, caption, 26, 100, 16, 'rgba(232,226,214,0.6)', { tracking: 2.2, weight: 600 });
  return finish(canvas, key);
}

/** Release every cached texture. Call when tearing the module down. */
export function disposeTextures(): void {
  for (const tex of cache.values()) tex.dispose();
  cache.clear();
}
