// generateFlameSheet.mjs — draws the torch fire sprite sheet used by
// src/animations/flame.js by simulating heat: it is released from a fuel bed,
// carried up through swirling air, cools unevenly (which carves the tongues),
// and is coloured by temperature, like real flames.
//
//   node tools/generateFlameSheet.mjs
//
// The air flow, cooling and fuel bed all repeat exactly once per loop (every
// time frequency is a whole number), and heat burns away after a short while,
// so after a warm-up the fire itself repeats: the last frame runs straight
// into the first with no cross-fade. The result is deterministic.
// Keep COLS, ROWS, CELL_W and CELL_H in step with the constants in flame.js.

import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const COLS = 8;
const ROWS = 6;
const CELL_W = 135;
const CELL_H = 192;
const FRAMES = COLS * ROWS;
const BASE_Y = 0.94; // the flame's base, as a fraction of the cell's height
const OUT = fileURLToPath(new URL("../public/assets/sprites/flame-sheet.png", import.meta.url));

// ── settings (grid cells and steps) ─────────────────────────────────────
const SS = 2; // simulation cells per output pixel
const NX = CELL_W * SS;
const NY = CELL_H * SS;
const STEPS_PER_FRAME = 3;
const LOOP_STEPS = FRAMES * STEPS_PER_FRAME;
const RISE = 6.6; // upward speed
const PULL_IN = 0.0135; // pull towards the centre: narrows the flame as it rises
const COOLING = 0.0178; // heat lost per step; sets the flame's height
const EDGE_COOLING = 2.3; // extra loss away from the centre; rounds the flanks
const CARVE = 0.8; // how unevenly it cools; carves the tongues
const SPREAD = 0.2; // heat spreading into the air; removes wiry strands
const FLAME_HALF_W = 0.24 * NY;
const BED_Y = Math.round((1 - BASE_Y) * NY) + 2;
const TAU = Math.PI * 2;

const SIZE = NX * NY;

// small deterministic random numbers
let seed = 20261106;
const rnd = (a = 0, b = 1) => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return a + (seed / 4294967296) * (b - a);
};

// A wave pattern drifting upward at about the speed of the rising heat. `w`
// (whole number) is how many times it repeats per loop; that fixes how tall
// its waves must be for it to keep pace with the gas.
function makeWaves(list) {
  return list.map(([w, widthCells, amp]) => ({
    w,
    ky: (TAU * w) / (LOOP_STEPS * RISE * rnd(0.85, 1.1)),
    kx: (TAU / widthCells) * (rnd() < 0.5 ? -1 : 1),
    amp,
    ph: rnd(0, TAU),
  }));
}

// stream function modes: moving air that neither piles up nor thins out
const SWIRLS = makeWaves([
  [3, 330, 42],
  [4, 240, 34],
  [6, 170, 26],
  [7, 120, 20],
  [10, 86, 13],
  [13, 60, 8],
]);
// cooling pattern: where the flame gets eaten away
const CARVERS = makeWaves([
  [4, 150, 0.2],
  [6, 96, 0.3],
  [9, 64, 0.36],
  [13, 42, 0.32],
  [18, 28, 0.24],
]);

let T = new Float32Array(SIZE);
let TNext = new Float32Array(SIZE);
const u = new Float32Array(SIZE);
const v = new Float32Array(SIZE);
const cool = new Float32Array(SIZE);

function buildFlow(step) {
  const cx = (NX - 1) / 2;
  const phase = (TAU * step) / LOOP_STEPS;
  for (const m of SWIRLS) m.now = phase * m.w - m.ph;
  for (const m of CARVERS) m.now = phase * m.w - m.ph;
  for (let j = 0; j < NY; j++) {
    const h = j / NY;
    // the air is calm at the bed and more unruly higher up
    const unruly = 0.25 + 1.0 * Math.min(1, h / 0.5);
    for (let i = 0; i < NX; i++) {
      const k = i + j * NX;
      const dx = i - cx;
      let su = 0;
      let sv = 0;
      for (const m of SWIRLS) {
        const a = m.kx * i + m.ph;
        const b = m.ky * j - m.now;
        su += m.amp * m.ky * Math.sin(a) * Math.cos(b);
        sv -= m.amp * m.kx * Math.cos(a) * Math.sin(b);
      }
      // the pull grows with height, drawing the tips to points
      u[k] = su * unruly - PULL_IN * (1 + 2.2 * h) * dx;
      v[k] = RISE + sv * unruly;

      let carve = 0;
      for (const m of CARVERS) carve += m.amp * Math.sin(m.kx * i + m.ph * 2) * Math.sin(m.ky * j - m.now);
      const e = dx / FLAME_HALF_W;
      cool[k] = COOLING * (1 + EDGE_COOLING * e * e) * Math.max(0.12, 1 + CARVE * carve);
    }
  }
}

function addHeat(step) {
  const phase = (TAU * step) / LOOP_STEPS;
  // the bed's overall strength pulses, so the whole flame breathes
  const breath = 0.93 + 0.05 * Math.sin(phase * 3 + 1) + 0.04 * Math.sin(phase * 7 + 2.4);
  const cx = (NX - 1) / 2;
  for (let j = BED_Y; j < BED_Y + 8; j++) {
    for (let i = 0; i < NX; i++) {
      const e = (i - cx) / FLAME_HALF_W;
      if (Math.abs(e) > 1) continue;
      const bed = 1 - e * e;
      const lumps =
        0.84 + 0.12 * Math.sin(e * 7 + phase * 5) + 0.1 * Math.sin(e * 15 - phase * 8 + 1.3);
      const heat = Math.min(1, Math.pow(bed, 0.55) * lumps * breath * 1.08);
      const k = i + j * NX;
      if (heat > T[k]) T[k] = heat;
    }
  }
}

function stepFire(step) {
  buildFlow(step);
  addHeat(step);
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const k = i + j * NX;
      // where did the gas now here come from?
      let x = i - u[k];
      let y = j - v[k];
      x = x < 0 ? 0 : x > NX - 1.001 ? NX - 1.001 : x;
      y = y < 0 ? 0 : y > NY - 1.001 ? NY - 1.001 : y;
      const i0 = x | 0;
      const j0 = y | 0;
      const a = x - i0;
      const b = y - j0;
      const o = i0 + j0 * NX;
      const t =
        (T[o] * (1 - a) + T[o + 1] * a) * (1 - b) + (T[o + NX] * (1 - a) + T[o + NX + 1] * a) * b;
      TNext[k] = Math.max(0, t - cool[k]);
    }
  }
  [T, TNext] = [TNext, T];
  spreadHeat();
}

// Heat spreads into the air around it, more so higher up. Thin wisps lose their
// heat this way and vanish, as they do in a real flame; thick tongues survive.
function spreadHeat() {
  for (let j = 1; j < NY - 1; j++) {
    const s = SPREAD * Math.min(1, (j / NY) * 2.2);
    for (let i = 1; i < NX - 1; i++) {
      const k = i + j * NX;
      TNext[k] = T[k] + s * (T[k - 1] + T[k + 1] + T[k - NX] + T[k + NX] - 4 * T[k]);
    }
  }
  [T, TNext] = [TNext, T];
}

function shrink(field) {
  const out = new Float32Array(CELL_W * CELL_H);
  for (let y = 0; y < CELL_H; y++) {
    const jBottom = (CELL_H - 1 - y) * SS; // grid j = 0 is the bottom
    for (let x = 0; x < CELL_W; x++) {
      let sum = 0;
      for (let b = 0; b < SS; b++) for (let a = 0; a < SS; a++) sum += field[x * SS + a + (jBottom + b) * NX];
      out[x + y * CELL_W] = sum / (SS * SS);
    }
  }
  return out;
}

// One whole loop as warm-up forgets the empty start; then keep every frame,
// and one more to measure how well the loop closes.
let step = 0;
for (; step < LOOP_STEPS; step++) stepFire(step);
const fields = [];
for (let f = 0; f <= FRAMES; f++) {
  fields.push(shrink(T));
  for (let n = 0; n < STEPS_PER_FRAME; n++, step++) stepFire(step);
}
let loopError = 0;
for (let k = 0; k < fields[0].length; k++) loopError = Math.max(loopError, Math.abs(fields[0][k] - fields[FRAMES][k]));

// ── colour: temperature to light ─────────────────────────────────────────
const RAMP = [
  [0.0, 0.84, 0.42, 0.08],
  [0.12, 0.98, 0.54, 0.09],
  [0.27, 1.0, 0.66, 0.11],
  [0.45, 1.0, 0.77, 0.18],
  [0.65, 1.0, 0.87, 0.32],
  [0.84, 1.0, 0.95, 0.56],
  [1.0, 1.0, 0.98, 0.78],
];

function rampColor(t, out) {
  let n = 0;
  while (n < RAMP.length - 2 && t > RAMP[n + 1][0]) n++;
  const A = RAMP[n];
  const B = RAMP[n + 1];
  const m = Math.min(1, Math.max(0, (t - A[0]) / (B[0] - A[0])));
  out[0] = A[1] + (B[1] - A[1]) * m;
  out[1] = A[2] + (B[2] - A[2]) * m;
  out[2] = A[3] + (B[3] - A[3]) * m;
}

const smooth = (a, b, x) => {
  const m = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return m * m * (3 - 2 * m);
};

// Embers drifting up from the fire. Each repeats a whole number of times per
// loop and fades in and out, so they loop too.
const EMBERS = [
  { x: 0.42, y0: 0.5, rise: 0.4, drift: 0.14, k: 2, ph: 0.1, r: 0.9 },
  { x: 0.58, y0: 0.55, rise: 0.36, drift: -0.12, k: 3, ph: 0.45, r: 0.7 },
  { x: 0.5, y0: 0.6, rise: 0.33, drift: 0.2, k: 1, ph: 0.72, r: 0.8 },
  { x: 0.4, y0: 0.58, rise: 0.33, drift: -0.09, k: 2, ph: 0.62, r: 0.65 },
];

function addEmbers(rgba, f) {
  for (const e of EMBERS) {
    const p01 = ((e.k * f) / FRAMES + e.ph) % 1;
    const fade = Math.pow(Math.sin(Math.PI * p01), 1.2);
    const cx = (e.x + e.drift * p01 + 0.012 * Math.sin(p01 * 18)) * CELL_W;
    const cy = (BASE_Y - e.y0 - e.rise * p01) * CELL_H;
    const R = Math.ceil(e.r * 3);
    for (let y = Math.floor(cy) - R; y <= Math.ceil(cy) + R; y++) {
      for (let x = Math.floor(cx) - R; x <= Math.ceil(cx) + R; x++) {
        if (x < 0 || y < 0 || x >= CELL_W || y >= CELL_H) continue;
        const d2 = ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) / (e.r * e.r);
        const a = fade * Math.exp(-d2 * 0.9);
        const i = (x + y * CELL_W) * 4;
        // an ember only shows where it is stronger than what is there already
        if (a > 0.004 && a > rgba[i + 3]) {
          rgba[i] = 1.0;
          rgba[i + 1] = 0.62 + 0.25 * a;
          rgba[i + 2] = 0.2 + 0.2 * a;
          rgba[i + 3] = a;
        }
      }
    }
  }
}

// ── sheet ───────────────────────────────────────────────────────────────
const W = COLS * CELL_W;
const H = ROWS * CELL_H;
const pixels = Buffer.alloc(W * H * 4);
const color = [0, 0, 0];
let clipped = 0;
let topRow = CELL_H;
let lowRow = 0;

for (let f = 0; f < FRAMES; f++) {
  const field = fields[f];
  const rgba = new Float32Array(CELL_W * CELL_H * 4);
  let frameTop = CELL_H;
  for (let y = 0; y < CELL_H; y++) {
    for (let x = 0; x < CELL_W; x++) {
      const t = field[x + y * CELL_W];
      // (fades out just before the cell's top, so a tall tip is never cut flat)
      const a = smooth(0.025, 0.33, t) * smooth(0, 8, y);
      if (a <= 0) continue;
      rampColor(Math.min(1, t * 1.15), color);
      const i = (x + y * CELL_W) * 4;
      rgba[i] = color[0];
      rgba[i + 1] = color[1];
      rgba[i + 2] = color[2];
      rgba[i + 3] = a;
      if (a > 0.3 && y < frameTop) frameTop = y;
      if (a > 0.05 && (x === 0 || y === 0 || x === CELL_W - 1)) clipped++;
    }
  }
  topRow = Math.min(topRow, frameTop);
  lowRow = Math.max(lowRow, frameTop);
  addEmbers(rgba, f);

  const ox = (f % COLS) * CELL_W;
  const oy = Math.floor(f / COLS) * CELL_H;
  for (let y = 0; y < CELL_H; y++) {
    for (let x = 0; x < CELL_W; x++) {
      const i = (x + y * CELL_W) * 4;
      const a = Math.round(rgba[i + 3] * 255);
      if (a === 0) continue;
      const o = ((oy + y) * W + ox + x) * 4;
      pixels[o] = Math.round(rgba[i] * 255);
      pixels[o + 1] = Math.round(rgba[i + 1] * 255);
      pixels[o + 2] = Math.round(rgba[i + 2] * 255);
      pixels[o + 3] = a;
    }
  }
}

// ── PNG ─────────────────────────────────────────────────────────────────
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

const raw = Buffer.alloc((W * 4 + 1) * H);
for (let y = 0; y < H; y++) {
  const row = y * (W * 4 + 1);
  raw[row] = 1; // "sub" filter: suits smooth colour running sideways
  for (let x = 0; x < W * 4; x++) {
    const left = x >= 4 ? pixels[y * W * 4 + x - 4] : 0;
    raw[row + 1 + x] = (pixels[y * W * 4 + x] - left) & 255;
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bits per channel
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
writeFileSync(OUT, png);
const pct = (row) => (((BASE_Y * CELL_H - row) / CELL_H) * 100).toFixed(0);
console.log(
  `${W}x${H}, ${FRAMES} frames, ${(png.length / 1024).toFixed(0)} KB, loop error ${loopError.toFixed(4)}, ` +
    `flame top ${pct(lowRow)}-${pct(topRow)}% of cell, ${clipped} px touching a cell edge`,
);
