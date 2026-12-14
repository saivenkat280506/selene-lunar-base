/**
 * Procedural cinematic + environment textures.
 *
 * These are painted once on offscreen canvases (no network assets) and cached
 * as three.js textures. Everything is deterministic so the film looks the same
 * on every run.
 */

import * as THREE from 'three';

const TAU = Math.PI * 2;

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function toTexture(canvas: HTMLCanvasElement, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Earth                                                              */
/* ------------------------------------------------------------------ */

type Blob = [number, number, number, number, number];
type Landmass = { blobs: Blob[]; desert?: number };

/** Rough continent shapes in equirectangular [0..1] coordinates. */
const LANDMASSES: Landmass[] = [
  {
    // North America
    blobs: [
      [0.185, 0.29, 0.085, 0.1, -0.28],
      [0.155, 0.2, 0.06, 0.045, 0.1],
      [0.225, 0.39, 0.045, 0.065, 0.15],
      [0.29, 0.24, 0.035, 0.055, 0.35],
      [0.095, 0.33, 0.022, 0.04, 0.1],
      [0.245, 0.18, 0.05, 0.025, 0],
    ],
    desert: 0.35,
  },
  {
    // South America
    blobs: [
      [0.27, 0.56, 0.04, 0.055, 0.12],
      [0.29, 0.65, 0.028, 0.07, 0.12],
      [0.275, 0.76, 0.012, 0.05, 0.2],
    ],
    desert: 0.2,
  },
  {
    // Africa, Europe and Asia
    blobs: [
      [0.515, 0.54, 0.055, 0.08, -0.18],
      [0.56, 0.63, 0.038, 0.065, 0.2],
      [0.535, 0.44, 0.035, 0.035, 0],
      [0.55, 0.33, 0.07, 0.042, 0.12],
      [0.64, 0.31, 0.1, 0.07, -0.05],
      [0.74, 0.29, 0.085, 0.06, 0.12],
      [0.685, 0.44, 0.045, 0.045, 0.3],
      [0.59, 0.25, 0.055, 0.03, 0],
      [0.75, 0.43, 0.025, 0.035, 0.2],
    ],
    desert: 0.48,
  },
  {
    // Australia
    blobs: [
      [0.82, 0.67, 0.048, 0.038, 0.2],
      [0.812, 0.625, 0.02, 0.016, 0],
    ],
    desert: 0.7,
  },
  {
    // Greenland
    blobs: [[0.38, 0.15, 0.028, 0.038, 0]],
  },
  {
    // Antarctic landmass
    blobs: [[0.5, 0.985, 0.42, 0.035, 0]],
  },
  {
    // Japan / New Zealand / island arcs
    blobs: [
      [0.795, 0.39, 0.011, 0.028, 0.35],
      [0.86, 0.75, 0.012, 0.025, 0.3],
      [0.9, 0.55, 0.014, 0.02, 0],
    ],
  },
];

function landPath(ctx: CanvasRenderingContext2D, w: number, h: number, mass: Landmass) {
  ctx.beginPath();
  for (const [x, y, rx, ry, rot] of mass.blobs) {
    ctx.ellipse(x * w, y * h, rx * w, ry * h, rot, 0, TAU);
  }
}

export function createEarthTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const rnd = makeRng(0xe417);

  // Ocean: deep poles, lighter equatorial water, subtle basin variation.
  const ocean = ctx.createLinearGradient(0, 0, 0, h);
  ocean.addColorStop(0, '#071d38');
  ocean.addColorStop(0.24, '#0b3159');
  ocean.addColorStop(0.5, '#10477a');
  ocean.addColorStop(0.78, '#0b2f55');
  ocean.addColorStop(1, '#061a33');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 260; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const rx = 22 + rnd() * 90;
    const ry = 8 + rnd() * 28;
    ctx.fillStyle = `rgba(${20 + rnd() * 24 | 0}, ${62 + rnd() * 42 | 0}, ${110 + rnd() * 40 | 0}, 0.06)`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rnd() * Math.PI, 0, TAU);
    ctx.fill();
  }

  // Shallow continental shelves.
  ctx.lineJoin = 'round';
  for (const mass of LANDMASSES) {
    landPath(ctx, w, h, mass);
    ctx.strokeStyle = 'rgba(74, 138, 158, 0.42)';
    ctx.lineWidth = 9;
    ctx.stroke();
  }

  // Landmasses with clipped biome patches.
  for (const mass of LANDMASSES) {
    ctx.save();
    landPath(ctx, w, h, mass);
    ctx.clip();

    const bounds = mass.blobs.reduce(
      (b, [x, y, rx, ry]) => [
        Math.min(b[0], (x - rx) * w),
        Math.min(b[1], (y - ry) * h),
        Math.max(b[2], (x + rx) * w),
        Math.max(b[3], (y + ry) * h),
      ],
      [w, h, 0, 0]
    );
    const bw = bounds[2] - bounds[0];
    const bh = bounds[3] - bounds[1];

    ctx.fillStyle = '#3d583c';
    ctx.fillRect(bounds[0] - 4, bounds[1] - 4, bw + 8, bh + 8);

    // Forest / savanna / highland patches (fine grain, many small patches).
    for (let i = 0; i < 150; i++) {
      const t = rnd();
      const color =
        t < 0.34
          ? `rgba(28, 56, 30, ${0.28 + rnd() * 0.3})`
          : t < 0.68
            ? `rgba(78, 98, 55, ${0.24 + rnd() * 0.28})`
            : `rgba(110, 103, 74, ${0.2 + rnd() * 0.24})`;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(
        bounds[0] + rnd() * bw,
        bounds[1] + rnd() * bh,
        2 + rnd() * 13,
        1.5 + rnd() * 9,
        rnd() * Math.PI,
        0,
        TAU
      );
      ctx.fill();
    }

    // Deserts: Sahara / Arabia / central Australia.
    const desert = mass.desert ?? 0;
    if (desert > 0) {
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = `rgba(${170 + rnd() * 30 | 0}, ${150 + rnd() * 30 | 0}, ${100 + rnd() * 26 | 0}, ${desert * (0.2 + rnd() * 0.3)})`;
        ctx.beginPath();
        ctx.ellipse(
          bounds[0] + rnd() * bw,
          bounds[1] + rnd() * bh,
          4 + rnd() * 20,
          3 + rnd() * 14,
          rnd() * Math.PI,
          0,
          TAU
        );
        ctx.fill();
      }
    }

    // Snow / tundra on the northern edges.
    if (mass.blobs.some(([, y]) => y < 0.3)) {
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = `rgba(220, 226, 228, ${0.15 + rnd() * 0.35})`;
        ctx.beginPath();
        ctx.ellipse(
          bounds[0] + rnd() * bw,
          bounds[1] + rnd() * bh * 0.35,
          5 + rnd() * 18,
          3 + rnd() * 10,
          rnd() * Math.PI,
          0,
          TAU
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Coastline breakup: jittered dots along each blob perimeter so shores
  // read as fractal coast instead of smooth amoeba ellipses, plus islands.
  for (const mass of LANDMASSES) {
    for (const [bx, by, brx, bry] of mass.blobs) {
      const dots = Math.round((brx + bry) * 2600);
      for (let i = 0; i < dots; i++) {
        const a = rnd() * TAU;
        const rr = 0.8 + rnd() * 0.42;
        const x = (bx + Math.cos(a) * brx * rr) * w;
        const y = (by + Math.sin(a) * bry * rr) * h;
        const r = 0.8 + rnd() * 2.6;
        ctx.fillStyle =
          rnd() > 0.3
            ? `rgba(56, 80, 52, ${0.35 + rnd() * 0.4})`
            : `rgba(150, 138, 102, ${0.3 + rnd() * 0.3})`;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.5, r, rnd() * Math.PI, 0, TAU);
        ctx.fill();
      }
    }
  }
  for (let i = 0; i < 80; i++) {
    const x = rnd() * w;
    const y = 40 + rnd() * (h - 80);
    const r = 0.6 + rnd() * 2.2;
    ctx.fillStyle = `rgba(60, 82, 58, ${0.5 + rnd() * 0.4})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.6, r, rnd() * Math.PI, 0, TAU);
    ctx.fill();
  }

  // Polar ice caps with soft gradients.
  const north = ctx.createLinearGradient(0, 0, 0, h * 0.13);
  north.addColorStop(0, 'rgba(236, 244, 250, 0.98)');
  north.addColorStop(0.62, 'rgba(228, 238, 246, 0.72)');
  north.addColorStop(1, 'rgba(220, 232, 244, 0)');
  ctx.fillStyle = north;
  ctx.fillRect(0, 0, w, h * 0.13);
  const south = ctx.createLinearGradient(0, h, 0, h * 0.87);
  south.addColorStop(0, 'rgba(240, 246, 252, 0.98)');
  south.addColorStop(0.6, 'rgba(226, 238, 247, 0.7)');
  south.addColorStop(1, 'rgba(220, 234, 244, 0)');
  ctx.fillStyle = south;
  ctx.fillRect(0, h * 0.87, w, h * 0.13);

  // Cloud systems: soft, banded, with a couple of cyclone swirls.
  ctx.save();
  ctx.filter = 'blur(2.4px)';
  for (let i = 0; i < 170; i++) {
    const band = rnd();
    const y =
      band < 0.42
        ? h * (0.47 + rnd() * 0.09)
        : band < 0.75
          ? h * (0.17 + rnd() * 0.22)
          : h * (0.7 + rnd() * 0.18);
    const x = rnd() * w;
    const rx = 22 + rnd() * 95;
    const ry = 4 + rnd() * 13;
    ctx.fillStyle = `rgba(246, 250, 255, ${0.07 + rnd() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rnd() - 0.5) * 0.35, 0, TAU);
    ctx.fill();
  }
  // Cyclone arms.
  for (const [cx, cy, r] of [
    [w * 0.73, h * 0.62, 46],
    [w * 0.24, h * 0.42, 36],
  ] as Array<[number, number, number]>) {
    ctx.strokeStyle = 'rgba(250, 252, 255, 0.3)';
    ctx.lineWidth = 7;
    for (let a = 0; a < TAU * 1.6; a += 0.1) {
      const rr = r * (0.25 + a / (TAU * 2.2));
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr * 0.62;
      if (a === 0) ctx.beginPath();
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  const tex = toTexture(canvas);
  return tex;
}

/* ------------------------------------------------------------------ */
/* Moon                                                               */
/* ------------------------------------------------------------------ */

function drawWrapped(
  ctx: CanvasRenderingContext2D,
  w: number,
  x: number,
  y: number,
  fn: (cx: number, cy: number) => void
) {
  fn(x, y);
  if (x < w * 0.15) fn(x + w, y);
  if (x > w * 0.85) fn(x - w, y);
}

export function createMoonTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const { canvas, ctx } = makeCanvas(w, h);
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;
  const rnd = makeRng(0x5e1e);

  ctx.fillStyle = '#8a877f';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Fine regolith variation.
  for (let i = 0; i < 2800; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 0.6 + rnd() * 2.2;
    const v = rnd();
    ctx.fillStyle =
      v > 0.55
        ? `rgba(190, 187, 178, ${0.12 + rnd() * 0.18})`
        : `rgba(74, 72, 68, ${0.1 + rnd() * 0.2})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  // Maria: irregular dark basaltic plains.
  const maria: Array<[number, number, number, number, number]> = [
    [0.23, 0.36, 0.1, 0.1, 0.2],
    [0.3, 0.44, 0.05, 0.07, -0.3],
    [0.36, 0.3, 0.06, 0.06, 0.4],
    [0.18, 0.45, 0.05, 0.05, 0],
    [0.46, 0.52, 0.07, 0.055, 0.15],
    [0.62, 0.35, 0.08, 0.06, -0.1],
    [0.7, 0.47, 0.045, 0.045, 0.2],
  ];
  for (const [mx, my, mrx, mry, rot] of maria) {
    for (let i = 0; i < 9; i++) {
      const x = (mx + (rnd() - 0.5) * mrx * 0.7) * w;
      const y = (my + (rnd() - 0.5) * mry * 0.7) * h;
      const rx = mrx * w * (0.45 + rnd() * 0.5);
      const ry = mry * h * (0.45 + rnd() * 0.5);
      ctx.fillStyle = `rgba(72, 70, 66, ${0.12 + rnd() * 0.14})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rot + rnd() * 0.4, 0, TAU);
      ctx.fill();
      bctx.fillStyle = `rgba(86, 86, 86, ${0.08 + rnd() * 0.12})`;
      bctx.beginPath();
      bctx.ellipse(x, y, rx, ry, rot + rnd() * 0.4, 0, TAU);
      bctx.fill();
    }
  }

  // Craters: bright ejecta rims, dark bowls. Wrapped across the seam.
  const drawCrater = (x: number, y: number, r: number, fresh: number) => {
    drawWrapped(ctx, w, x, y, (cx, cy) => {
      const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
      g.addColorStop(0, `rgba(50, 48, 45, ${0.34 + fresh * 0.22})`);
      g.addColorStop(0.68, `rgba(92, 88, 82, ${0.22 + fresh * 0.12})`);
      g.addColorStop(0.86, `rgba(206, 202, 192, ${0.2 + fresh * 0.3})`);
      g.addColorStop(1, 'rgba(150, 147, 140, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(212, 208, 198, ${0.16 + fresh * 0.28})`;
      ctx.lineWidth = Math.max(0.6, r * 0.06);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.92, Math.PI * 0.82, Math.PI * 1.62);
      ctx.stroke();
    });
    drawWrapped(bctx, w, x, y, (cx, cy) => {
      const g = bctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      g.addColorStop(0, 'rgba(40, 40, 40, 0.9)');
      g.addColorStop(0.7, 'rgba(95, 95, 95, 0.55)');
      g.addColorStop(0.88, 'rgba(190, 190, 190, 0.8)');
      g.addColorStop(1, 'rgba(128, 128, 128, 0)');
      bctx.fillStyle = g;
      bctx.beginPath();
      bctx.arc(cx, cy, r, 0, TAU);
      bctx.fill();
    });
  };

  for (let i = 0; i < 330; i++) {
    const r = 1.2 + Math.pow(rnd(), 2.2) * 13;
    drawCrater(rnd() * w, rnd() * h, r, rnd());
  }
  // A few large, young ray craters.
  for (const [x, y, r] of [
    [0.56, 0.66, 16],
    [0.4, 0.24, 12],
    [0.79, 0.58, 10],
  ] as Array<[number, number, number]>) {
    drawCrater(x * w, y * h, r * 2.4, 1);
    ctx.strokeStyle = 'rgba(222, 218, 208, 0.22)';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + rnd() * 0.4;
      ctx.lineWidth = 0.8 + rnd();
      ctx.beginPath();
      ctx.moveTo(x * w + Math.cos(a) * r * 2.4, y * h + Math.sin(a) * r * 2.4);
      ctx.lineTo(x * w + Math.cos(a) * r * (6 + rnd() * 4), y * h + Math.sin(a) * r * (6 + rnd() * 4));
      ctx.stroke();
    }
  }

  return { map: toTexture(canvas), bump: toTexture(bumpCanvas, false) };
}

/* ------------------------------------------------------------------ */
/* Landing-site regolith                                              */
/* ------------------------------------------------------------------ */

export function createRegolithTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const s = 1024;
  const { canvas, ctx } = makeCanvas(s, s);
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = s;
  bumpCanvas.height = s;
  const bctx = bumpCanvas.getContext('2d')!;
  const rnd = makeRng(0x9e1e1);

  // Per-pixel grain.
  const img = ctx.createImageData(s, s);
  const bimg = bctx.createImageData(s, s);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 26;
    const v = 124 + n;
    img.data[i] = v;
    img.data[i + 1] = v * 0.985;
    img.data[i + 2] = v * 0.955;
    img.data[i + 3] = 255;
    const b = 128 + n * 2.2;
    bimg.data[i] = b;
    bimg.data[i + 1] = b;
    bimg.data[i + 2] = b;
    bimg.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  const drawSpeck = (x: number, y: number) => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        ctx.fillStyle = `rgba(${72 + rnd() * 26 | 0}, ${70 + rnd() * 24 | 0}, ${64 + rnd() * 22 | 0}, ${0.18 + rnd() * 0.24})`;
        ctx.beginPath();
        ctx.arc((x + dx * s) % s, (y + dy * s) % s, 0.7 + rnd() * 2, 0, TAU);
        ctx.fill();
      }
    }
  };

  for (let i = 0; i < 2600; i++) drawSpeck(rnd() * s, rnd() * s);

  const crater = (x: number, y: number, r: number) => {
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const cx = x + ox * s;
        const cy = y + oy * s;
        if (cx < -r || cx > s + r || cy < -r || cy > s + r) continue;
        const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
        g.addColorStop(0, 'rgba(58, 55, 49, 0.4)');
        g.addColorStop(0.72, 'rgba(96, 92, 84, 0.22)');
        g.addColorStop(0.9, 'rgba(196, 190, 178, 0.28)');
        g.addColorStop(1, 'rgba(140, 136, 127, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, TAU);
        ctx.fill();

        const bg = bctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
        bg.addColorStop(0, 'rgba(50, 50, 50, 0.75)');
        bg.addColorStop(0.72, 'rgba(100, 100, 100, 0.4)');
        bg.addColorStop(0.9, 'rgba(190, 190, 190, 0.5)');
        bg.addColorStop(1, 'rgba(128, 128, 128, 0)');
        bctx.fillStyle = bg;
        bctx.beginPath();
        bctx.arc(cx, cy, r, 0, TAU);
        bctx.fill();
      }
    }
  };

  for (let i = 0; i < 90; i++) crater(rnd() * s, rnd() * s, 2 + Math.pow(rnd(), 2) * 22);
  for (let i = 0; i < 9; i++) crater(rnd() * s, rnd() * s, 34 + rnd() * 42);

  const map = toTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const bump = toTexture(bumpCanvas, false);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

/* ------------------------------------------------------------------ */
/* Soft glow sprite                                                    */
/* ------------------------------------------------------------------ */

export function createGlowTexture(inner = '255,252,238', outer = '255,138,40'): THREE.CanvasTexture {
  const s = 128;
  const { canvas, ctx } = makeCanvas(s, s);
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, `rgba(${inner}, 1)`);
  g.addColorStop(0.18, `rgba(${inner}, 0.82)`);
  g.addColorStop(0.45, `rgba(${outer}, 0.36)`);
  g.addColorStop(0.72, `rgba(${outer}, 0.1)`);
  g.addColorStop(1, `rgba(${outer}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
