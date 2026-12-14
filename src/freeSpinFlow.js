// freeSpinFlow.js — the free spin feature's state, kept apart from the
// animations that play it (GameCanvas.jsx runs the sequence).
//
// The feature lifecycle, as explicit phases. Every move goes through
// setFsPhase(), which refuses anything not in ALLOWED: a callback firing
// twice, or an intro / outro asked for twice, is a refused transition and
// does nothing.
//
//   BASE_GAME -> SCATTER_1_LANDED -> SCATTER_2_LANDED -> GONZO_MOONDANCE
//   -> SLOW_REEL_LANDING -> ALL_REELS_LANDED -> PAYOUT_AND_TUMBLING
//   -> ROUND_COMPLETED -> SCATTER_CELEBRATION -> REEL_DISTORTION_AND_CAMERA_ZOOM
//   -> GONZO_FREESPININTRO -> FREE_SPIN_ACTIVE -> ... -> FREE_SPIN_OUTRO
//   -> COIN_ANIMATION -> GONZO_EXIT -> BASE_GAME
//
// A round that lands fewer scatters skips the scatter phases; a free spin
// round starts and ends at FREE_SPIN_ACTIVE.

export const FS = Object.freeze({
  BASE_GAME: "BASE_GAME",
  SCATTER_1_LANDED: "SCATTER_1_LANDED",
  SCATTER_2_LANDED: "SCATTER_2_LANDED",
  GONZO_MOONDANCE: "GONZO_MOONDANCE",
  SLOW_REEL_LANDING: "SLOW_REEL_LANDING",
  ALL_REELS_LANDED: "ALL_REELS_LANDED",
  PAYOUT_AND_TUMBLING: "PAYOUT_AND_TUMBLING",
  ROUND_COMPLETED: "ROUND_COMPLETED",
  SCATTER_CELEBRATION: "SCATTER_CELEBRATION",
  REEL_DISTORTION_AND_CAMERA_ZOOM: "REEL_DISTORTION_AND_CAMERA_ZOOM",
  GONZO_FREESPININTRO: "GONZO_FREESPININTRO",
  FREE_SPIN_ACTIVE: "FREE_SPIN_ACTIVE",
  FREE_SPIN_OUTRO: "FREE_SPIN_OUTRO",
  COIN_ANIMATION: "COIN_ANIMATION",
  GONZO_EXIT: "GONZO_EXIT",
});

// phase -> the phases it may move on to
const ALLOWED = {
  [FS.BASE_GAME]: [FS.SCATTER_1_LANDED, FS.ALL_REELS_LANDED],
  [FS.FREE_SPIN_ACTIVE]: [FS.SCATTER_1_LANDED, FS.ALL_REELS_LANDED],
  [FS.SCATTER_1_LANDED]: [FS.SCATTER_2_LANDED, FS.ALL_REELS_LANDED],
  // the second scatter on the last reel leaves nothing to anticipate
  [FS.SCATTER_2_LANDED]: [FS.GONZO_MOONDANCE, FS.ALL_REELS_LANDED],
  [FS.GONZO_MOONDANCE]: [FS.SLOW_REEL_LANDING],
  [FS.SLOW_REEL_LANDING]: [FS.ALL_REELS_LANDED],
  [FS.ALL_REELS_LANDED]: [FS.PAYOUT_AND_TUMBLING],
  [FS.PAYOUT_AND_TUMBLING]: [FS.ROUND_COMPLETED],
  [FS.ROUND_COMPLETED]: [
    FS.SCATTER_CELEBRATION, // free spins awarded (or re-awarded)
    FS.FREE_SPIN_OUTRO, // the last free spin has played out
    FS.BASE_GAME, // an ordinary base round
    FS.FREE_SPIN_ACTIVE, // an ordinary free spin round
  ],
  [FS.SCATTER_CELEBRATION]: [
    FS.REEL_DISTORTION_AND_CAMERA_ZOOM, // first award
    FS.FREE_SPIN_ACTIVE, // retrigger: no second intro
  ],
  [FS.REEL_DISTORTION_AND_CAMERA_ZOOM]: [FS.GONZO_FREESPININTRO],
  [FS.GONZO_FREESPININTRO]: [FS.FREE_SPIN_ACTIVE],
  [FS.FREE_SPIN_OUTRO]: [FS.COIN_ANIMATION],
  [FS.COIN_ANIMATION]: [FS.GONZO_EXIT],
  [FS.GONZO_EXIT]: [FS.BASE_GAME],
};

const ACTIVATION = new Set([
  FS.SCATTER_CELEBRATION,
  FS.REEL_DISTORTION_AND_CAMERA_ZOOM,
  FS.GONZO_FREESPININTRO,
]);
const OUTRO = new Set([FS.FREE_SPIN_OUTRO, FS.COIN_ANIMATION, FS.GONZO_EXIT]);

let phase = FS.BASE_GAME;
let freeMode = false; // free spin mode is on (BG2, counter)
let sequenceCompleted = false; // the last feature ran all the way to BASE_GAME

const listeners = new Set();
let cinematic = null; // { promise, resolve } while a transition plays
const emit = () => listeners.forEach((fn) => fn(phase, freeSpinFlags()));

/** fsPhase — the current lifecycle phase. */
export const fsPhase = () => phase;
/** isFreeMode — true from the end of the intro until the outro finishes. */
export const isFreeMode = () => freeMode;

/**
 * setFsPhase — moves to `next` if ALLOWED from the current phase; returns
 * false (and changes nothing) otherwise, which is how duplicates are caught.
 */
export function setFsPhase(next) {
  if (next === phase) return false;
  if (!ALLOWED[phase]?.includes(next)) {
    console.warn(`freeSpinFlow: ${phase} -> ${next} refused`);
    return false;
  }
  const from = phase;
  phase = next;

  if (ACTIVATION.has(next) || OUTRO.has(next)) beginCinematic();
  if (next === FS.FREE_SPIN_OUTRO) sequenceCompleted = false;
  if (next === FS.FREE_SPIN_ACTIVE && from === FS.GONZO_FREESPININTRO) {
    freeMode = true;
  }
  if (next === FS.BASE_GAME && from === FS.GONZO_EXIT) {
    freeMode = false;
    sequenceCompleted = true;
  }
  if (!ACTIVATION.has(next) && !OUTRO.has(next)) endCinematic();
  console.log(`freeSpinFlow: ${from} -> ${next}`);
  emit();
  return true;
}

/**
 * resetFsPhase — after a failed round: back to where this mode rests
 * (BASE_GAME or FREE_SPIN_ACTIVE) without the checks.
 */
export function resetFsPhase() {
  phase = freeMode ? FS.FREE_SPIN_ACTIVE : FS.BASE_GAME;
  endCinematic();
  emit();
}

/**
 * enterFreeModeDirectly — free spins already running without an intro
 * (a round resumed from /init).
 */
export function enterFreeModeDirectly() {
  freeMode = true;
  phase = FS.FREE_SPIN_ACTIVE;
  emit();
}

function beginCinematic() {
  if (cinematic) return;
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  cinematic = { promise, resolve };
}

function endCinematic() {
  if (!cinematic) return;
  cinematic.resolve();
  cinematic = null;
}

/** whenCinematicDone — resolves once no intro / outro transition is playing. */
export const whenCinematicDone = () => cinematic?.promise ?? Promise.resolve();

/** onFsChange — (phase, flags) on every change; returns an unsubscribe. */
export function onFsChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** freeSpinFlags — the separate states, for the HUD or debugging. */
export function freeSpinFlags() {
  return {
    activationRunning: ACTIVATION.has(phase),
    freeSpinActive: freeMode,
    outroRunning: OUTRO.has(phase),
    sequenceCompleted,
  };
}
