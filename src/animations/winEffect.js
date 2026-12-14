

import { Assets } from "pixi.js";
import { Spine } from "@esotericsoftware/spine-pixi-v8";
import { WIN_EFFECT, registerAssetBundles } from "../assets.js";
import { speedTimeScale } from "../gameSpeed.js";

export const WIN_EFFECT_ANIMATIONS = { win: "win", disappear: "disappear" };


const EFFECT_SCALE = {
  [WIN_EFFECT_ANIMATIONS.win]: 1,
  [WIN_EFFECT_ANIMATIONS.disappear]: 0.5,
};

let loadPromise = null;
let loaded = false;
const pool = [];
console.log("win Efectttttt>>>>>>>>>>>>");
/** loadWinEffect — loads the WinEffect bundle once. */
export function loadWinEffect() {
  loadPromise ??= registerAssetBundles()
    .then(() => Assets.loadBundle("WinEffect"))
    .then(() => (loaded = true))
    .catch((err) => console.error("winEffect: failed to load", err));
  return loadPromise;
}

// a reused effect goes back to its setup pose first (it still holds the
// pose its last animation ended in)
function acquireEffect() {
  const effect = pool.pop() ?? Spine.from(WIN_EFFECT);
  effect.state.clearTracks();
  effect.skeleton.setupPose();
  effect.visible = true;
  return effect;
}

// the frame layer: the visible region attachment closest to a symbol tile
// (~258 px) — for "win" that is the glow frame ("glowDark")
const TILE = 258;
const _corners = new Float32Array(8);
function frameCentreNow(effect) {
  let best = null;
  for (const slot of effect.skeleton.slots) {
    const pose = slot.appliedPose;
    const att = pose.getAttachment();
    if (!att?.getOffsets || !att.width || (pose.color?.a ?? 1) < 0.05) continue;
    const off = Math.abs(att.width / TILE - 1) + Math.abs(att.height / TILE - 1);
    if (off > 0.4 || (best && off >= best.off)) continue;
    att.computeWorldVertices(slot, att.getOffsets(pose), _corners, 0, 2);
    best = {
      off,
      x: (_corners[0] + _corners[2] + _corners[4] + _corners[6]) / 4,
      y: (_corners[1] + _corners[3] + _corners[5] + _corners[7]) / 4,
    };
  }
  return best;
}

/**
 * keepOnCell — after every pose update, moves the effect so its frame layer
 * is centred on `sprite`'s cell. It used to be placed once at the start and
 * then left alone, so anything that nudged it showed as the glow frame
 * sitting higher than the symbol from the second win on.
 */
function keepOnCell(effect, sprite) {
  effect.afterUpdateWorldTransforms = () => {
    const c = frameCentreNow(effect) ?? { x: 0, y: 0 };
    effect.position.set(
      sprite.x - c.x * effect.scale.x,
      sprite.y - c.y * effect.scale.y,
    );
  };
}

function releaseEffect(effect) {
  effect.afterUpdateWorldTransforms = () => {};
  effect.state.clearTracks();
  effect.removeFromParent();
  effect.visible = false;
  pool.push(effect);
}

/**
 * playEffectOn — plays one effect animation over one sprite; resolves when
 * done. With `duration` (seconds at normal speed) it is stretched to last
 * exactly that long, so it ends together with the symbol's own animation.
 */
function playEffectOn(sprite, animation, duration) {
  return new Promise((resolve) => {
    const effect = acquireEffect();
    effect.scale.set(sprite.scale.x * (EFFECT_SCALE[animation] ?? 1));
    effect.position.set(sprite.x, sprite.y);
    keepOnCell(effect, sprite); // frame layer held on the cell every frame
    effect.zIndex = sprite.zIndex + 2;
    sprite.parent.addChild(effect);
    console.log("jjjjjjjjjjjjj");
    // its own length stretched to `duration`, then the spin speed on top
    const own = effect.skeleton.data.findAnimation(animation)?.duration;
    const stretch = duration > 0 && own > 0 ? own / duration : 1;
    effect.state.timeScale = stretch * speedTimeScale();
    const entry = effect.state.setAnimation(0, animation, false);
    entry.listener = {
      complete: () => {
        releaseEffect(effect);
        resolve();
      },
    };
    effect.update(0); // first frame applied before it is ever drawn
  });
}

/**
 * playWinEffects — plays the effect over each sprite in `sprites` (the
 * winning cells), all at once. Resolves when they have all finished.
 * `durationFor(sprite)` may give each cell's length in seconds (its
 * symbol's animation), so effect and symbol end together.
 */
export function playWinEffects(
  sprites,
  animation = WIN_EFFECT_ANIMATIONS.win,
  durationFor = () => 0,
) {
  if (!loaded || !sprites?.length) return Promise.resolve();
  return Promise.all(
    sprites
      .filter((sprite) => sprite?.parent)
      .map((sprite) => playEffectOn(sprite, animation, durationFor(sprite))),
  );
}
