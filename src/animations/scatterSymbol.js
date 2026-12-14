// scatterSymbol.js — the scatter Spine (public/assets/spines/scatter),
// played over every SC cell when a spin actually awards free spins
// (free_game_trigger). Scatters landing without a trigger stay static.
//
// The export has one animation, "all_animations" (~1.8s). While it plays
// the SC sprite is hidden; it comes back when the Spine is done.

import { Assets } from "pixi.js";
import { Spine } from "@esotericsoftware/spine-pixi-v8";
import { SCATTER, registerAssetBundles } from "../assets.js";
import { frameCenter, placeOverSprite } from "./symbolAnimation.js";
import { coverSprite } from "./spriteCover.js";

export const SCATTER_KEY = "SC";
const SCATTER_ANIMATION = "all_animations";

let loadPromise = null;
const pool = [];

/** loadScatter — loads the Scatter bundle once (it is also background-loaded). */
export function loadScatter() {
  loadPromise ??= registerAssetBundles()
    .then(() => Assets.loadBundle("Scatter"))
    .catch((err) => {
      console.error("scatterSymbol: failed to load", err);
      loadPromise = null;
    });
  return loadPromise;
}

function acquire() {
  const spine = pool.pop() ?? Spine.from(SCATTER);
  spine.frameCenter ??= frameCenter(spine);
  spine.skeleton.setupPose();
  return spine;
}

function release(spine) {
  spine.state.clearTracks();
  spine.removeFromParent();
  pool.push(spine);
}

/**
 * playScatters — plays the scatter Spine over every visible SC sprite in
 * `sprites`, all at once. Resolves when they have all finished.
 */
export async function playScatters(sprites) {
  const scatters = (sprites ?? []).filter(
    (s) => s?.symbolKey === SCATTER_KEY && s.visible && s.parent,
  );
  if (!scatters.length) return;
  await loadScatter();

  await Promise.all(
    scatters.map(
      (sprite) =>
        new Promise((resolve) => {
          const spine = acquire();
          placeOverSprite(spine, sprite);
          spine.zIndex = sprite.zIndex + 2;
          sprite.parent.addChild(spine);
          const uncover = coverSprite(sprite);

          let ended = false;
          const done = () => {
            if (ended) return;
            ended = true;
            release(spine);
            uncover();
            resolve();
          };
          const entry = spine.state.setAnimation(0, SCATTER_ANIMATION, false);
          entry.listener = { complete: done, interrupt: done, dispose: done };
        }),
    ),
  );
}
