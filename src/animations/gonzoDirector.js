// gonzoDirector.js — decides what Gonzo does, so he reacts like a
// character rather than a win light.
//
// It hears game events (a spin started, a round finished with this win)
// and weighs them against what he has been doing: recent animations,
// cooldowns, win and loss streaks, and whether the game is busy. Most
// small things get no reaction at all. The controller (gonzoController.js)
// then plays whatever is chosen, by priority.
//
// It never calculates wins, touches bets, reels or requests: it only reads
// the numbers it is handed and the round phase.

import {
  GONZO_ANIM,
  GONZO_PACING as P,
  GONZO_PRIORITY,
  GONZO_WIN_TIERS,
} from "../config/gonzoConfig.js";

const now = () => performance.now();
const chance = (p) => Math.random() < p;
const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

export class GonzoDirector {
  /**
   * @param controller GonzoController that plays the choices
   * @param isBusy     () => true while a round is running (no idle variations then)
   */
  constructor(controller, isBusy) {
    this.controller = controller;
    this.isBusy = isBusy;
    this.history = []; // most recent first
    this.lastAt = new Map(); // tag -> time it last happened
    this.winStreak = 0;
    this.smallWinStreak = 0;
    this.lossStreak = 0;
    this.idleLoopsTarget = randomInt(P.idleLoopsMin, P.idleLoopsMax);
    controller.idlePicker = (loops) => this.pickIdleVariant(loops);
  }

  _since(tag) {
    const at = this.lastAt.get(tag);
    return at == null ? Infinity : now() - at;
  }

  _mark(tag) {
    this.lastAt.set(tag, now());
  }

  /** choose — one name from `pool`, skipping recent ones while there's another choice. */
  _choose(pool) {
    const playable = pool.filter((name) => this.controller.has(name));
    if (!playable.length) return null;
    const recent = this.history.slice(0, P.recentHistory);
    const fresh = playable.filter((name) => !recent.includes(name));
    const from = fresh.length ? fresh : playable;
    return from[Math.floor(Math.random() * from.length)];
  }

  _play(priority, name, tag) {
    if (!name) return false;
    this.history.unshift(name);
    this.history.length = Math.min(this.history.length, 8);
    if (tag) this._mark(tag);
    this.controller.play(priority, [name]);
    return true;
  }

  /** pickIdleVariant — asked after every breathing loop; a name, or null to keep breathing. */
  pickIdleVariant(loops) {
    if (this.isBusy() || loops < this.idleLoopsTarget) return null;
    this.idleLoopsTarget = randomInt(P.idleLoopsMin, P.idleLoopsMax);
    const name = this._choose(GONZO_ANIM.idleVariants);
    if (name) {
      this.history.unshift(name);
      this.history.length = Math.min(this.history.length, 8);
    }
    return name;
  }

  /** spinStarted — sometimes he glances at the reels; usually not. */
  spinStarted() {
    if (this._since("spinGlance") < P.spinGlanceCooldown) return;
    if (!chance(P.spinGlanceChance)) return;
    this._play(GONZO_PRIORITY.SPIN, GONZO_ANIM.spinGlance, "spinGlance");
  }

  /**
   * roundFinished — how the round went: { win, bet, tumbles } (win is the
   * round's total from the server, tumbles how many cascades it had).
   * Returns what he decided ("none", "loss", "small", "medium", "large").
   */
  roundFinished({ win = 0, bet = 0, tumbles = 0 } = {}) {
    if (!(win > 0)) {
      this.winStreak = 0;
      this.smallWinStreak = 0;
      this.lossStreak++;
      if (
        this.lossStreak >= P.lossStreakForReaction &&
        this._since("loss") > P.lossReactionCooldown &&
        chance(P.lossReactionChance)
      ) {
        this._play(GONZO_PRIORITY.REACTION, GONZO_ANIM.lossReaction, "loss");
        return "loss";
      }
      return "none";
    }

    this.lossStreak = 0;
    this.winStreak++;
    const times = bet > 0 ? win / bet : 0;
    let tier =
      times >= GONZO_WIN_TIERS.largeX
        ? 2
        : times >= GONZO_WIN_TIERS.mediumX
          ? 1
          : 0;
    // a long cascade is worth more excitement than its pay alone
    if (tumbles >= 2 && tier < 2) tier++;

    if (tier === 2) {
      this.smallWinStreak = 0;
      const pool = this.controller.isLandscape
        ? GONZO_ANIM.largeWin
        : [...GONZO_ANIM.largeWin, ...GONZO_ANIM.largeWinPortraitExtra];
      this._play(GONZO_PRIORITY.MAJOR_WIN, this._choose(pool), "celebration");
      return "large";
    }

    if (tier === 1) {
      this.smallWinStreak = 0;
      // celebrated a moment ago: a subtle reaction instead of another dance
      if (this._since("celebration") < P.celebrationCooldown) {
        if (this._since("reaction") < P.reactionCooldown) return "none";
        this._play(GONZO_PRIORITY.REACTION, GONZO_ANIM.spinGlance, "reaction");
        return "small";
      }
      this._play(
        GONZO_PRIORITY.REACTION,
        this._choose(GONZO_ANIM.mediumWin),
        "celebration",
      );
      return "medium";
    }

    // small win: usually nothing; quiet once they keep coming
    this.smallWinStreak++;
    if (this.smallWinStreak > P.quietAfterSmallWinStreak) return "none";
    if (this._since("reaction") < P.reactionCooldown) return "none";
    if (!chance(P.smallWinChance)) return "none";
    this._play(
      GONZO_PRIORITY.REACTION,
      this._choose(GONZO_ANIM.smallWin),
      "reaction",
    );
    return "small";
  }
}
