// speedDial.js — the speed dial beside SPIN.
//
// Built in uiTexture from five sprites: the teal base, the needle and three
// arc segments (left, top, right). Tapping the base steps the spin speed
// Regular -> Quick -> Super quick -> Regular (gameSpeed.js). The dial shows
// the speed by lighting segments (gold "speed-btn-bg4/5/6", unlit pale
// "bg1/2/3") and pointing the needle:
//   Regular      left lit                 needle left
//   Quick        left + top lit           needle up
//   Super quick  all three lit            needle right

import { useGameStore } from "./gameStore/useGameStore";
import { getTexture } from "./assets";
import { SPIN_SPEEDS, cycleSpinSpeed, getSpinSpeed } from "./gameSpeed";

const SEGMENTS = {
  left: { lit: "speed-btn-bg4.png", unlit: "speed-btn-bg1.png" },
  top: { lit: "speed-btn-bg5.png", unlit: "speed-btn-bg2.png" },
  right: { lit: "speed-btn-bg6.png", unlit: "speed-btn-bg3.png" },
};
// needle angle per speed (radians, 0 = straight up)
const NEEDLE_ANGLE = [-1.0, 0, 1.0];
// where on the needle (0 = tip, 1 = base) it turns around
const NEEDLE_PIVOT = 0.85;

/**
 * bindSpeedDial — makes the dial tappable and keeps it showing the current
 * speed. Returns an unbind function (call it before the HUD is torn down).
 */
export function bindSpeedDial({ base, needle, left, top, right }) {
  base.eventMode = "static";
  base.cursor = "pointer";
  base.sfx = "speedChange"; // its tap sound (GameCanvas button clicks)
  base.on("pointertap", () => cycleSpinSpeed());
  // the pieces sit on top of the base: let taps through to it
  [needle, left, top, right].forEach((piece) => (piece.eventMode = "none"));
  // swing the needle from near its base, like a gauge, not its middle
  needle.y += (NEEDLE_PIVOT - needle.anchor.y) * needle.height;
  needle.anchor.set(0.5, NEEDLE_PIVOT);

  const apply = () => {
    if (base.destroyed) return;
    const level = Math.max(0, SPIN_SPEEDS.indexOf(getSpinSpeed()));
    left.texture = getTexture(SEGMENTS.left.lit); // always lit: lowest speed
    top.texture = getTexture(level >= 1 ? SEGMENTS.top.lit : SEGMENTS.top.unlit);
    right.texture = getTexture(level >= 2 ? SEGMENTS.right.lit : SEGMENTS.right.unlit);
    needle.rotation = NEEDLE_ANGLE[level];
  };

  // locked (dimmed, untappable) while free spins run
  const applyLock = () => {
    if (base.destroyed) return;
    const locked = useGameStore.getState().freeSpinMode;
    base.eventMode = locked ? "none" : "static";
    base.cursor = locked ? "default" : "pointer";
    const tint = locked ? 0x7a7a7a : 0xffffff;
    [base, needle, left, top, right].forEach((piece) => (piece.tint = tint));
  };

  let last = getSpinSpeed();
  let lastLock = useGameStore.getState().freeSpinMode;
  const unsubscribe = useGameStore.subscribe((state) => {
    if (state.freeSpinMode !== lastLock) {
      lastLock = state.freeSpinMode;
      applyLock();
    }
    if (state.settings.spinSpeed === last) return;
    last = state.settings.spinSpeed;
    apply();
  });
  apply();
  applyLock();
  return unsubscribe;
}
