// contextRestore.js — brings the texts back after the GPU context is lost
// (QA #54 / #13: after switching away and back, the payline numbers, BET /
// WIN / BALANCE, the multiplier cells and other labels were blank).
//
// A browser can drop a background tab's WebGL context to free the GPU and
// hand it back when the tab returns. Pixi then re-uploads every texture
// from its source: images come back, but a Text's texture was drawn on a
// pooled scratch canvas that has since been reused, so it comes back empty.
// Pixi also caches text textures by text + style, so asking it to redraw
// would hand back the same broken one.
//
// On restore every Text in the stage gets an invisible extra character for
// one frame: the broken cached textures lose their last user and are
// dropped. The next frame puts the real text back, drawn fresh.
//
//   watchContextRestore(app)   // once, after app.init

import { Text } from "pixi.js";

const BUST = "​"; // zero-width space: no visible change for that frame

function allTexts(root, out = []) {
  if (root instanceof Text) out.push(root);
  root.children?.forEach((child) => allTexts(child, out));
  return out;
}

function redrawTexts(app) {
  const texts = allTexts(app.stage).filter((t) => !t.destroyed);
  const originals = texts.map((t) => t.text);
  texts.forEach((t) => (t.text = `${t.text}${BUST}`));
  // one rendered frame with the busted keys, then the real text again
  app.ticker.addOnce(() =>
    requestAnimationFrame(() =>
      texts.forEach((t, i) => {
        // a text the game changed in the meantime keeps its new value
        if (!t.destroyed && t.text === `${originals[i]}${BUST}`) t.text = originals[i];
      }),
    ),
  );
}

/** watchContextRestore — redraws every text once the GPU context is back. */
export function watchContextRestore(app) {
  const canvas = app.canvas;
  const onLost = (event) => {
    event.preventDefault(); // lets the browser restore it
    console.warn("[gpu] WebGL context lost");
  };
  const onRestored = () => {
    console.warn("[gpu] WebGL context restored: redrawing texts");
    // after Pixi's own restore handler has rebuilt its GPU state
    requestAnimationFrame(() => redrawTexts(app));
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  return () => {
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
  };
}
