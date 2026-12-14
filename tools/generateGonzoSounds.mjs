// generateGonzoSounds.mjs — makes the Gonzo sounds that have no recorded file
// into public/assets/sound/gonzo, one WAV per animation and exactly as long as
// it. No dependencies. Same seed, same output. Run from the project root:
//
//   node tools/generateGonzoSounds.mjs
//
// The dances and the beard are his movement: footsteps and cloth cut from the
// recorded Gonzo files, placed at the moments measured from the animation
// frames (30 per second). Breathing, big win and outro are fully synthesized.
//
// Replacing one with a better recording? Point its `file` at the new one in
// src/config/soundConfig.js and leave this script alone.

import { readFileSync, writeFileSync } from "node:fs";

const OUT_DIR = "public/assets/sound/gonzo";
const RATE = 44100;
const TAU = Math.PI * 2;

// A minor pentatonic, for the wooden "Mayan" marimba
const A3 = 220, C4 = 261.63, D4 = 293.66, E4 = 329.63, G4 = 392, A4 = 440, C5 = 523.25, E5 = 659.25;

function mulberry(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A track `seconds` long, with instruments that mix into it. */
function track(seconds, seed) {
  const out = new Float64Array(Math.round(seconds * RATE));
  const rand = mulberry(seed);
  const add = (t0, dur, sampleAt) => {
    const start = Math.round(t0 * RATE);
    const end = Math.min(out.length, start + Math.round(dur * RATE));
    for (let i = Math.max(0, start); i < end; i++) out[i] += sampleAt((i - start) / RATE);
  };

  // noise through a band-pass; freq(t), gain(t) may change over time
  const noise = (t0, dur, freq, gain, q = 1) => {
    let low = 0, band = 0;
    add(t0, dur, (t) => {
      const f = Math.min(0.9, 2 * Math.sin((Math.PI * freq(t)) / RATE));
      const high = rand() * 2 - 1 - low - band / q;
      band += f * high;
      low += f * band;
      return band * gain(t);
    });
  };

  return {
    out,
    rand,
    noise,
    // a clip cut from a recording, at time t0, slowed or sped up by `speed`
    clip(t0, samples, gain = 1, speed = 1) {
      add(t0, samples.length / speed / RATE, (t) => {
        const at = t * RATE * speed;
        const i = Math.floor(at);
        const a = samples[i] ?? 0;
        return (a + ((samples[i + 1] ?? a) - a) * (at - i)) * gain;
      });
    },
    // drum: a sine falling in pitch, with a soft click on top
    tom(t0, freq, amp = 1, dur = 0.3) {
      let phase = 0;
      add(t0, dur, (t) => {
        phase += (TAU * freq * (1 + 0.9 * Math.exp(-t * 28))) / RATE;
        return Math.sin(phase) * Math.exp(-t * (5 / dur / 1.6)) * amp;
      });
      noise(t0, 0.02, () => 2500, (t) => 0.5 * amp * (1 - t / 0.02));
    },
    // shaker: a short hiss
    shake(t0, amp = 0.3) {
      noise(t0, 0.07, () => 7000, (t) => amp * Math.exp(-t * 55) * Math.min(1, t * 900));
    },
    // marimba: wooden bar, fundamental plus a quick high partial
    wood(t0, freq, amp = 0.6) {
      add(t0, 0.55, (t) =>
        (Math.sin(TAU * freq * t) * Math.exp(-t * 9) +
          0.45 * Math.sin(TAU * freq * 3.93 * t) * Math.exp(-t * 34)) *
        amp * Math.min(1, t * 800));
    },
    // metallic ting: unrelated partials, like a coin
    ting(t0, freq, amp = 0.2) {
      add(t0, 0.5, (t) =>
        (Math.sin(TAU * freq * t) + 0.6 * Math.sin(TAU * freq * 1.48 * t) + 0.35 * Math.sin(TAU * freq * 2.31 * t)) *
        Math.exp(-t * 11) * amp * Math.min(1, t * 2000));
    },
    // robot servo: buzzy saw sliding between two pitches
    servo(t0, f0, f1, dur, amp = 0.2) {
      let phase = 0;
      add(t0, dur, (t) => {
        phase += (f0 + (f1 - f0) * (t / dur)) / RATE;
        const saw = 2 * (phase % 1) - 1;
        return saw * amp * Math.min(1, t * 200) * Math.min(1, (dur - t) * 60) * (0.8 + 0.2 * Math.sin(TAU * 55 * t));
      });
    },
    // whoosh that rises in pitch and level
    riser(t0, dur, amp = 0.5, from = 500, to = 5000) {
      noise(t0, dur,
        (t) => from * Math.pow(to / from, t / dur),
        (t) => amp * Math.pow(t / dur, 2) * Math.min(1, (dur - t) * 30),
        3);
    },
  };
}

// ── the sounds ───────────────────────────────────────────────────────────

// Silent at both ends, so it loops without a seam.
function breathing() {
  const s = track(2.3, 11);
  const breath = (t0, dur, from, to, amp) =>
    s.noise(t0, dur,
      (t) => from + (to - from) * (t / dur),
      (t) => amp * Math.pow(Math.sin((Math.PI * t) / dur), 1.6),
      0.8);
  breath(0.1, 0.85, 900, 1500, 1); // in through the nose: brighter
  breath(1.1, 1.05, 1000, 550, 0.8); // out: softer and falling
  return s;
}

// ── pieces of the recordings ─────────────────────────────────────────────

const recordings = new Map();

// a recording as mono samples at RATE
function recording(file) {
  if (recordings.has(file)) return recordings.get(file);
  const b = readFileSync(`${OUT_DIR}/${file}`);
  let p = 12, channels, rate, bits, start, size;
  while (p < b.length - 8) {
    const id = b.toString("latin1", p, p + 4), n = b.readUInt32LE(p + 4);
    if (id === "fmt ") {
      channels = b.readUInt16LE(p + 10);
      rate = b.readUInt32LE(p + 12);
      bits = b.readUInt16LE(p + 22);
    }
    if (id === "data") { start = p + 8; size = n; }
    p += 8 + n + (n & 1);
  }
  const bytes = bits / 8, frames = Math.floor(size / (channels * bytes));
  const mono = new Float64Array(Math.floor((frames * RATE) / rate));
  for (let i = 0; i < mono.length; i++) {
    const frame = Math.floor((i * rate) / RATE);
    let sum = 0;
    for (let c = 0; c < channels; c++) {
      sum += b.readIntLE(start + (frame * channels + c) * bytes, bytes) / 2 ** (bits - 1);
    }
    mono[i] = sum / channels;
  }
  recordings.set(file, mono);
  return mono;
}

// `dur` seconds of a recording from `from`, faded at the edges, peak 1
function cut(file, from, dur) {
  const whole = recording(file);
  const clip = whole.slice(Math.round(from * RATE), Math.round((from + dur) * RATE));
  const fadeIn = Math.round(0.003 * RATE), fadeOut = Math.round(dur * 0.35 * RATE);
  let peak = 0;
  for (let i = 0; i < clip.length; i++) {
    clip[i] *= Math.min(1, i / fadeIn, (clip.length - i) / fadeOut);
    peak = Math.max(peak, Math.abs(clip[i]));
  }
  return clip.map((v) => v / peak);
}

const steps = () =>
  [0.69, 1.11, 1.99, 3.3, 4.16].map((t) => cut("Running.wav", t, 0.2));
const jingles = () =>
  [0.9, 1.31, 1.76].map((t) => cut("Running.wav", t, 0.13));
const clothSwish = () => cut("Man.wav", 0.02, 0.38);
const bodyThump = () => cut("Man_Moonwalk.wav", 0.02, 0.13);
const rubs = () =>
  [0.04, 0.14, 0.24].map((t) => cut("Map_Man.wav", t, 0.1));

// Hand up to the chin, three rubs while it stays there, hand back down. He
// stands still before and after, so it is silent then (frames 38-81).
function beard() {
  const s = track(3.73, 22);
  const swish = clothSwish(), [rub1, rub2, rub3] = rubs(), [jingle] = jingles();
  s.clip(1.22, swish, 0.55); // arm comes up (fastest at 1.42)
  s.clip(1.6, rub1, 0.6);
  s.clip(1.72, rub2, 0.5);
  s.clip(1.84, rub3, 0.45);
  s.clip(1.95, swish, 0.5, 0.95); // arm goes down (fastest at 2.18)
  s.clip(2.58, jingle, 0.25); // arm settles
  return s;
}

// The one with real footwork: a step every 0.37s, measured foot by foot.
function dance() {
  const s = track(4.03, 33);
  const feet = steps(), gear = jingles(), swish = clothSwish(), thump = bodyThump();
  s.clip(0.05, swish, 0.35); // lifts off
  s.clip(0.5, thump, 0.6); // both feet come down together
  [0.2, 0.5, 0.967, 1.333, 1.7, 2.067, 2.433, 2.8, 3.167, 3.533].forEach((t, i) => {
    s.clip(t, feet[i % feet.length], i % 2 ? 1 : 0.85, 0.95 + s.rand() * 0.1);
    s.clip(t + 0.05, gear[i % gear.length], 0.3);
    if (i % 2) s.clip(t - 0.17, swish, 0.22, 1.2); // leg swinging through
  });
  s.clip(3.967, feet[0], 0.5); // settles
  return s;
}

// Feet stay planted: ducks, pops up with a fist pump, crouches and bounces,
// rises.
function celebration() {
  const s = track(3.4, 44);
  const feet = steps(), gear = jingles(), swish = clothSwish(), thump = bodyThump();
  s.clip(0.47, swish, 0.5, 0.85); // ducks down
  s.clip(0.73, thump, 0.8);
  s.clip(0.76, gear[0], 0.35);
  s.clip(0.8, swish, 0.6, 1.1); // pops up
  s.clip(1.0, gear[1], 0.45); // fist pump
  s.clip(1.37, swish, 0.55, 1.2); // drops into the crouch
  s.clip(1.53, thump, 0.9);
  s.clip(1.56, gear[2], 0.4);
  [1.93, 2.13, 2.27].forEach((t, i) => {
    s.clip(t, feet[i], 0.45, 0.95 + s.rand() * 0.1); // bounces in it
    s.clip(t + 0.03, gear[i], 0.22);
  });
  s.clip(2.62, swish, 0.55, 0.75); // rises
  s.clip(3.08, feet[3], 0.6); // up again
  s.clip(3.12, gear[0], 0.25);
  return s;
}

// Arms in stiff moves that stop dead, then a few steps. The whirr only runs
// during a move, and each ends on a clunk.
function robotDance() {
  const s = track(3.4, 55);
  const feet = steps(), gear = jingles(), thump = bodyThump();
  [[0.1, 0.15], [0.45, 0.15], [0.7, 0.13], [1.03, 0.1], [1.57, 0.3]].forEach(([t, dur], i) => {
    s.servo(t, i % 2 ? 300 : 170, i % 2 ? 170 : 300, dur, 0.06);
    s.clip(t + dur, thump, 0.5, 1.3);
    s.clip(t + dur, gear[i % gear.length], 0.35);
  });
  [0.17, 1.7, 2.2, 2.33, 2.63].forEach((t, i) => {
    s.clip(t, feet[i], i === 4 ? 0.5 : 0.85, 0.92 + s.rand() * 0.06);
  });
  s.clip(2.87, gear[1], 0.3); // sways
  s.clip(3.2, gear[2], 0.3);
  return s;
}

// A drum and marimba groove: `beat` seconds per beat, over `riff` notes.
function groove(seconds, seed, beat, riff) {
  const s = track(seconds, seed);
  const beats = Math.round(seconds / beat);
  for (let i = 0; i < beats; i++) {
    const t = i * beat;
    s.tom(t, i % 2 ? 150 : 95, i % 2 ? 0.6 : 0.9);
    s.shake(t + beat / 2);
    s.shake(t + (beat * 3) / 4, 0.18);
    if (i % 4 === 3) s.tom(t + beat / 2, 190, 0.45, 0.2);
  }
  riff.forEach(([at, note]) => s.wood(at * beat, note));
  return s;
}

// Builds up: the drums speed up under a rising whoosh, ending on a hit.
function bigWinIn() {
  const s = track(4.93, 66);
  let t = 0.1, gap = 0.48;
  while (t < 4.35) {
    s.tom(t, 110, 0.35 + (0.6 * t) / 4.35);
    t += gap;
    gap = Math.max(0.11, gap * 0.88);
  }
  s.riser(0.8, 3.6, 0.9);
  [A3, C4, D4, E4, G4, A4].forEach((n, i) => s.wood(1.6 + i * 0.47, n, 0.5));
  s.tom(4.4, 75, 1.3, 0.5);
  [A4, C5, E5].forEach((n) => s.wood(4.4, n, 0.55));
  [1320, 1760, 2100].forEach((f, i) => s.ting(4.4 + i * 0.05, f, 0.14));
  return s;
}

// Steady groove with coins tinkling, for the hat held out. Fits end to end.
function bigWinMiddle() {
  const s = groove(3.27, 77, 0.409, [
    [0, A4], [1, C5], [2, A4], [3, G4], [4, E4], [5, G4], [6, A4], [7, E5],
  ]);
  for (let i = 0; i < 12; i++) {
    s.ting(0.1 + s.rand() * 2.85, 1500 + s.rand() * 1400, 0.09);
  }
  return s;
}

// Winds down to a closing cadence.
function bigWinOut() {
  const s = track(4.27, 88);
  const beat = 0.5;
  for (let i = 0; i < 6; i++) {
    s.tom(i * beat, i % 2 ? 150 : 95, 0.8 - i * 0.07);
    s.shake(i * beat + beat / 2, 0.22 - i * 0.02);
  }
  [[0, E5], [0.5, C5], [1, A4], [1.5, G4], [2, E4], [2.5, D4], [3, E4], [3.5, D4], [4, C4], [4.5, D4]]
    .forEach(([at, n]) => s.wood(at * beat * 1.2, n, 0.55));
  s.tom(3.05, 75, 1.1, 0.6);
  [A3, E4, A4].forEach((n) => s.wood(3.05, n, 0.6));
  return s;
}

// A short drum roll into a triumphant three-note call.
function freeSpinOutro() {
  const s = track(2.97, 99);
  for (let i = 0; i < 8; i++) s.tom(i * 0.11, 120, 0.3 + i * 0.07, 0.18);
  [[0.9, A4], [1.15, C5], [1.4, E5]].forEach(([t, n]) => {
    s.wood(t, n, 0.75);
    s.tom(t, 100, 0.8);
  });
  [1760, 2100, 2640].forEach((f, i) => s.ting(1.4 + i * 0.06, f, 0.16));
  s.riser(0.2, 1.2, 0.5);
  return s;
}

// Level is the loudest 30% of the sound, in dB. The recorded Gonzo files sit
// around -27 to -35; the music around -45 (Background.wav at its volume).
const SOUNDS = [
  { file: "Breathing.wav", make: breathing, level: -44 },
  { file: "Beard.wav", make: beard, level: -33 },
  { file: "Dance.wav", make: dance, level: -28 },
  { file: "Celebration.wav", make: celebration, level: -28 },
  { file: "RobotDance.wav", make: robotDance, level: -28 },
  { file: "BigWin_In.wav", make: bigWinIn, level: -27 },
  { file: "BigWin_Middle.wav", make: bigWinMiddle, level: -28 },
  { file: "BigWin_Out.wav", make: bigWinOut, level: -28 },
  { file: "FreeSpin_Outro.wav", make: freeSpinOutro, level: -26 },
];

function loudest30(samples) {
  const size = 2048;
  const windows = [];
  for (let i = 0; i + size <= samples.length; i += size) {
    let sum = 0;
    for (let j = i; j < i + size; j++) sum += samples[j] * samples[j];
    windows.push(sum / size);
  }
  windows.sort((a, b) => b - a);
  const top = windows.slice(0, Math.max(1, Math.floor(windows.length * 0.3)));
  return top.reduce((a, b) => a + b, 0) / top.length;
}

function writeWav(path, samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) =>
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([head, data]));
}

for (const { file, make, level } of SOUNDS) {
  const { out } = make();
  // no click at the very end
  const tail = Math.round(0.03 * RATE);
  for (let i = 0; i < tail; i++) out[out.length - 1 - i] *= i / tail;

  const gain = Math.pow(10, level / 20) / Math.sqrt(loudest30(out));
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    out[i] *= gain;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 1) throw new Error(`${file} clips (peak ${peak.toFixed(2)}): lower its level`);
  writeWav(`${OUT_DIR}/${file}`, out);
  console.log(`${file.padEnd(20)} ${(out.length / RATE).toFixed(2)}s  peak ${peak.toFixed(2)}`);
}
