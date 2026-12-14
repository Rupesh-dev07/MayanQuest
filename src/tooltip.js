// tooltip.js — short labels over the HUD buttons (QA #48, #49, #50).
//
// Mouse: shows while the pointer is over the button. Touch has no hover,
// so a tap shows it for a moment. The text can be a function, read each
// time it shows (e.g. the current spin speed). A disabled button
// (eventMode "none") gets no pointer events, so no tooltip either.
//
//   addTooltip(layer, button, "AUTOPLAY")
//   addTooltip(layer, dial, () => `SPIN SPEED: ${name()}`)

import { Container, Graphics, Text } from "pixi.js";
import gsap from "gsap";
import { FONTS } from "./assets.js";

const TOUCH_SHOW_MS = 1400;
const GAP = 10; // between the button's top and the tooltip

const TEXT_STYLE = {
  fontFamily: [FONTS.robotoBold, "Arial", "sans-serif"],
  fontWeight: "bold",
  fontSize: 26,
  fill: "#fddf85", // the popup titles' gold
};

// the object and every parent visible (Pixi v8 has no worldVisible)
function shownOnScreen(object) {
  for (let o = object; o; o = o.parent) if (!o.visible || o.destroyed) return false;
  return true;
}

/**
 * addTooltip — returns the tooltip (it is destroyed with the button).
 * placeOver: what it is centred above, when the button itself has no size
 * (e.g. a hit-area-only container); the button by default.
 */
export function addTooltip(layer, target, label, { placeOver = target } = {}) {
  const tip = new Container();
  tip.label = "tooltip";
  tip.visible = false;
  tip.eventMode = "none";
  tip.zIndex = 100000; // over the HUD it sits in
  const back = tip.addChild(new Graphics());
  const words = tip.addChild(new Text({ text: "", style: TEXT_STYLE }));
  words.anchor.set(0.5);
  layer.addChild(tip);

  let hideTimer = null;
  const show = () => {
    if (target.destroyed || tip.destroyed) return;
    words.text = typeof label === "function" ? label() : label;
    const w = words.width + 32;
    const h = words.height + 14;
    back
      .clear()
      .roundRect(-w / 2, -h / 2, w, h, 10)
      .fill({ color: 0x2e1d10, alpha: 0.92 })
      .stroke({ color: 0xc8913a, width: 2 });
    // centred above the button, kept on the design screen
    const bounds = placeOver.getBounds();
    const top = layer.toLocal({ x: bounds.x + bounds.width / 2, y: bounds.y });
    tip.position.set(Math.max(w / 2 + 6, top.x), top.y - h / 2 - GAP);
    tip.visible = true;
    gsap.killTweensOf(tip);
    tip.alpha = 0;
    gsap.to(tip, { alpha: 1, duration: 0.12 });
    gsap.ticker.add(watch);
  };
  const hide = () => {
    clearTimeout(hideTimer);
    gsap.ticker.remove(watch);
    if (tip.destroyed) return;
    gsap.killTweensOf(tip);
    tip.visible = false;
  };
  // While it shows: a button that gets disabled under the mouse (e.g. -
  // reaching the lowest bet) stops getting pointer events, so no
  // "pointerout" comes to hide the tooltip; it goes as soon as the button
  // is disabled or hidden.
  const watch = () => {
    if (target.destroyed || target.eventMode === "none" || !shownOnScreen(target)) hide();
  };

  target.on("pointerover", (e) => e.pointerType === "mouse" && show());
  target.on("pointerout", (e) => e.pointerType === "mouse" && hide());
  target.on("pointertap", (e) => {
    if (e.pointerType === "mouse") {
      if (tip.visible) show(); // the text may have changed (speed, STOP)
      return;
    }
    show();
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, TOUCH_SHOW_MS);
  });
  target.on("destroyed", () => {
    clearTimeout(hideTimer);
    gsap.ticker.remove(watch);
    if (!tip.destroyed) tip.destroy({ children: true });
  });
  return tip;
}
