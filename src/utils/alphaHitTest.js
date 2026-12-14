// alphaHitTest.js — buttons take taps only where they are painted (QA #45).
//
// Pixi hit-tests a sprite against its whole rectangle, so the transparent
// corners around a round or angled button (SPIN, the gear, the + / -, the
// plaques) still took taps. Every sprite with a pointer cursor (what the
// game treats as a button, see GameCanvas pressButton) is tested against
// its picture instead: a tap counts where the pixel under it is not
// see-through. A sprite with an explicit hitArea keeps it.
//
// Each texture's alpha is read once (through the renderer, which handles
// rotated / trimmed atlas frames) and cached. If it can't be read (e.g. a
// cross-origin image without CORS), that sprite falls back to its rectangle.
//
//   initAlphaHitTest(renderer)  // once, after the app is created

import { Sprite, Texture } from "pixi.js";

const ALPHA_MIN = 24; // 0-255: fainter pixels (soft shadows, glow edges) don't count
const alphaCache = new WeakMap(); // texture -> { alpha, width, height } | null

function readAlpha(renderer, texture) {
  if (alphaCache.has(texture)) return alphaCache.get(texture);
  let data = null;
  try {
    const probe = new Sprite(texture); // anchor 0: covers the texture's orig box
    const { pixels, width, height } = renderer.extract.pixels(probe);
    probe.destroy();
    const alpha = new Uint8Array(width * height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3];
    data = { alpha, width, height };
  } catch (error) {
    console.warn("[alphaHitTest] texture alpha not readable, using its rectangle:", error);
  }
  alphaCache.set(texture, data);
  return data;
}

export function initAlphaHitTest(renderer) {
  const boundsTest = Sprite.prototype.containsPoint;
  Sprite.prototype.containsPoint = function containsPoint(point) {
    if (!boundsTest.call(this, point)) return false;
    if (this.cursor !== "pointer" || this.alphaHitTest === false) return true;
    const texture = this.texture;
    // a plain white / empty texture is a deliberate invisible hit box
    if (!texture || texture === Texture.WHITE || texture === Texture.EMPTY) return true;
    const data = readAlpha(renderer, texture);
    if (!data) return true;
    const { width: w, height: h } = texture.orig;
    const px = Math.floor(((point.x + this.anchor.x * w) / w) * data.width);
    const py = Math.floor(((point.y + this.anchor.y * h) / h) * data.height);
    if (px < 0 || py < 0 || px >= data.width || py >= data.height) return false;
    return data.alpha[py * data.width + px] >= ALPHA_MIN;
  };
}
