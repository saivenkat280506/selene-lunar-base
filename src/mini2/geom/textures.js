/**
 * Procedural canvas textures.
 *
 * Everything the EVA crew renders is generated at runtime from 2D canvas
 * drawing: fabric weave, quilting, mission patches, name tapes, boot prints and
 * floating labels. No remote or binary asset is ever fetched.
 */

import * as THREE from 'three';

const cache = new Map();

/** Deterministic PRNG so the suit detail is identical between reloads. */
export function makeRandom(seed = 1) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function toTexture(canvas, { repeat = [1, 1], srgb = false, aniso = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = aniso;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function memo(key, factory) {
  if (!cache.has(key)) cache.set(key, factory());
  return cache.get(key);
}

/** Release every cached texture (call on unmount of the owning host). */
export function disposeTextureCache() {
  for (const tex of cache.values()) {
    if (tex && typeof tex.dispose === 'function') tex.dispose();
  }
  cache.clear();
}

/* ------------------------------------------------------------------ */
/* Fabric                                                             */
/* ------------------------------------------------------------------ */

/**
 * Grey-scale height field used as a bump map: a woven ripstop grid plus
 * slubs and a little dust mottling.
 */
export function fabricBump(seed = 3, repeat = 6) {
  return memo('fabricBump:' + seed + ':' + repeat, () => {
    const size = 512;
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext('2d');
    const rnd = makeRandom(seed);

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    // woven grid
    const cell = 8;
    for (let y = 0; y < size; y += cell) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(0, y, size, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, y + 4, size, 2);
    }
    for (let x = 0; x < size; x += cell) {
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x, 0, 2, size);
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(x + 4, 0, 2, size);
    }

    // ripstop reinforcement threads every 32 px
    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    ctx.lineWidth = 2;
    for (let i = 0; i < size; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    // slubs + wear speckle
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const l = 3 + rnd() * 16;
      const v = rnd() > 0.5 ? 255 : 0;
      ctx.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rnd() - 0.5) * 6, y + l);
      ctx.stroke();
    }

    return toTexture(canvas, { repeat: [repeat, repeat] });
  });
}

/** Diamond quilting for the hard upper torso / soft goods layers. */
export function quiltBump(seed = 7, repeat = 3) {
  return memo('quiltBump:' + seed + ':' + repeat, () => {
    const size = 512;
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext('2d');
    const rnd = makeRandom(seed);

    ctx.fillStyle = '#7d7d7d';
    ctx.fillRect(0, 0, size, size);

    const step = size / 8;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.30)' : 'rgba(255,255,255,0.24)';
      ctx.lineWidth = pass === 0 ? 3 : 2.5;
      ctx.beginPath();
      for (let i = -size; i < size * 2; i += step) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();
        ctx.beginPath();
        for (let i2 = -size; i2 < size * 2; i2 += step) {
          ctx.moveTo(i2, 0);
          ctx.lineTo(i2 - size, size);
          ctx.stroke();
        }
      }
    }

    for (let i = 0; i < 900; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, y, 2, 2);
    }

    return toTexture(canvas, { repeat: [repeat, repeat] });
  });
}

/** Grime / lunar dust mottling used as an alpha-ish overlay on the lower suit. */
export function dustBump(seed = 11) {
  return memo('dustBump:' + seed, () => {
    const size = 256;
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext('2d');
    const rnd = makeRandom(seed);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * size;
      const y = rnd() * size;
      const r = 1 + rnd() * 7;
      const v = Math.floor(90 + rnd() * 130);
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.25)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTexture(canvas, { repeat: [2, 2] });
  });
}

/* ------------------------------------------------------------------ */
/* Mission marks                                                      */
/* ------------------------------------------------------------------ */

/** Crew mission patch: a ringed insignia with the SELENE crescent mark. */
export function patchTexture(style = 'crescent', accent = '#D89A3C') {
  return memo('patch:' + style + ':' + accent, () => {
    const size = 256;
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, size, size);
    ctx.translate(size / 2, size / 2);

    // outer disc
    ctx.fillStyle = '#121A2B';
    ctx.beginPath();
    ctx.arc(0, 0, 112, 0, Math.PI * 2);
    ctx.fill();

    // accent ring
    ctx.strokeStyle = accent;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, Math.PI * 2);
    ctx.stroke();

    if (style === 'crescent') {
      // crescent moon over an earth horizon
      ctx.fillStyle = '#E7E1D6';
      ctx.beginPath();
      ctx.arc(0, -8, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#121A2B';
      ctx.beginPath();
      ctx.arc(22, -20, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 54, 34, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // chevron / survey chevron
      ctx.strokeStyle = '#D6DAE0';
      ctx.lineWidth = 16;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-46, 26);
      ctx.lineTo(0, -34);
      ctx.lineTo(46, 26);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-46, 54);
      ctx.lineTo(0, -6);
      ctx.lineTo(46, 54);
      ctx.stroke();
    }

    // micro type
    ctx.fillStyle = '#8FA3BF';
    ctx.font = 'bold 19px "DejaVu Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SELENE', 0, 92);

    ctx.translate(-size / 2, -size / 2);
    return toTexture(canvas, { srgb: true, repeat: [1, 1] });
  });
}

/** Name tape with crew name + role. */
export function nameTapeTexture(name = 'CREW', role = 'EVA') {
  return memo('nameTape:' + name + ':' + role, () => {
    const w = 256;
    const h = 84;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#121A2B';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#D89A3C';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = '#E7E1D6';
    ctx.font = 'bold 34px "DejaVu Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, w / 2, 40);
    ctx.fillStyle = '#8FA3BF';
    ctx.font = '20px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(role.toUpperCase(), w / 2, 66);
    return toTexture(canvas, { srgb: true, repeat: [1, 1] });
  });
}

/** Small stencil decal used on the pack / equipment. */
export function stencilTexture(text = 'PLSS-02', sub = 'SELENE') {
  return memo('stencil:' + text + ':' + sub, () => {
    const w = 256;
    const h = 128;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(210,220,235,0.86)';
    ctx.font = 'bold 40px "DejaVu Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(text, 8, 52);
    ctx.fillStyle = 'rgba(216,154,60,0.9)';
    ctx.font = '26px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(sub, 8, 92);
    ctx.strokeStyle = 'rgba(210,220,235,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, 66);
    ctx.lineTo(w - 16, 66);
    ctx.stroke();
    return toTexture(canvas, { srgb: true, repeat: [1, 1] });
  });
}

/** Chest display module screen. */
export function screenTexture() {
  return memo('screen', () => {
    const w = 128;
    const h = 96;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#06090C';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(216,154,60,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 18);
    ctx.lineTo(w - 10, 18);
    ctx.stroke();
    ctx.fillStyle = '#D89A3C';
    ctx.font = 'bold 30px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('O2 32%', 10, 56);
    ctx.fillStyle = '#4E7FBF';
    ctx.font = '18px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('PWR  NOM', 10, 80);
    return toTexture(canvas, { srgb: true, repeat: [1, 1] });
  });
}

/**
 * Soft diagonal reflection sweep painted across the visor glass.
 */
export function visorSheenTexture() {
  return memo('visorSheen', () => {
    const w = 512;
    const h = 256;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // two soft streaks running across the glass
    const streak = (x0, y0, x1, y1, width, alpha) => {
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.42, 'rgba(228,240,255,' + alpha + ')');
      grad.addColorStop(0.58, 'rgba(255,246,225,' + alpha * 0.7 + ')');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.42);
      ctx.fillRect(-w, -width, w * 2, width);
      ctx.restore();
    };

    streak(0, 0, w, h, 46, 0.5);
    streak(w * 0.15, h, w, 0, 18, 0.26);

    return toTexture(canvas, { srgb: true, repeat: [1, 1] });
  });
}

/* ------------------------------------------------------------------ */
/* Ground decals                                                      */
/* ------------------------------------------------------------------ */

/** Boot print used for the footprint trail. */
export function bootPrintTexture() {
  return memo('bootPrint', () => {
    const w = 128;
    const h = 192;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(30,28,26,0.92)';

    // sole
    ctx.beginPath();
    const r = 22;
    ctx.moveTo(r, 10);
    ctx.lineTo(w - r, 10);
    ctx.quadraticCurveTo(w - 4, 10, w - 4, 10 + r);
    ctx.lineTo(w - 4, h - 46);
    ctx.quadraticCurveTo(w - 4, h - 10, w - 34, h - 8);
    ctx.lineTo(34, h - 8);
    ctx.quadraticCurveTo(4, h - 10, 4, h - 46);
    ctx.lineTo(4, 10 + r);
    ctx.quadraticCurveTo(4, 10, r, 10);
    ctx.closePath();
    ctx.fill();

    // tread bars knocked out
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(14, 22 + i * 22, w - 28, 10);
    }
    ctx.globalCompositeOperation = 'source-over';

    return toTexture(canvas, { srgb: true, repeat: [1, 1] });
  });
}

/** Round soft scuff mark for dust puffs. */
export function dustTexture() {
  return memo('dust', () => {
    const size = 128;
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext('2d');
    const rnd = makeRandom(19);
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(220,212,198,0.55)');
    g.addColorStop(0.55, 'rgba(190,182,168,0.22)');
    g.addColorStop(1, 'rgba(190,182,168,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = 'rgba(255,255,255,' + rnd() * 0.12 + ')';
      ctx.beginPath();
      ctx.arc(rnd() * size, rnd() * size, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTexture(canvas, { srgb: true, repeat: [1, 1] });
  });
}

/* ------------------------------------------------------------------ */
/* In-world labels (sprites, not HUD)                                 */
/* ------------------------------------------------------------------ */

/**
 * Floating in-world label used for site markers, prompts and readouts.
 * @param {{title:string, lines?:string[], tone?:'amber'|'blue'|'neutral', icon?:string}} spec
 */
export function labelTexture(spec) {
  const key = 'label:' + JSON.stringify(spec);
  return memo(key, () => {
    const w = 512;
    const h = spec.lines && spec.lines.length ? 256 : 160;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');

    const tone =
      spec.tone === 'amber' ? '#D89A3C' : spec.tone === 'blue' ? '#4E7FBF' : '#9FB0C8';

    ctx.clearRect(0, 0, w, h);

    // plate
    const pad = 18;
    const r = 16;
    ctx.fillStyle = 'rgba(10,14,20,0.80)';
    ctx.strokeStyle = tone;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.arcTo(w - pad, pad, w - pad, h - pad, r);
    ctx.arcTo(w - pad, h - pad, pad, h - pad, r);
    ctx.arcTo(pad, h - pad, pad, pad, r);
    ctx.arcTo(pad, pad, w - pad, pad, r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // accent tick
    ctx.fillStyle = tone;
    ctx.fillRect(pad + 10, pad + 12, 5, 34);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#EEF2F7';
    ctx.font = 'bold 34px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(spec.title, pad + 26, pad + 42);

    if (spec.lines && spec.lines.length) {
      ctx.fillStyle = tone;
      ctx.font = '24px "DejaVu Sans", Arial, sans-serif';
      spec.lines.forEach((line, i) => {
        ctx.fillStyle = i === 0 ? '#D8E0EA' : tone;
        ctx.fillText(line, pad + 26, pad + 82 + i * 30);
      });
    }

    return toTexture(canvas, { srgb: true, repeat: [1, 1] });
  });
}

export default { fabricBump, quiltBump, patchTexture, nameTapeTexture, labelTexture };
