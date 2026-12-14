// symbolAnimation.js — Spine animations for the board symbols.
//
// Each symbol's Spine export is listed in config/symbolConfig.js. Every
// export has an idle and a win animation. To animate a symbol, a Spine is
// placed over its sprite, the sprite is hidden while it plays, then the
// sprite comes back.

import { Assets } from "pixi.js";
import { Physics, Spine } from "@esotericsoftware/spine-pixi-v8";
import { SYMBOLS, WIN_SYMBOL_ANIMATION } from "../config/symbolConfig.js";
import { registerAssetBundles, symbolSpineAliases } from "../assets.js";
import { isWildRevealed } from "./wildSymbol.js";
import { coverSprite } from "./spriteCover.js";
import { speedTimeScale } from "../gameSpeed.js";

// symbol key -> Spine export folder/file and its animation names
const SYMBOL_SPINES = Object.fromEntries(
  SYMBOLS.map(({ key, spine }) => [key, spine]),
);

let loadPromise = null;
const loadedKeys = new Set();
const pool = new Map(); // symbol key -> idle Spine instances, reused between wins

/**
 * loadSymbolSpines — loads every symbol's skeleton + atlas once, from the
 * SymbolSpines bundle in src/assets.js. Symbols whose files fail to load are
 * skipped (their sprite just stays static).
 */
export function loadSymbolSpines() {
  if (loadPromise) return loadPromise;

  loadPromise = registerAssetBundles().then(() =>
    Promise.all(
      Object.keys(SYMBOL_SPINES).map(async (key) => {
        const { skeleton, atlas } = symbolSpineAliases(key);
        try {
          await Assets.load([skeleton, atlas]);
          loadedKeys.add(key);
        } catch (err) {
          console.error(
            `symbolAnimation: failed to load spine for ${key}`,
            err,
          );
        }
      }),
    ),
  );
  return loadPromise;
}

// the symbol tile in the static sheet images; the Spine slot drawing the
// tile is the one of (about) this size
const TILE_W = 258;
const TILE_H = 254;
const TILE_TOLERANCE = 0.1;

// The slot that draws the symbol's tile: the region attachment closest to
// the tile's size. Matching on size, not on the slot's name, because the
// exports name it inconsistently ("Frame", "2 frame", "11 flame", ...).
function tileSlot(skeleton) {
  let best = null;
  for (const slot of skeleton.slots) {
    const att = slot.appliedPose.getAttachment();
    if (att?.x === undefined || !att.width || !att.height) continue;
    const off =
      Math.abs(att.width / TILE_W - 1) + Math.abs(att.height / TILE_H - 1);
    if (off > TILE_TOLERANCE * 2) continue;
    if (!best || off < best.off) best = { slot, off };
  }
  return best?.slot ?? null;
}

/**
 * frameCenter — centre of the symbol's tile in the Spine's local space, so
 * the Spine can be lined up with the sprite (anchored at its centre). Also
 * used for other tile-sized Spines (scatterSymbol.js).
 */
export function frameCenter(spine) {
  const { skeleton } = spine;
  skeleton.setupPose();
  skeleton.updateWorldTransform(Physics.update);
  const slot = tileSlot(skeleton);
  if (!slot) {
    console.warn("symbolAnimation: no tile-sized slot, Spine may be offset");
    return { x: 0, y: 0 };
  }
  spine.tileSlotIndex = slot.data.index; // for tileNow
  const att = slot.appliedPose.getAttachment();
  const bone = slot.bone.appliedPose;
  return {
    x: bone.worldX + att.x * bone.a + att.y * bone.b,
    y: bone.worldY + att.x * bone.c + att.y * bone.d,
  };
}

// Strips the slots a symbol's config lists in `hideSlots` out of its
// skeleton data (once per symbol), so no animation can show them — e.g. F's
// export carries a "Buy Free Spin" banner that isn't part of the symbol.
const strippedKeys = new Set();
function stripHiddenSlots(key, spine) {
  const hide = SYMBOL_SPINES[key]?.hideSlots;
  if (!hide?.length || strippedKeys.has(key)) return;
  strippedKeys.add(key);
  const data = spine.skeleton.data;
  for (const name of hide) {
    const slotData = data.findSlot(name);
    if (!slotData) continue;
    for (const skin of data.skins) {
      skin
        .getAttachments()
        .filter((entry) => entry.slotIndex === slotData.index)
        .forEach((entry) => skin.removeAttachment(entry.slotIndex, entry.name));
    }
    slotData.attachmentName = null;
  }
}

// Glow layers (Back Glow, Circle glow, ...) are exported centred 5–8 px
// above the tile, so during a win the light sits high and the symbol reads
// as rising. Once per symbol, every glow-sized region attachment is moved
// so its centre is on the tile's centre. Glows are the attachments at least
// this big (the tile itself is ~258 px).
const GLOW_MIN_SIZE = 400;
// scratch buffer for an attachment's four drawn corners
const _corners = new Float32Array(8);
const centredKeys = new Set();
function centreGlows(key, spine) {
  if (centredKeys.has(key)) return;
  centredKeys.add(key);
  const { skeleton } = spine;
  const tile = spine.frameCenter; // setup pose is applied by frameCenter
  for (const skin of skeleton.data.skins) {
    for (const { slotIndex, attachment: att } of skin.getAttachments()) {
      if (!att?.sequence || att.x === undefined) continue; // region attachments
      if (att.width < GLOW_MIN_SIZE || att.height < GLOW_MIN_SIZE) continue;
      const slot = skeleton.slots[slotIndex];
      const bone = slot.bone.appliedPose;
      // centre of what is actually drawn (atlas regions are trimmed, so
      // that isn't att.x/y) minus the tile centre, in skeleton space...
      att.computeWorldVertices(slot, att.getOffsets(slot.appliedPose), _corners, 0, 2);
      const dx = (_corners[0] + _corners[2] + _corners[4] + _corners[6]) / 4 - tile.x;
      const dy = (_corners[1] + _corners[3] + _corners[5] + _corners[7]) / 4 - tile.y;
      // ...back into the bone's space, where the attachment's x/y live
      const det = bone.a * bone.d - bone.b * bone.c;
      if (!det) continue;
      att.x -= (bone.d * dx - bone.b * dy) / det;
      att.y -= (bone.a * dy - bone.c * dx) / det;
      att.sequence.update(att);
    }
  }
}

// a ready-to-play Spine for `key`: hidden slots stripped, tile centre
// found, glows centred on the tile
function buildSpine(key) {
  const spine = Spine.from(symbolSpineAliases(key));
  stripHiddenSlots(key, spine);
  spine.frameCenter = frameCenter(spine);
  // the tile's side at rest (setup pose is still applied): animations are
  // held to this size (keepTileCentred)
  spine.tileRestEdge = tileNow(spine)?.edge ?? 0;
  centreGlows(key, spine);
  return spine;
}

// A pooled Spine still holds the pose its last animation ended (or was cut
// off) in; back to the setup pose before it is reused, so nothing the next
// animation doesn't key is left out of place.
function acquireSpine(key) {
  const reused = pool.get(key)?.pop();
  if (!reused) return buildSpine(key);
  reused.state.clearTracks();
  reused.skeleton.setupPose();
  return reused;
}

/**
 * createSymbolSpine — a fresh Spine for `key`, prepared like the ones the
 * game plays (hidden slots stripped, tile centre found, glows centred), or null if that
 * symbol's Spine isn't loaded. Not pooled: destroy it when done.
 */
export function createSymbolSpine(key) {
  if (!loadedKeys.has(key)) return null;
  return buildSpine(key);
}

/**
 * placeOverSprite — lines a Spine up over its board sprite: tile centre on
 * the sprite's centre, plus the symbol's measured `spine.offset`. `center`
 * is the tile centre to line up (default: where it sits at rest);
 * `sizeFix` scales the Spine on top of the sprite's scale.
 */
export function placeOverSprite(
  spine,
  sprite,
  key = sprite.symbolKey,
  center = spine.frameCenter,
  sizeFix = 1,
) {
  const offset = SYMBOL_SPINES[key]?.offset ?? { x: 0, y: 0 };
  const scale = sprite.scale.x * sizeFix;
  spine.scale.set(scale);
  spine.position.set(
    sprite.x + offset.x * sprite.scale.x - center.x * scale,
    sprite.y + offset.y * sprite.scale.y - center.y * scale,
  );
}

// Where the tile is drawn right now and how big, in the Spine's local space
// (the win animations scale it and move it while they play). `edge` is the
// length of one side, which doesn't change when the tile tilts.
function tileNow(spine) {
  const slot = spine.skeleton.slots[spine.tileSlotIndex];
  const att = slot?.appliedPose.getAttachment();
  if (!att?.computeWorldVertices) return null;
  att.computeWorldVertices(slot, att.getOffsets(slot.appliedPose), _corners, 0, 2);
  return {
    x: (_corners[0] + _corners[2] + _corners[4] + _corners[6]) / 4,
    y: (_corners[1] + _corners[3] + _corners[5] + _corners[7]) / 4,
    edge: Math.hypot(_corners[2] - _corners[0], _corners[3] - _corners[1]),
  };
}

/**
 * keepTileCentred — while the Spine plays, re-fits it to `sprite` after
 * every pose update: the tile stays centred on the cell and at its resting
 * size. The exports' win animations were made inconsistently (A, B, E and
 * F swell to ~120%, D ~107%, C and G not at all, and they grew upward from
 * the bottom edge), so side by side some tiles looked bigger or higher than
 * others. Locked, every symbol stays exactly cell-sized and in place; the
 * rest of each animation still plays.
 */
function keepTileCentred(spine, sprite, key) {
  if (spine.tileSlotIndex == null || !spine.tileRestEdge) return;
  spine.afterUpdateWorldTransforms = () => {
    const tile = tileNow(spine);
    if (!tile?.edge) return;
    placeOverSprite(spine, sprite, key, tile, spine.tileRestEdge / tile.edge);
  };
}

/** symbolSpineAnimation — the configured animation name, e.g. ("A", "win") -> "Win". */
export const symbolSpineAnimation = (key, type) => SYMBOL_SPINES[key]?.[type];

function releaseSpine(key, spine) {
  spine.afterUpdateWorldTransforms = () => {};
  spine.state.clearTracks();
  spine.removeFromParent();
  if (!pool.has(key)) pool.set(key, []);
  pool.get(key).push(spine);
}

// the end() of every symbol animation playing now (stopSymbolAnimations)
const playing = new Set();

/**
 * stopSymbolAnimations — ends every symbol animation playing now: Spines go
 * back to the pool and their symbols reappear (a spin is starting).
 */
export function stopSymbolAnimations() {
  [...playing].forEach((end) => end());
}

/**
 * symbolAnimationDuration — length in seconds (at normal speed) of `key`'s
 * configured `type` animation, or 0 if it has none.
 */
export function symbolAnimationDuration(key, type) {
  if (!loadedKeys.has(key) || !SYMBOL_SPINES[key]?.[type]) return 0;
  const spine = acquireSpine(key);
  const anim = spine.skeleton.data.findAnimation(SYMBOL_SPINES[key][type]);
  releaseSpine(key, spine);
  return anim?.duration ?? 0;
}

// true if `key`'s Spine export has its configured `type` animation
const hasSymbolAnimation = (key, type) => symbolAnimationDuration(key, type) > 0;

/**
 * playBoardIntro — every visible symbol in `sprites` plays `type` ("win" or
 * "idle") on a loop, all together, until stopSymbolAnimations() (the board
 * when the game opens, until the first spin). A symbol whose export lacks
 * that animation plays its other one instead (WD and SC have no "win").
 */
export function playBoardIntro(sprites, type = "win") {
  const other = type === "win" ? "idle" : "win";
  return Promise.all(
    (sprites ?? [])
      .filter((sprite) => sprite?.visible && sprite.parent)
      .map((sprite) =>
        playSymbolAnimation(
          sprite,
          hasSymbolAnimation(sprite.symbolKey, type) ? type : other,
          { loop: true },
        ),
      ),
  );
}

/**
 * playSymbolAnimation — plays one of a symbol's animations ("win" or
 * "idle") over its sprite: once, or with { loop: true } over and over until
 * stopSymbolAnimations(). Resolves when it ends; resolves right away if
 * that symbol has no Spine loaded or no animation by that name.
 */
export function playSymbolAnimation(sprite, type = "win", { loop = false } = {}) {
  const key = sprite?.symbolKey;
  const config = SYMBOL_SPINES[key];
  // a revealed wild keeps its Question: hiding the sprite here would hide
  // the Question too and replay the WD face over it
  if (!config || !loadedKeys.has(key) || !sprite.parent || isWildRevealed(sprite)) {
    return Promise.resolve();
  }

  const spine = acquireSpine(key);
  // not every export has the configured animation (WD's Question and SC's
  // scatter Spines have no "win"): then the symbol just stays as it is
  if (!spine.skeleton.data.findAnimation(config[type])) {
    releaseSpine(key, spine);
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    placeOverSprite(spine, sprite);
    keepTileCentred(spine, sprite, key);
    spine.zIndex = sprite.zIndex + 1;
    sprite.parent.addChild(spine);
    // the symbol is hidden while its Spine plays and back once it ends,
    // even if the animation is cut short
    const uncover = coverSprite(sprite);

    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      playing.delete(end);
      releaseSpine(key, spine);
      uncover();
      resolve();
    };
    playing.add(end);
    spine.state.timeScale = speedTimeScale(); // faster on Quick / Super quick
    const entry = spine.state.setAnimation(0, config[type], loop);
    // a looping animation "completes" every cycle: only stopping ends it
    entry.listener = loop
      ? { interrupt: end, dispose: end }
      : { complete: end, interrupt: end, dispose: end };
    // apply the first frame now (and re-fit it to the cell), so the very
    // first time it is drawn it is already in its starting pose
    spine.update(0);
  });
}

/**
 * playWinningSymbols — plays WIN_SYMBOL_ANIMATION ("win" or "idle", set in
 * symbolConfig.js) on each sprite in `sprites`
 * (the winning cells), all at once.
 */
export function playWinningSymbols(sprites) {
  return Promise.all(
    (sprites ?? []).map((sprite) =>
      playSymbolAnimation(sprite, WIN_SYMBOL_ANIMATION),
    ),
  );
}
