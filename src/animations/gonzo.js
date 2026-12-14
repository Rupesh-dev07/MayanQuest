// gonzo.js — the Gonzo character (public/assets/spines/gonzo), hooked into
// the game's spin lifecycle. GameCanvas calls:
//
//   initGonzo(parent, isLandscape) — once the game is on screen
//   gonzoSetLayout(isLandscape)    — on every orientation flip
//   gonzoSpinStarted()             — when a spin starts
//   gonzoRoundResult(outcome)      — when a round has fully resolved
//   destroyGonzo()                 — when the game screen goes away
//
// Dedicated sequences, played only when the game asks (not wired yet):
//   gonzoPlayBigWin(), gonzoFreeSpinIntro(), gonzoFreeSpinOutro()
//
// Gonzo is ~13 MB, so he is not part of the boot load: initGonzo fetches him
// after the loader has gone and he drops in once he has arrived. Layers:
//   gonzoDirector.js   decides whether and how he reacts to events
//   gonzoController.js plays it: priorities, steps, idle loop
//   config/gonzoConfig.js  animation pools and pacing

import { Spine } from "@esotericsoftware/spine-pixi-v8";
import { Ticker } from "pixi.js";
import { GONZO } from "../assets.js";
import { GAME_CONFIG } from "../config/gameConfig.js";
import {
  BIG_WIN_MIDDLE_LOOPS,
  GONZO_ANIM,
  GONZO_PRIORITY,
} from "../config/gonzoConfig.js";
import { useGameStore } from "../gameStore/useGameStore.js";
import { acquireBundle, releaseBundle } from "../assetsHandler/onDemandAssets.js";
import { GonzoController } from "./gonzoController.js";
import { GonzoDirector } from "./gonzoDirector.js";

let _controller = null;
let _director = null;
let _spine = null;
let _initPromise = null;
let _isLandscape = true;
// identifies the current initGonzo; a load that finishes after destroyGonzo
// (or after a newer init) sees a different token and backs out
let _initToken = null;

// his layer in the main scene: over the board (5: symbols and their
// Spines), under the HUD with the spin buttons (9.5, uiTexture.js)
export const GONZO_Z = 5.5;

// true while he stands in the middle of the screen (free spin outro)
let _centreStage = false;
// off stage from the start: free spins resumed from /init (gonzoGoAway)
let _startAway = false;

/** gonzoGoAway — off stage now (or as soon as he loads), until the free spin outro. */
export function gonzoGoAway() {
  _startAway = true;
  _controller?.goAway();
}

const layoutFor = (isLandscape) => {
  const config = isLandscape ? GAME_CONFIG.landscape : GAME_CONFIG.portrait;
  return _centreStage ? config.gonzoCentre : config.gonzo;
};

// The export sizes some sequence attachments from a 1x1 placeholder first
// frame (GonozEntry's "entry/entry1"), which scales every real frame down
// to nothing. Size them from the first real frame instead. Runs once per
// SkeletonData.
function fixPlaceholderSequences(skeletonData) {
  if (skeletonData.gonzoSequencesFixed) return;
  skeletonData.gonzoSequencesFixed = true;
  for (const skin of skeletonData.skins) {
    for (const { attachment } of skin.getAttachments()) {
      const regions = attachment?.sequence?.regions;
      if (!regions || attachment.width > 1 || attachment.height > 1) continue;
      const real = regions.find((r) => r?.originalWidth > 1);
      if (!real) continue;
      attachment.width = real.originalWidth;
      attachment.height = real.originalHeight;
      attachment.sequence.update(attachment);
    }
  }
}

/** initGonzo — loads Gonzo, adds him to `parent` and plays his entry. */
export function initGonzo(parent, isLandscape) {
  _isLandscape = isLandscape;
  if (_initPromise) return _initPromise;
  const token = (_initToken = {});
  _initPromise = acquireBundle(GONZO.bundle)
    .then(() => {
      if (_initToken !== token || parent.destroyed) {
        releaseBundle(GONZO.bundle);
        return;
      }
      _spine = Spine.from({ skeleton: GONZO.skeleton, atlas: GONZO.atlas });
      fixPlaceholderSequences(_spine.skeleton.data);
      _spine.label = "gonzo";
      _spine.zIndex = GONZO_Z;
      parent.addChild(_spine);

      _controller = new GonzoController(_spine);
      // no idle variations while a round or autoplay is running
      _director = new GonzoDirector(_controller, () => {
        const { roundPhase, autoplay } = useGameStore.getState();
        return roundPhase !== "idle" || autoplay.active;
      });
      _controller.setLayout(layoutFor(_isLandscape), _isLandscape);
      // free spins already running (resumed from /init): he is off stage
      // until their outro brings him back
      if (_startAway) _controller.goAway();
      else _controller.play(GONZO_PRIORITY.ENTRY, [GONZO_ANIM.entry]);
    })
    .catch((err) => {
      console.error("gonzo: failed to load", err);
      if (_initToken === token) _initPromise = null; // allow a retry
    });
  return _initPromise;
}

/** gonzoSetLayout — new orientation: position, scale and portrait variants. */
export function gonzoSetLayout(isLandscape) {
  _isLandscape = isLandscape;
  _controller?.setLayout(layoutFor(isLandscape), isLandscape);
}

/** gonzoSpinStarted — a spin began; he may glance at the reels. */
export function gonzoSpinStarted() {
  _director?.spinStarted();
}

/**
 * gonzoRoundResult — a round has fully resolved. `outcome` is
 * { win, bet, tumbles }: the round's total win and bet as the server sent
 * them, and how many tumbles it had. The director decides whether he
 * reacts at all; nothing waits for him.
 */
export function gonzoRoundResult(outcome) {
  return _director?.roundFinished(outcome) ?? "none";
}

// ── dedicated sequences: for the game to call under its own conditions ──

/** gonzoPlayBigWin — bigWin In, middle, Out; resolves when done (false if not played). */
export function gonzoPlayBigWin() {
  if (!_controller) return Promise.resolve(false);
  return _controller.play(GONZO_PRIORITY.BIG_WIN, [
    GONZO_ANIM.bigWinIn,
    ...Array(BIG_WIN_MIDDLE_LOOPS).fill(GONZO_ANIM.bigWinMiddle),
    GONZO_ANIM.bigWinOut,
  ]);
}

/**
 * gonzoFreeSpinIntro — walks off into the temple and stays off stage
 * (hidden) until gonzoFreeSpinEntry brings him back.
 */
export function gonzoFreeSpinIntro() {
  if (!_controller) return Promise.resolve(false);
  return _controller.play(GONZO_PRIORITY.FREE_SPIN, [GONZO_ANIM.freeSpinIntro], {
    away: true,
  });
}

/**
 * gonzoFreeSpinEntry — after the intro: back at the spot the game opens
 * with (his usual layout), dropping in with GonozEntry, then breathing
 * through the free spins. Resolves when the entry finishes.
 */
export function gonzoFreeSpinEntry() {
  _startAway = false;
  if (!_controller) return Promise.resolve(false);
  gonzoCentreStage(false); // usual spot and layer
  return _controller.play(GONZO_PRIORITY.FREE_SPIN, [GONZO_ANIM.entry]);
}

/**
 * gonzoFreeSpinStep — plays one free spin outro animation (by name, e.g.
 * GONZO_ANIM.freeSpinOutro / bigWinIn / outroMiddle / outroExit) and
 * resolves on its complete event (false if it couldn't play). The game
 * strings these together itself (GameCanvas runFreeSpinOutro). It holds
 * its last frame until the next step; pass { hold: false } on the last
 * one so he goes back to breathing.
 */
export function gonzoFreeSpinStep(name, { hold = true } = {}) {
  _startAway = false;
  if (!_controller) return Promise.resolve(false);
  // each step is its own request: the key keeps a repeat of the same
  // animation (middle, looped) a fresh play rather than joining the last
  return _controller.play(GONZO_PRIORITY.FREE_SPIN, [name], {
    key: `${name}#${++_stepId}`,
    hold, // no breathing frame between one step and the next
  });
}
let _stepId = 0;

/**
 * gonzoMoonDance — the moondance while the reels slow down for a third
 * scatter, at `timeScale` (the spin speed). Not played while he is off
 * stage (free spins). Resolves when it ends (false if not played).
 */
export function gonzoMoonDance(timeScale = 1) {
  if (!_controller || _controller.away) return Promise.resolve(false);
  return _controller.play(GONZO_PRIORITY.MAJOR_WIN, [GONZO_ANIM.moonDance], {
    timeScale,
  });
}

/** gonzoAnimationSeconds — length of one of his animations, or `fallback`. */
export function gonzoAnimationSeconds(name, fallback) {
  if (!_spine || !_controller) return fallback;
  const anim = _spine.skeleton.data.findAnimation(_controller.resolve(name));
  return anim?.duration ?? fallback;
}

/**
 * gonzoCentreStage — true: stand in the middle of the screen (free spin
 * outro); false: his usual spot. `zIndex` is his layer (GONZO_Z
 * normally). Follows orientation changes either way.
 */
export function gonzoCentreStage(on, zIndex = GONZO_Z) {
  _centreStage = on;
  if (!_spine) return;
  _spine.zIndex = zIndex;
  _controller.setLayout(layoutFor(_isLandscape), _isLandscape);
}

// Where the hat's opening is inside his drawn frame, as fractions of it
// (0,0 top-left .. 1,1 bottom-right), per animation. In bigWin_middle he
// holds it out in front like a bowl (measured against the frame on screen).
const HAT_IN_FRAME = {
  bigWin_middle: { x: 0.75, y: 0.32 },
  bigWin_In: { x: 0.75, y: 0.32 }, // ends in the same pose
  default: { x: 0.5, y: 0.06 }, // on his head
};

const _quad = new Float32Array(8);

// the box around what is drawn right now, in his parent's coordinates. Every
// animation keeps an attachment in every slot (most hidden), so only the
// visible ones count — the Spine's own bounds cover all of them.
function drawnFrame() {
  let box = null;
  for (const slot of _spine.skeleton.slots) {
    const pose = slot.appliedPose;
    const att = pose.getAttachment();
    if (!att?.getOffsets || !(att.width > 2) || !slot.bone.active) continue;
    if ((pose.color?.a ?? 1) < 0.05) continue;
    att.computeWorldVertices(slot, att.getOffsets(pose), _quad, 0, 2);
    for (let i = 0; i < 8; i += 2) {
      const x = _spine.x + _quad[i] * _spine.scale.x;
      const y = _spine.y + _quad[i + 1] * _spine.scale.y;
      if (!box) box = { x0: x, x1: x, y0: y, y1: y };
      box.x0 = Math.min(box.x0, x);
      box.x1 = Math.max(box.x1, x);
      box.y0 = Math.min(box.y0, y);
      box.y1 = Math.max(box.y1, y);
    }
  }
  return box;
}

/**
 * gonzoHatPoint — where his hat's opening is right now, in `space`'s
 * coordinates (from what is drawn, so it follows him), or null.
 */
export function gonzoHatPoint(space) {
  if (!_spine?.visible || !_spine.parent || !space) return null;
  const box = drawnFrame();
  if (!box) return null;
  const name = (_spine.state.tracks[0]?.animation.name ?? "").replace(/_portrait$/, "");
  const at = HAT_IN_FRAME[name] ?? HAT_IN_FRAME.default;
  return space.toLocal(
    {
      x: box.x0 + (box.x1 - box.x0) * at.x,
      y: box.y0 + (box.y1 - box.y0) * at.y,
    },
    _spine.parent,
  );
}

/**
 * gonzoWhenProgress — resolves once his animation `name` has played
 * `fraction` (0..1) of its length: true then, or false if it stopped or was
 * never playing. Checked every frame against the animation itself, so it
 * keeps in step with however fast it actually plays.
 */
export function gonzoWhenProgress(name, fraction) {
  return new Promise((resolve) => {
    if (!_spine) return resolve(false);
    const check = () => {
      const entry = _spine?.state.tracks[0];
      const playing = entry?.animation.name.replace(/_portrait$/, "") === name;
      // not (or no longer) playing: it ended before getting there
      const done = playing
        ? entry.trackTime >= entry.animation.duration * fraction
        : true;
      if (!done) return;
      Ticker.shared.remove(check);
      resolve(playing);
    };
    Ticker.shared.add(check);
    check();
  });
}

/** gonzoAnimationName — what he is playing now (portrait suffix dropped), or null. */
export function gonzoAnimationName() {
  const name = _spine?.state.tracks[0]?.animation.name;
  return name ? name.replace(/_portrait$/, "") : null;
}

/** gonzoDisplay — his Spine (to layer things just under him), or null. */
export const gonzoDisplay = () => _spine;

/** destroyGonzo — removes him and lets the bundle unload. */
export function destroyGonzo() {
  _initToken = null;
  _initPromise = null;
  if (!_spine) return;
  _controller.destroy();
  // drop the cached SkeletonData too: its textures go when the bundle unloads
  _spine.unloadFromCache();
  _spine.destroy();
  _spine = null;
  _controller = null;
  _director = null;
  releaseBundle(GONZO.bundle);
}
