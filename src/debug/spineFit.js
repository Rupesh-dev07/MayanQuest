// spineFit.js — debug overlay for checking how the symbol Spines fit.
//
// While SPINE_FIT_DEBUG.enabled (config/symbolConfig.js) is on, every board
// symbol gets its Spine drawn over it, frozen and see-through, placed
// exactly as a win animation would be (placeOverSprite). Where they don't
// fit, the image shows double. It follows the board every frame, so new
// symbols after a spin, tumbles and orientation flips are covered too.
// Cells showing the wild's Question, or whose symbol is playing its real
// animation, are left alone.

import { Ticker } from "pixi.js";
import {
  createSymbolSpine,
  placeOverSprite,
  symbolSpineAnimation,
} from "../animations/symbolAnimation.js";

/**
 * startSpineFit — starts the overlay for `sprites` (the board sprites),
 * drawing into `parent`. `keyByTexture` maps a texture to its symbol key,
 * for sprites placed before any spin set their symbolKey. Returns stop().
 */
export function startSpineFit(sprites, parent, keyByTexture, options) {
  const { alpha = 0.6, animation = "win", time = 0 } = options ?? {};
  const overlays = new Map(); // sprite -> { key, spine }

  const freeze = (spine, key) => {
    spine.autoUpdate = false;
    const name = symbolSpineAnimation(key, animation);
    if (name) {
      spine.state.setAnimation(0, name, false);
      spine.update(0);
      if (time > 0) spine.update(time);
    }
  };

  const sync = () => {
    for (const sprite of sprites) {
      if (!sprite || sprite.destroyed) continue;
      const key = sprite.symbolKey ?? keyByTexture.get(sprite.texture);
      let overlay = overlays.get(sprite);
      const show =
        key && sprite.parent && sprite.visible && sprite.renderable !== false;
      if (!show) {
        if (overlay) overlay.spine.visible = false;
        continue;
      }
      if (!overlay || overlay.key !== key) {
        overlay?.spine.destroy();
        const spine = createSymbolSpine(key);
        if (!spine) continue;
        freeze(spine, key);
        spine.alpha = alpha;
        spine.eventMode = "none";
        parent.addChild(spine);
        overlay = { key, spine };
        overlays.set(sprite, overlay);
      }
      overlay.spine.visible = true;
      overlay.spine.zIndex = sprite.zIndex + 3;
      placeOverSprite(overlay.spine, sprite, key);
    }
  };

  Ticker.shared.add(sync);
  sync();
  console.info(
    "spineFit: symbol Spines drawn over the board (SPINE_FIT_DEBUG in symbolConfig.js)",
  );

  return () => {
    Ticker.shared.remove(sync);
    overlays.forEach(({ spine }) => spine.destroy());
    overlays.clear();
  };
}
