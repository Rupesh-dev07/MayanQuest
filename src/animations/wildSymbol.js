// wildSymbol.js — the Question Spine (public/assets/spines/Question)
// that WD symbols turn into once the board has landed.
//
// Flow: once the reels stop, revealWildSymbols() puts a Question Spine on
// each WD cell, resting on the Question ("default", no animation), and it
// stays until the cell gets another symbol. When a winning payline uses the
// wild, turnWildsTo() flips it into that line's symbol ("winTurnIn" with the
// symbol's skin, e.g. [D, D, WD] -> [D, D, D]) and turnWildsBack() flips it
// back to the Question ("winTurnOut") before the next line.
//
// The WD sprite stays on the board (so tumble / scatter code moves it as
// usual) but isn't drawn while the Spine is on it: the Spine copies its
// position, rotation, scale, alpha and visibility every frame.
//
// Spine animations: "default" (Question tile), "winTurnOut" (symbol ->
// Question), "winTurnIn" (Question -> symbol), "land_left" / "land_right",
// "disappear". Skins "sym0"–"sym14" pick the symbol on the other side; each
// symbol's skin is `wildSkin` in config/symbolConfig.js.

import { Assets, Rectangle, Ticker } from "pixi.js";
import { Spine } from "@esotericsoftware/spine-pixi-v8";
import { WILD_SYMBOL, registerAssetBundles } from "../assets.js";
import { SYMBOLS } from "../config/symbolConfig.js";

export const WILD_KEY = "WD";

// symbol key -> Question skin showing that symbol
const SKIN_FOR = Object.fromEntries(
  SYMBOLS.filter((s) => s.wildSkin).map((s) => [s.key, s.wildSkin]),
);
const WILD_SKIN = SKIN_FOR[WILD_KEY] ?? "sym5";

export const WILD_ANIMATIONS = {
  idle: "default",
  toQuestion: "winTurnOut",
  toSymbol: "winTurnIn",
  disappear: "disappear",
};

let loadPromise = null;
let loaded = false;
const pool = [];
// sprite -> Question Spine sitting on it
const attached = new Map();

/** loadWildSymbol — loads the WildSymbol bundle once. */
export function loadWildSymbol() {
  loadPromise ??= registerAssetBundles()
    .then(() => Assets.loadBundle("WildSymbol"))
    .then(() => (loaded = true))
    .catch((err) => console.error("wildSymbol: failed to load", err));
  return loadPromise;
}

/**
 * createWildIcon — a Question tile at rest, for the rules page; the caller
 * owns it. Null until loadWildSymbol has finished (or if it failed).
 */
export function createWildIcon() {
  if (!loaded) return null;
  const spine = Spine.from(WILD_SYMBOL);
  spine.skeleton.setSkinByName(WILD_SKIN);
  spine.skeleton.setupPose();
  spine.state.setAnimation(0, WILD_ANIMATIONS.idle, false);
  return spine;
}

/**
 * wildStillTexture — the Question tile at rest as a plain texture, the size
 * of the WD picture (`size`: its texture.orig), for every place a WD is
 * drawn as a sprite: the spinning reels and a wild before its Spine is on.
 * QA #12: the WD picture (8.png, a pyramid disc) isn't a symbol of this
 * game, so it must never show. Null until loadWildSymbol has finished.
 */
export function wildStillTexture(renderer, size) {
  if (!loaded) return null;
  const spine = Spine.from(WILD_SYMBOL);
  spine.skeleton.setSkinByName(WILD_SKIN);
  spine.skeleton.setupPose();
  spine.state.setAnimation(0, WILD_ANIMATIONS.idle, false);
  spine.update(0); // pose it before drawing
  // centred like the sprite it stands in for (the Spine is drawn at the
  // sprite's origin and scale, see follow)
  const { width, height } = size;
  const texture = renderer.generateTexture({
    target: spine,
    frame: new Rectangle(-width / 2, -height / 2, width, height),
  });
  spine.destroy();
  return texture;
}

function acquire() {
  let spine = pool.pop();
  if (!spine) {
    spine = Spine.from(WILD_SYMBOL);
    spine.skeleton.setSkinByName(WILD_SKIN);
  }
  spine.skeleton.setupPose();
  spine.visible = true;
  return spine;
}

function release(spine) {
  spine.state.clearTracks();
  spine.removeFromParent();
  spine.visible = false;
  pool.push(spine);
}

function follow(sprite, spine) {
  if (spine.parent !== sprite.parent) sprite.parent.addChild(spine);
  spine.position.set(sprite.x, sprite.y);
  spine.rotation = sprite.rotation;
  spine.scale.set(sprite.scale.x, sprite.scale.y);
  spine.alpha = sprite.alpha;
  spine.visible = sprite.visible;
  spine.zIndex = sprite.zIndex + 1;
}

function followAll() {
  attached.forEach((spine, sprite) => {
    // board rebuilt (orientation flip) — the sprite is gone
    if (sprite.destroyed || !sprite.parent) detach(sprite);
    else follow(sprite, spine);
  });
}

/** attach — Question Spine on `sprite`, resting on the Question (no animation). */
function attach(sprite) {
  const spine = acquire();
  attached.set(sprite, spine);
  follow(sprite, spine);
  sprite.renderable = false;
  if (attached.size === 1) Ticker.shared.add(followAll);
  spine.state.setAnimation(0, WILD_ANIMATIONS.idle, false);
}

// plays `animation` once on every spine; resolves when they have all finished
// `timeScale` > 1 plays it faster (the Quick / Super quick spin speeds)
function playOn(spines, animation, timeScale = 1) {
  return Promise.all(
    spines.map(
      (spine) =>
        new Promise((resolve) => {
          const entry = spine.state.setAnimation(0, animation, false);
          entry.timeScale = timeScale;
          entry.listener = { complete: resolve, interrupt: resolve };
        }),
    ),
  );
}

function detach(sprite) {
  const spine = attached.get(sprite);
  if (!spine) return;
  attached.delete(sprite);
  if (!sprite.destroyed) sprite.renderable = true;
  release(spine);
  if (attached.size === 0) Ticker.shared.remove(followAll);
}

/**
 * syncWildSymbol — call whenever a board sprite gets a new symbolKey, before
 * it falls in: a cell that is no longer a WD drops its Question, and a cell
 * that just became a WD gets the Question right away, so the wild falls in
 * already showing it instead of switching after it lands.
 */
export function syncWildSymbol(sprite) {
  if (!sprite) return;
  if (sprite.symbolKey !== WILD_KEY) {
    if (attached.has(sprite)) detach(sprite);
    return;
  }
  if (loaded && sprite.parent && !attached.has(sprite)) attach(sprite);
}

/** isWildRevealed — true while `sprite` is showing the Question. */
export function isWildRevealed(sprite) {
  return attached.has(sprite);
}

/**
 * revealWildSymbols — after the board has landed: any WD cell in `sprites`
 * not showing the Question yet gets it (normally syncWildSymbol already
 * attached it before the drop). Nothing animates.
 */
export function revealWildSymbols(sprites) {
  if (!loaded) return Promise.resolve();
  (sprites ?? [])
    .filter(
      (sprite) =>
        sprite?.symbolKey === WILD_KEY &&
        sprite.visible &&
        sprite.parent &&
        !attached.has(sprite),
    )
    .forEach(attach);
  return Promise.resolve();
}

/**
 * turnWildsTo — the wilds on `sprites` turn from the Question into
 * `symbolKey` (its skin, then "winTurnIn"). Resolves when they show it.
 */
export function turnWildsTo(sprites, symbolKey, timeScale = 1) {
  const spines = sprites.map((s) => attached.get(s)).filter(Boolean);
  const skin = SKIN_FOR[symbolKey] ?? WILD_SKIN;
  spines.forEach((spine) => {
    spine.skeleton.setSkinByName(skin);
    spine.skeleton.setupPose();
  });
  return playOn(spines, WILD_ANIMATIONS.toSymbol, timeScale);
}

/** turnWildsBack — the wilds on `sprites` turn back into the Question. */
export function turnWildsBack(sprites, timeScale = 1) {
  const spines = sprites.map((s) => attached.get(s)).filter(Boolean);
  return playOn(spines, WILD_ANIMATIONS.toQuestion, timeScale);
}
