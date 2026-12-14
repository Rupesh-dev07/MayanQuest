// freeSpinCounter.js — "FREE SPINS LEFT n" in the logo's place while free
// spins run (the logo hides, and shows again when they end). The numbers always come from the server (Database.featureSpinsLeft,
// from free_spins_total_alloted - free_spin_count); nothing is counted here.
//
//   showFreeSpinCounter(parent, isLandscape)  — on entering free spins
//   updateFreeSpinCounter({ pop })            — after every free spin response
//   setFreeSpinCounterLayout(isLandscape)     — orientation flip
//   hideFreeSpinCounter()                     — free spins over

import { Text } from "pixi.js";
import gsap from "gsap";
import { FONTS } from "./assets.js";
import { GAME_CONFIG } from "./config/gameConfig.js";
import { Database } from "./Database.js";

let _text = null;
let _shown = false;

const spinsLeft = () => Math.max(0, Number(Database.featureSpinsLeft) || 0);

/** isFreeSpinCounterShown — true while free spins run (the logo is hidden). */
export const isFreeSpinCounterShown = () => _shown;

// The counter takes the logo's place: the logo hides while it shows, and
// comes back once free spins are over.
function setLogoVisible(scene, visible) {
  const logo = scene?.getChildByLabel?.("game-logo", true);
  if (logo && !logo.destroyed) logo.visible = visible;
}

export function showFreeSpinCounter(parent, isLandscape) {
  if (!_text || _text.destroyed) {
    _text = new Text({
      text: "",
      style: {
        fontFamily: [FONTS.robotoBold, "Arial", "sans-serif"],
        fontSize: 54,
        fill: 0xffe08a,
        stroke: { color: 0x3a1b00, width: 8 },
        dropShadow: { color: 0x000000, alpha: 0.6, blur: 6, distance: 3 },
        align: "center",
      },
    });
    _text.label = "free-spin-counter";
    _text.anchor.set(0.5);
    _text.eventMode = "none";
    // where the logo is, so over the HUD (9.5) like it
    _text.zIndex = 9.6;
  }
  parent.addChild(_text);
  _text.visible = true;
  _shown = true;
  setLogoVisible(parent, false);
  setFreeSpinCounterLayout(isLandscape);
  updateFreeSpinCounter();
}

export function updateFreeSpinCounter({ pop = false } = {}) {
  if (!_text || _text.destroyed) return;
  _text.text = `FREE SPINS LEFT  ${spinsLeft()}`;
  if (!pop) return;
  // more spins awarded: a quick pop
  gsap.killTweensOf(_text.scale);
  const base = _text.baseScale ?? 1;
  gsap.fromTo(
    _text.scale,
    { x: base * 1.35, y: base * 1.35 },
    { x: base, y: base, duration: 0.6, ease: "back.out(2)" },
  );
}

export function setFreeSpinCounterLayout(isLandscape) {
  if (!_text || _text.destroyed) return;
  const layout = isLandscape ? GAME_CONFIG.landscape : GAME_CONFIG.portrait;
  const { x, y } = layout.freeSpinCounter;
  _text.position.set(x, y);
  _text.baseScale = isLandscape ? 1 : 1.2;
  _text.scale.set(_text.baseScale);
  // on top of anything a UI rebuild added since
  _text.parent?.addChild(_text);
  // a rebuilt HUD brings a fresh logo: keep it hidden while the counter shows
  if (_shown) setLogoVisible(_text.parent, false);
}

export function hideFreeSpinCounter() {
  _shown = false;
  if (!_text) return;
  setLogoVisible(_text.parent, true);
  gsap.killTweensOf(_text.scale);
  _text.removeFromParent();
  _text.visible = false;
}
