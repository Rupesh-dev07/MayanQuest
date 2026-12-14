// autoplayController.js — runs autoplay sessions.
//
// A session plays rounds one after another through `runRound` (GameCanvas's
// handleSpin), and only starts the next one once the previous round has
// fully resolved. `remaining` drops by exactly one per round that actually
// completed; a failed or rejected spin ends the session without counting.
//
// A session can only start when the balance covers all its rounds
// (canAffordRounds). Free spins won during it pause it: the remaining rounds
// carry on once the free spins are over.
//
// The session ends when:
//   - remaining reaches 0
//   - the player presses Stop (the round in flight still finishes)
//   - the balance can't cover the next bet
//   - a spin fails or is rejected by the backend
//   - the game can't start another spin (round not idle)
//
// State lives in useGameStore (`autoplay`), which the HUD reads.

import { useGameStore } from "./gameStore/useGameStore";
import { Database } from "./Database";
import { getSpinBet } from "./getData/getReelData";

// short breather between autoplay rounds
const GAP_BETWEEN_ROUNDS_MS = 300;

const store = () => useGameStore.getState();

/** canAffordSpin — false only when the server balance is known to be too low. */
export function canAffordSpin() {
  if (!Database.balanceKnown) return true; // no /init balance yet: let the server decide
  if (Database.featureRoundActive) return true; // free spins cost nothing
  return Database.balance >= getSpinBet();
}

/** canAffordRounds — false when the known balance can't cover `rounds` x the bet. */
export function canAffordRounds(rounds) {
  if (!Database.balanceKnown) return true; // no /init balance yet: let the server decide
  return Number(Database.balance) + 1e-9 >= rounds * getSpinBet();
}

// resolves once free spins are over and the game is back between rounds
function freeSpinsOver() {
  const done = (s) => !s.freeSpinMode && !s.freeSpinAuto && s.roundPhase === "idle";
  return new Promise((resolve) => {
    if (done(store())) return resolve();
    const unsubscribe = useGameStore.subscribe((s) => {
      if (!done(s)) return;
      unsubscribe();
      resolve();
    });
  });
}

/**
 * startAutoplay — plays up to `count` rounds through `runRound`, which must
 * resolve { completed: boolean } once the round has fully resolved.
 * Ignored while a session runs or a round is in progress.
 */
export async function startAutoplay(count, runRound) {
  const rounds = Math.floor(Number(count));
  if (!(rounds > 0)) return;
  if (store().autoplay.active || store().roundPhase !== "idle") return;
  if (store().freeSpinMode) return; // free spins are played one by one
  if (!canAffordSpin() || !canAffordRounds(rounds)) {
    console.warn("autoplay: balance too low for", rounds, "rounds at the current bet");
    return;
  }

  store().setAutoplay({ active: true, remaining: rounds, stopping: false });
  let reason = "done";
  try {
    for (;;) {
      const { autoplay, roundPhase } = store();
      if (autoplay.stopping) {
        reason = "stopped";
        break;
      }
      if (autoplay.remaining <= 0) break;
      // free spins won: wait them out, then carry on with the rounds left
      if (store().freeSpinMode) {
        await freeSpinsOver();
        await new Promise((r) => setTimeout(r, GAP_BETWEEN_ROUNDS_MS));
        continue;
      }
      if (roundPhase !== "idle") {
        reason = "game busy";
        break;
      }
      if (!canAffordSpin()) {
        reason = "insufficient balance";
        break;
      }

      const result = await runRound();
      if (!result?.completed) {
        reason = "spin failed";
        break;
      }
      // one completed round, counted once
      store().setAutoplay({ remaining: store().autoplay.remaining - 1 });

      if (store().autoplay.remaining > 0 && !store().autoplay.stopping) {
        await new Promise((r) => setTimeout(r, GAP_BETWEEN_ROUNDS_MS));
      }
    }
  } finally {
    store().setAutoplay({ active: false, remaining: 0, stopping: false });
    console.log(`autoplay: ended (${reason})`);
  }
}

/** stopAutoplay — ends the session after the round in flight finishes. */
export function stopAutoplay() {
  if (store().autoplay.active) store().setAutoplay({ stopping: true });
}
