import { useEffect, useRef } from "react";
import { Assets, Sprite, Container } from "pixi.js";
import { BACKGROUNDS, registerAssetBundles } from "../assets.js";

/**
 * BackgroundScene
 *
 * Loads the correct background image (portrait or landscape) using PixiJS Assets,
 * creates a Sprite that covers the full canvas, and adds it at index 0 on the stage.
 *
 * Props:
 *   app         — PixiJS Application instance
 *   width       — current canvas width
 *   height      — current canvas height
 *   isLandscape — boolean
 */
export default function BackgroundScene({ app, width, height, isLandscape }) {
  const spriteRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!app?.stage) return;

    // Create a container for BG if not already created
    if (!containerRef.current) {
      const c = new Container();
      c.label = "bg-container";
      app.stage.addChildAt(c, 0);
      containerRef.current = c;
    }

    const container = containerRef.current;
    const bgAlias = isLandscape ? BACKGROUNDS.landscape : BACKGROUNDS.portrait;

    // Load texture and set sprite
    registerAssetBundles()
      .then(() => Assets.load(bgAlias))
      .then((texture) => {
        // Remove old sprite
        if (spriteRef.current) {
          container.removeChild(spriteRef.current);
          spriteRef.current.destroy();
        }

        const sprite = new Sprite(texture);
        sprite.label = isLandscape ? "bg-landscape" : "bg-portrait";

        // Cover entire canvas — stretch to fit
        sprite.x = 0;
        sprite.y = 0;
        sprite.width = width;
        sprite.height = height;

        container.addChild(sprite);
        spriteRef.current = sprite;
      });

    return () => {};
  }, [app, isLandscape]); // reload texture when orientation flips

  // Resize existing sprite without reloading texture
  useEffect(() => {
    if (spriteRef.current) {
      spriteRef.current.width = width;
      spriteRef.current.height = height;
    }
  }, [width, height]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (containerRef.current && app?.stage) {
        app.stage.removeChild(containerRef.current);
        containerRef.current.destroy({ children: true });
        containerRef.current = null;
        spriteRef.current = null;
      }
    };
  }, []);

  return null;
}
