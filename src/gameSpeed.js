// gameSpeed.js — the spin speed setting and what it does.
//
// The speed lives in useGameStore (settings.spinSpeed), shared by the
// Settings popup radios and the speed dial beside SPIN (speedDial.js).
// speedTimeScale() is how much faster than normal things play: the reel
// spin, tumbles, and the symbols' win animations use it.

import { useGameStore } from "./gameStore/useGameStore";

// slowest to fastest; the dial steps through them in this order
export const SPIN_SPEEDS = ["regular", "quick", "superQuick"];

// playback rate per speed (1 = normal)
const TIME_SCALE = { regular: 1, quick: 1.7, superQuick: 2.8 };

export const getSpinSpeed = () =>
  useGameStore.getState().settings.spinSpeed ?? "regular";

export const speedTimeScale = () => TIME_SCALE[getSpinSpeed()] ?? 1;

/** cycleSpinSpeed — the next speed (fastest wraps to slowest). */
export function cycleSpinSpeed() {
  const next =
    SPIN_SPEEDS[(SPIN_SPEEDS.indexOf(getSpinSpeed()) + 1) % SPIN_SPEEDS.length];
  useGameStore.getState().setSetting("spinSpeed", next);
  return next;
}
