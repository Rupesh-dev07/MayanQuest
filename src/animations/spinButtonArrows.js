// spinButtonArrows.js — the two arrows painted on the SPIN button turn, as
// in the reference game.
//
// The arrows are part of the spin.png artwork, so the picture is split once,
// in code, into three layers drawn exactly over the button:
//   base    the button with the arrows painted out (filled from the green
//           around them); it becomes the SPIN sprite's own texture, so taps,
//           the press effect and the disabled tint work as before
//   arrows  just the arrows, turning about the disc's centre
//   letters "SPIN", on top, so the arrows pass under it
// The arrows turn slowly while SPIN can be pressed, faster under the mouse,
// and make a quick full turn when it is pressed; they rest while it can't.
//
//   const unbind = bindSpinArrows(parent, spin);  // after the HUD is built

import { Sprite, Texture } from "pixi.js";
import gsap from "gsap";

// in spin.png's own pixels (285 x 282)
const DISC_CENTRE = { x: 142.03, y: 136.6 }; // the gold ring's centre (fitted)
const DISC_RADIUS = 104; // the green face
const LETTERS = { x0: 64, x1: 214, y0: 106, y1: 160 }; // "SPIN"
// Finding the arrows: they are pale shapes on the green, so a pixel is arrow
// where it is brighter than the disc's broad shading around it (a wide blur,
// which keeps the soft gloss on the base). Only within the ring the arrows
// run along, outside the letters, then widened a little to take their soft
// edges too.
const SHADING_RADIUS = 22; // blur that stands for the disc without arrows
const ARROW_LIFT = 7; // brighter than the shading by this much (0..255) = arrow
const ARROW_RING = { inner: 40, outer: 95 }; // where the arrows run, from the centre
const MASK_GROW = 3; // px the arrow area is widened by
const FILL_PASSES = 400; // smoothing passes that paint the arrows out
// the arrows' own colour (pale cream-green), laid over the clean green
const ARROW_COLOUR = [238, 244, 214];
// the drawn arrows (spin.png pixels / degrees, 0 = right, clockwise): band
// centre radius and width, the arc each covers, the head's half-width and
// length, where the first one starts; and how see-through they are
const ARROW_SHAPE = { radius: 74, width: 17, span: 100, headHalf: 20, headLength: 25, start: 128 };
const ARROW_ALPHA = 0.55;
// "SPIN" over the arrows: its pixels are those brighter than the disc's
// shading by LETTER_LIFT.from, solid from from + range; and its shadow
const LETTER_LIFT = { from: 8, range: 18 };
const LETTER_SHADOW = { colour: "rgba(18, 40, 4, 0.75)", blur: 5, offsetY: 2 };

const IDLE_TURN_SECONDS = 6; // one full turn while waiting
const HOVER_TURN_SECONDS = 1.6;
const PRESS_TURN_SECONDS = 0.8; // the quick turn when pressed (eases out)
const PRESS_PULSE = 1.08; // the arrows swell this much for a moment on a press

let _layers = null; // { base, arrows, letters } textures, built once

/**
 * drawArrows — the two arrows as clean shapes on a canvas the size of
 * spin.png: each a curved band round the disc's centre ending in a head,
 * the second the first turned half a circle, both pointing clockwise, in
 * see-through cream (as in the reference). Drawn opaque, then laid down at
 * ARROW_ALPHA so the band and its head are one even tone.
 */
function drawArrows(W, H) {
  const { x: cx, y: cy } = DISC_CENTRE;
  const { radius: r, width: w, span, headHalf, headLength } = ARROW_SHAPE;
  const shape = document.createElement("canvas");
  shape.width = W;
  shape.height = H;
  const ctx = shape.getContext("2d");
  ctx.fillStyle = `rgb(${ARROW_COLOUR.join(",")})`;
  const at = (radius, angle) => [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  const deg = Math.PI / 180;
  [ARROW_SHAPE.start, ARROW_SHAPE.start + 180].forEach((startDeg) => {
    const a0 = startDeg * deg;
    const a1 = (startDeg + span) * deg;
    const tip = a1 + headLength / r; // the head runs on along the circle
    ctx.beginPath();
    ctx.arc(cx, cy, r + w / 2, a0, a1); // outer edge
    ctx.lineTo(...at(r + headHalf, a1)); // head, outer barb
    ctx.lineTo(...at(r, tip)); // head, point
    ctx.lineTo(...at(r - headHalf, a1)); // head, inner barb
    ctx.arc(cx, cy, r - w / 2, a1, a0, true); // inner edge, back to the tail
    ctx.closePath();
    ctx.fill();
  });
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const octx = out.getContext("2d");
  octx.globalAlpha = ARROW_ALPHA;
  octx.drawImage(shape, 0, 0);
  return out;
}

function sourceCanvas(texture) {
  const { width, height } = texture.orig;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const f = texture.frame;
  const image = texture.source.resource;
  if (texture.rotate === 2) {
    // packed turned a quarter: turn it back
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(image, f.x, f.y, f.width, f.height, -f.width / 2, -f.height / 2, f.width, f.height);
  } else {
    ctx.drawImage(image, f.x, f.y, f.width, f.height, 0, 0, width, height);
  }
  return canvas;
}

function buildLayers(texture) {
  const src = sourceCanvas(texture);
  const W = src.width;
  const H = src.height;
  const d = src.getContext("2d").getImageData(0, 0, W, H).data;
  const N = W * H;
  const lum = (i) => 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];

  const inDisc = new Uint8Array(N);
  const inRing = new Uint8Array(N);
  const inLetters = new Uint8Array(N);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const r = Math.hypot(x - DISC_CENTRE.x, y - DISC_CENTRE.y);
      inDisc[i] = d[i * 4 + 3] > 200 && r < DISC_RADIUS - 1 ? 1 : 0;
      inRing[i] = inDisc[i] && r > ARROW_RING.inner && r < ARROW_RING.outer ? 1 : 0;
      inLetters[i] =
        x >= LETTERS.x0 && x <= LETTERS.x1 && y >= LETTERS.y0 && y <= LETTERS.y1 ? 1 : 0;
    }
  }

  // separable box blur of `values` (`channels` per pixel), radius r
  const blur = (values, channels, r) => {
    const out = new Float32Array(values.length);
    for (let pass = 0; pass < 2; pass++) {
      const from = pass ? out.slice() : values;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          for (let c = 0; c < channels; c++) {
            let sum = 0;
            for (let k = -r; k <= r; k++) {
              const xx = pass ? x : Math.min(W - 1, Math.max(0, x + k));
              const yy = pass ? Math.min(H - 1, Math.max(0, y + k)) : y;
              sum += from[(yy * W + xx) * channels + c];
            }
            out[(y * W + x) * channels + c] = sum;
          }
        }
      }
    }
    return out;
  };

  // the disc's broad shading: a wide average of the disc's brightness
  const lumIn = new Float32Array(N);
  for (let i = 0; i < N; i++) lumIn[i] = inDisc[i] * lum(i);
  const lumSum = blur(lumIn, 1, SHADING_RADIUS);
  const discSum = blur(Float32Array.from(inDisc), 1, SHADING_RADIUS);

  // the arrow area: brighter than that shading, in the ring, not the letters
  let mask = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!inRing[i] || inLetters[i] || !discSum[i]) continue;
    if (lum(i) - lumSum[i] / discSum[i] > ARROW_LIFT) mask[i] = 1;
  }
  // widened, to take the arrows' soft edges too
  for (let g = 0; g < MASK_GROW; g++) {
    const grown = mask.slice();
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (mask[i] || !inDisc[i] || inLetters[i]) continue;
        if (mask[i - 1] || mask[i + 1] || mask[i - W] || mask[i + W]) grown[i] = 1;
      }
    }
    mask = grown;
  }

  // paint the arrow area out: start from the shading, then let the green
  // around it flow in (each pass averages a pixel's neighbours) until smooth
  const fill = new Float32Array(N * 3);
  const rgbIn = new Float32Array(N * 3);
  const keep = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const k = inDisc[i] && !mask[i] ? 1 : 0;
    keep[i] = k;
    for (let c = 0; c < 3; c++) {
      rgbIn[i * 3 + c] = k * d[i * 4 + c];
      fill[i * 3 + c] = d[i * 4 + c];
    }
  }
  const rgbSum = blur(rgbIn, 3, SHADING_RADIUS);
  const keepSum = blur(keep, 1, SHADING_RADIUS);
  const holes = [];
  for (let i = 0; i < N; i++) {
    if (!mask[i]) continue;
    holes.push(i);
    const w = keepSum[i] || 1;
    for (let c = 0; c < 3; c++) fill[i * 3 + c] = rgbSum[i * 3 + c] / w;
  }
  for (let pass = 0; pass < FILL_PASSES; pass++) {
    for (const i of holes) {
      for (let c = 0; c < 3; c++) {
        fill[i * 3 + c] =
          (fill[(i - 1) * 3 + c] + fill[(i + 1) * 3 + c] + fill[(i - W) * 3 + c] + fill[(i + W) * 3 + c]) / 4;
      }
    }
  }

  // the layers
  const base = new ImageData(new Uint8ClampedArray(d), W, H);
  const arrows = new ImageData(W, H);
  const letters = new ImageData(W, H);
  const fillLum = (i) => 0.3 * fill[i * 3] + 0.59 * fill[i * 3 + 1] + 0.11 * fill[i * 3 + 2];
  const arrowLum = 0.3 * ARROW_COLOUR[0] + 0.59 * ARROW_COLOUR[1] + 0.11 * ARROW_COLOUR[2];
  for (const i of holes) {
    // the base: clean green
    for (let c = 0; c < 3; c++) base.data[i * 4 + c] = fill[i * 3 + c];
    // the arrow: its colour laid over that green, as strong as it was there
    const a = Math.min(1, Math.max(0, (lum(i) - fillLum(i)) / (arrowLum - fillLum(i))));
    if (a <= 0.02) continue;
    arrows.data[i * 4] = ARROW_COLOUR[0];
    arrows.data[i * 4 + 1] = ARROW_COLOUR[1];
    arrows.data[i * 4 + 2] = ARROW_COLOUR[2];
    arrows.data[i * 4 + 3] = Math.round(255 * a);
  }
  // the letters: their own pixels, on top so the arrows pass under them
  for (let i = 0; i < N; i++) {
    if (!inLetters[i] || !inDisc[i] || !discSum[i]) continue;
    const lift = lum(i) - lumSum[i] / discSum[i];
    // solid over its whole body (a soft ramp let the arrows show through)
    const a = Math.min(1, Math.max(0, (lift - LETTER_LIFT.from) / LETTER_LIFT.range));
    if (a <= 0) continue;
    letters.data[i * 4] = d[i * 4];
    letters.data[i * 4 + 1] = d[i * 4 + 1];
    letters.data[i * 4 + 2] = d[i * 4 + 2];
    letters.data[i * 4 + 3] = Math.round(255 * a);
  }

  const toTexture = (imageData) => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    c.getContext("2d").putImageData(imageData, 0, 0);
    return Texture.from(c);
  };
  // QA #22: the arrows are drawn fresh (smooth, both the same) instead of
  // the cut-out ones, whose edges came out ragged and uneven
  // the letters with a soft dark shadow, so "SPIN" reads clearly on top of
  // the arrows turning under it (the arrows are the same pale tone)
  const lettersWithShadow = () => {
    const plain = document.createElement("canvas");
    plain.width = W;
    plain.height = H;
    plain.getContext("2d").putImageData(letters, 0, 0);
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const ctx = out.getContext("2d");
    ctx.shadowColor = LETTER_SHADOW.colour;
    ctx.shadowBlur = LETTER_SHADOW.blur;
    ctx.shadowOffsetY = LETTER_SHADOW.offsetY;
    ctx.drawImage(plain, 0, 0);
    return Texture.from(out);
  };
  return { base: toTexture(base), arrows: Texture.from(drawArrows(W, H)), letters: lettersWithShadow() };
}

/**
 * bindSpinArrows — splits the SPIN button into its layers in `parent` and
 * keeps the arrows turning. Returns an unbind function (call it before the
 * HUD is torn down).
 */
export function bindSpinArrows(parent, spin) {
  if (!spin?.texture?.source?.resource) return () => {};
  _layers ??= buildLayers(spin.texture);

  const { width: W, height: H } = spin.texture.orig;
  spin.texture = _layers.base;

  const arrows = new Sprite(_layers.arrows);
  arrows.label = "spin-arrows";
  arrows.eventMode = "none";
  arrows.anchor.set(DISC_CENTRE.x / W, DISC_CENTRE.y / H);
  const letters = new Sprite(_layers.letters);
  letters.label = "spin-letters";
  letters.eventMode = "none";
  letters.anchor.set(spin.anchor.x, spin.anchor.y);
  arrows.zIndex = spin.zIndex + 0.1;
  letters.zIndex = spin.zIndex + 0.2;
  parent.addChild(arrows, letters);
  // the press effect shrinks them with the button
  spin.pressFollowers = [...(spin.pressFollowers ?? []), arrows, letters];

  let hovered = false;
  // a press: one extra full turn that starts fast and eases to a stop
  // (instead of a flat-speed burst), with a little pulse of the arrows
  const press = { turn: 0 };
  let pressedTurn = 0; // what of that turn has been applied so far
  spin.on("pointerover", () => (hovered = true));
  spin.on("pointerout", () => (hovered = false));
  spin.on("pointerdown", () => {
    gsap.killTweensOf(press);
    press.turn = pressedTurn = 0;
    gsap.to(press, { turn: 1, duration: PRESS_TURN_SECONDS, ease: "power3.out" });
    arrowPulse.value = 1;
    gsap.killTweensOf(arrowPulse);
    gsap.to(arrowPulse, { value: PRESS_PULSE, duration: 0.12, ease: "sine.out", yoyo: true, repeat: 1 });
  });
  const arrowPulse = { value: 1 };

  const tick = () => {
    if (spin.destroyed || arrows.destroyed) return;
    // follow the button: place, size, look
    const sx = spin.scale.x;
    const sy = spin.scale.y;
    arrows.position.set(
      spin.x + (DISC_CENTRE.x - spin.anchor.x * W) * sx,
      spin.y + (DISC_CENTRE.y - spin.anchor.y * H) * sy,
    );
    letters.position.set(spin.x, spin.y);
    if (!gsap.isTweening(arrows.scale)) arrows.scale.set(sx * arrowPulse.value, sy * arrowPulse.value);
    if (!gsap.isTweening(letters.scale)) letters.scale.set(sx, sy);
    arrows.visible = letters.visible = spin.visible;
    arrows.alpha = letters.alpha = spin.alpha;
    arrows.tint = letters.tint = spin.tint;

    // turn only while SPIN can be pressed
    const live = spin.visible && spin.eventMode !== "none";
    const dt = Math.min(0.05, gsap.ticker.deltaRatio() / 60);
    const turnsPerSecond = live ? 1 / (hovered ? HOVER_TURN_SECONDS : IDLE_TURN_SECONDS) : 0;
    // the press turn's progress since the last frame
    const pressStep = press.turn - pressedTurn;
    pressedTurn = press.turn;
    arrows.rotation += (turnsPerSecond * dt + pressStep) * Math.PI * 2;
  };
  gsap.ticker.add(tick);
  return () => gsap.ticker.remove(tick);
}
