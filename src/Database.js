// database.js

class Database {
  constructor() {
    this.test = 9;
    this.gameContainer = null;
    this.reelData = [];
    this.tubleData = [];

    this.guitarSpine = null;
    this.crowSpine = null;
    this.glowSpine = null;
    this.lantemSpine = null;
    this.isWin = false;
    this._creditPoints = 0;

    // Balance that arrived mid-spin, waiting for the animation to finish.
    this.pendingCreditPoints = null;
    this.creditListeners = new Set();
    this.handleAnimation = null;
    this.handleAutoPlay = null;
    this.handleBuyFeature = null;
    this.handleFreeBuyFeatures = null;
    this.buyFeatureRemainingCount = null;
    this.spinning = false;
    this.stopAutoPlay = false;
    this.sortedCountA = [];
    this.sortedCountA2 = [];
    this.newReelData = [];
    this.scatter = null;
    this.maxicanLogo = null;
    this.handSpine = null;
    this.buyFreeSpin = null;
    this.plusIcon = null;
    this.spinButton = null;
    this.minusIcon = null;
    this.autoButton = null;
    this.buyFreeSpinPole = null;
    this.menuPopupRef = null;
    this.buyFeatureSpineToggle = false;
    this.wonText = false;
    //
    this.buyFeatureId = null;
    this.buyFreeSpinWinAmt = null;
    this.buyFreeSpinWinAmtStore = null;
    this.betAmount = null;
    this.creditAmount = null;
    this.buyFeatureRoundComplete = false;
    this.storeopenPopUp = null;

    this.totalBet = 10;

    this.animationType = "quick_spin";
    // Turbo spin toggle, driven by the quick button in the HUD and read by
    // spinReels on every spin to pick its pacing preset.
    this.turboSpin = false;
    // The stone banner under the reels. Assigned by uiTexture on every build
    // (so it survives orientation flips) and driven from handleSpin.
    this.messageText = null;
    this.idleMessage = "PRESS SPIN TO BEGIN";
    // Money won on the last spin, straight from the spin response.
    this.payout = 0;

    this.soundRef = null;
    //
    this.bgGlowSpine = null;
    this.guitarGlowSpine = null;
    this.heartSpine = null;
    this.h2Spine = null;
    this.womenSpine = null;
    this.womenSpineSpawns = null;
    this.L4Spine = null;
    this.L4SpineSpawns = null;
    this.L5Spine = null;
    this.L5SpineSpawns = null;
    this.H1Spine = null;
    this.H1SpineSpawns = null;
    this.H3Spine = null;
    this.H3SpineSpawns = null;
    this.win_points = null;
    this.H4Spine = null;
    this.H4SpineSpawns = null;
    this.SCSpine = null;
    this.SCSpineSpawns = null;
    this.animRoar = false;
    this.buyFreeSpinbg = null;
    this.buyFreeSpinbg2 = null;
    this.blastCharSpine = null;
    this.blastCharSpineSpawns = null;
    this.blastNumSpine = null;
    this.blastNumSpineSpawns = null;
    this.heartSpineSpawns = null;
    this.spinStartedSoundPlayed = false;
    this.spinStopSoundPlayed = false;
    this.megaWinPlayed = false;
    this.refreshCheck = false;
    this.internetStatus = true;
    this.AllWinNicePlayed = false;
    this.spinToWinMobile = null;
    this.buyFeatureCount = null;
    this.animRoar = false;
    this.buyFreeSpinbg = null;
    this.buyFreeSpinbg2 = null;
    this.blastCharSpine = null;
    this.blastCharSpineSpawns = null;
    this.blastNumSpine = null;
    this.blastNumSpineSpawns = null;
    this.heartSpineSpawns = null;
    this.spinToWinMobile = null;
    this.disableUI = null;
    this.enableUI = null;
    // Free spin lifecycle, one phase at a time:
    //   IDLE       base game
    //   OPENING    award popup being built (input locked, SPIN ignored)
    //   ENTERING   popup up, waiting for SPIN (or its close button)
    //   TRANSITION popup animating into the strip; reels not started yet
    //   PLAYING    rounds auto-spinning; spin/resolve is Database.isSpinning
    // and back to IDLE once the last round's animations have finished.
    this.freeSpinPhase = "IDLE";
    // Awarded or playing: everything but SPIN disabled.
    this.freeSpinLocked = false;
    // Free spins played so far in a round started in this session (drives the
    // "Free Spin X OF Y" strip). null = resumed round, derive from the server.
    this.freeSpinsPlayed = null;
    this.spinResponses = 0;

    // Autoplay session (GameCanvas.startAutoPlay is the only writer).
    // null when no session runs; see startAutoPlay for the fields.
    this.autoPlaySession = null;
    // Money won over the last free spin round (set by runFreeSpins).
    this.freeSpinRoundWin = 0;
    this.autoPlayLocked = false;
    // Gamble popup open (Gamble.jsx locks on open, unlocks on close).
    this.gambleLocked = false;
    // Orientation the board is laid out in right now (GameCanvas sets it on
    // init and every flip; spinReels reads it per frame).
    this.layoutLandscape = null;
    this.lockGambleUI = null;
    this.unlockGambleUI = null;
    this.lockAutoPlayUI = null;
    this.unlockAutoPlayUI = null;
    this.updateSpinLabel = null;
    this.stopAutoPlay = null;
    this.lockFreeSpinUI = null;
    this.unlockFreeSpinUI = null;
    this.startFreeSpins = null;
    this.isOnline = true;
    this.pauseReason = null;
    this.resumeIndex = 0;
    this.resumeHandler = null;
    this.listeners = new Set();
    this.spinLeftText = null;
    this.HistoryData = [];
    this.isDisconnected = false;
    this.freeSpinBtn = null;
    this.buyFreeSpinStatus = false;
    this.connectionCheckStatus = false;
    this.demobb = null;
    this.goldText = null;
    this.isPortrait = null;

    // New Data
    // totalBalance is an accessor onto the one balance (see below); it starts
    // at 0 and /init fills it in.
    this.winSymbol = [];
    // Free game state, refreshed from every spin response (see getReelData).
    this.freeGameTrigger = false; // true only on the spin that awards them
    this.freeGameStatus = false; // true for the whole free-game round
    this.freeSpinsAward = 0; // how many were awarded at the trigger
    this.freeSpinsTotal = 0; // total allotted for the round
    this.freeSpinCount = 0; // which free spin we are on
    this.expandingSymbol = null;
    // symbol key -> Texture, published by GameCanvas once the sheet is loaded
    // so UI outside the board (the free spin strip) can draw a symbol without
    // duplicating the key -> frame mapping.
    this.symbolTextures = null;
    // Expanding symbol feature. The reels land on beforeExpandGrid, then the
    // cells listed in expandedGrid take over.
    this.expandStatus = false;
    this.expandedGrid = null;
    this.beforeExpandGrid = null;
    this.winLines = [];
    this.winPositions = [];
    this.blackBg5 = null;
    this.blackBg6 = null;
    this.RedGamble = "red";
    this.isBlackBg5Blinking = false;
    this.isBlackBg6Blinking = false;
    this.isSpinning = false;
    this.isAutoPlaying = false;
    this.betMaxText = null;
    // Win offer (Gamble / Collect) open: accessor below, so SPIN follows it.
    this._gambleBtn = false;
    // Info popup HTML from the game start response (gameData.gameInfo).
    this.gameInfo = "";
    this.onGambleOfferChange = null;
    this.GambleClicked = false;
    this.collect = false;
    this.roundId = "";
    // Server bet/autoplay limits, from /init.
    this.minBet = null;
    // autoplay round counts allowed (/init gameConfig min / max_auto_count)
    this.minAutoCount = null;
    this.maxAutoCount = null;
    this.maxBet = null;
    // bet steps from /init (gameData.betvalues) and which one is selected
    this.betValues = [];
    this.betIndex = 0;
    // the bet taken off the balance for the spin in flight (refunded if it fails)
    this.stake = 0;
    // from /init (userresponse.currency); shown with every amount
    this.currency = "USD";
    // from /init (currency_type): how many decimals amounts have (setCurrency)
    this.moneyDecimals = 2;
    // Unfinished feature round carried over from a previous session, from
    // /init's gameData.featureRound. featureRoundResumed guards the handover
    // so it can only fire once per load.
    this.featureRoundActive = false;
    this.featureRoundResumed = false;
    this.featureSpinsLeft = 0;
    this.featureAccumulatedWin = 0;
    // A base game round left unfinished last session (/init
    // gameData.openRound, roundStatus "running"): { roundId, betAmount,
    // spinData }. Already paid for; the next round plays it out instead of
    // spinning (getReelData), then it is cleared.
    this.openRound = null;
    this.multiplier = "";
    this.colour_choise = "";
    this.card_choise = "";

    this.spinText = "Spin";
    this.autoPlayTotalRounds = 0;
    this.autoPlayCompletedRounds = 0;
    this.AutoplayRemainingRound = 0;
    // Static symbol key list (used globally)

    this.symbolKeys = [
      "L1",
      "L2",
      "L3",
      "L4",
      "L5",
      "H1",
      "H2",
      "H3",
      "H4",
      "SC",
    ];
  }

  slotDemo() {
    return {
      reels_data: [
        ["L1", "L1", "L1", "L1", "L1"],
        ["L2", "L3", "L4", "H1", "H2"],
        ["L3", "L4", "H1", "H2", "L1"],
        ["H1", "H2", "L1", "L2", "L3"],
        ["H2", "H3", "L2", "L3", "L4"],
        ["H3", "L1", "L2", "L3", "L4"],
      ],
    };
  }

  slotDemo2() {
    return {
      reels_data: [
        ["H1", "H1", "H1", "H1", "H1"],
        ["L2", "L3", "L4", "H1", "H2"],
        ["L3", "L4", "H1", "H2", "L1"],
        ["H1", "H2", "L1", "L2", "L3"],
        ["H2", "H3", "L2", "L3", "L4"],
        ["H3", "L1", "L2", "L3", "L4"],
      ],
    };
  }
  /** setCurrency — from /init. currencyType: 1 = crypto (8 decimals), else fiat (2). */
  setCurrency(code, currencyType) {
    if (code) this.currency = code;
    this.moneyDecimals = Number(currencyType) === 1 ? 8 : 2;
  }

  /** roundMoney — clears float noise at this currency's precision. */
  roundMoney(value) {
    return Number(Number(value).toFixed(this.moneyDecimals));
  }

  setTotalBet(value) {
    this.totalBet = value;
    // keep the bet panel's step in line when the bet is set directly
    // (a resumed free spin round plays at the bet it was won on)
    const i = this.betValues.indexOf(Number(value));
    if (i >= 0) this.betIndex = i;
    this.listeners.forEach((cb) => cb(value));
  }

  /**
   * setBetValues — the bet steps from /init. The bet
   * starts on `startBet` when it is one of them (a resumed round), else on
   * the lowest. The BET panel's - / + walk through these.
   */
  setBetValues(values, startBet) {
    const list = [...new Set((values ?? []).map(Number))]
      .filter((v) => Number.isFinite(v) && v > 0)
      .sort((a, b) => a - b);
    if (!list.length) return;
    this.betValues = list;
    this.minBet = list[0];
    this.maxBet = list[list.length - 1];
    const start = list.indexOf(Number(startBet));
    this.betIndex = start >= 0 ? start : 0;
    this.setTotalBet(list[this.betIndex]);
  }

  /**
   * betStepsBetween — the bet steps from `min` to `max` when /init gives a
   * range (betLimits, gameData.betvalue): the usual round amounts between
   * them, always including both ends (1..10 -> 1, 2, 3, ... 10). The ends
   * are rounded inwards to the currency's decimals, so that the amount shown
   * and sent stays inside the limits (7.83805 -> 7.84, 391.90299 -> 391.90).
   */
  betStepsBetween(min, max) {
    const unit = 10 ** this.moneyDecimals;
    // toFixed: float noise must not move a round limit (10.1 * 100 = 1010.0000000000001)
    const scaled = (value) => Number((Number(value) * unit).toFixed(4));
    const lo = this.roundMoney(Math.ceil(scaled(min)) / unit);
    const hi = this.roundMoney(Math.floor(scaled(max)) / unit);
    if (!(lo > 0) || !(hi >= lo)) return [];
    const LADDER = [
      0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 3, 4, 5, 6, 7,
      8, 9, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 80, 100, 125, 150, 200, 250,
      300, 400, 500, 750, 1000,
    ];
    return [lo, ...LADDER.filter((v) => v > lo && v < hi), hi];
  }

  /** stepBet — one bet step down (-1) or up (+1); false at either end. */
  stepBet(direction) {
    const next = this.betIndex + Math.sign(direction);
    if (next < 0 || next >= this.betValues.length) return false;
    this.betIndex = next;
    this.setTotalBet(this.betValues[next]);
    return true;
  }

  /**
   * takeStake — a paid spin is starting: the bet comes off the balance
   * now, so the player sees it go. Remembered until the server answers.
   */
  takeStake(amount) {
    const bet = Number(amount);
    if (!(bet > 0) || !this.balanceKnown) return;
    this.pendingCreditPoints = null; // this round stages its own balance
    this.stake = bet;
    this.creditPoints = this.roundMoney(this._creditPoints - bet);
  }

  /** settleStake — the server took the spin: the stake is spent. */
  settleStake() {
    this.stake = 0;
  }

  /** refundStake — the spin failed: the bet goes back on the balance. */
  refundStake() {
    if (!(this.stake > 0)) return;
    const bet = this.stake;
    this.stake = 0;
    this.pendingCreditPoints = null;
    this.creditPoints = this.roundMoney(this._creditPoints + bet);
  }

  subscribe(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  setBetCount(value) {
    this.betCount = value;
    this.totalBet = this.betMultiplier * value;
    this.listeners.forEach((cb) => cb(this.totalBet));
  }
  /**
   * The player's balance — ONE value. balance, totalBalance (what /init
   * writes) and creditPoints all read and write the same field, and every
   * write goes through the creditPoints setter, so the Balance text and the
   * COINS box (onCreditChange listeners) follow every change.
   *
   * Previously balance returned totalBalance, which only /init ever set, so
   * spins never moved it.
   */
  /**
   * True while a base-game win is waiting for Gamble or Collect. SPIN stays
   * blocked until it clears (Collect, or the gamble popup closing). Every
   * write notifies uiTexture so the SPIN button dims and lights up with it.
   */
  get gambleBtn() {
    return this._gambleBtn;
  }

  set gambleBtn(value) {
    const next = value === true;
    if (next === this._gambleBtn) return;
    this._gambleBtn = next;
    // Timer ticks while the player has to pick Gamble or Collect. Gamble
    // stops it early (openGamble); Collect / the popup closing clear the offer.
    // if (next) SoundManager.startLoop("TIMER");
    // else SoundManager.stopLoop("TIMER", 0.2);
    this.onGambleOfferChange?.(next);
  }

  get balance() {
    return this._creditPoints;
  }

  get totalBalance() {
    return this._creditPoints;
  }

  set totalBalance(value) {
    this.pendingCreditPoints = null; // a fresh server balance wins
    this.creditPoints = value;
  }

  get creditPoints() {
    return this._creditPoints;
  }

  set creditPoints(value) {
    // A missing / null / non-numeric balance used to fall through
    // `Number(value) || 0` and silently reset the displayed balance to 0.
    // Keep the last known balance instead and make the bad payload visible.
    const next =
      typeof value === "string" ? Number(value.trim()) : Number(value);

    if (
      value === null ||
      value === undefined ||
      value === "" ||
      !Number.isFinite(next)
    ) {
      console.warn(
        "Database.creditPoints: ignoring unusable balance value:",
        value,
      );
      return;
    }

    this._creditPoints = next;
    // a real balance has arrived (from /init or a spin); autoplay checks
    // affordability only once this is true
    this.balanceKnown = true;

    this.creditListeners.forEach((listener) => {
      listener(this._creditPoints);
    });
  }

  // Applies a balance that was staged while the reels were still moving.
  // Goes through the normal creditPoints setter, so the existing
  // onCreditChange listeners (and the balance text) update as usual.
  // Is a free spin round on after the last spin response? free_game_trigger
  // marks the awarding spin; free_game_status stays true through the round,
  // and the round is over once no spins are left (when the server sends a
  // total).
  get freeRoundActive() {
    if (this.freeGameTrigger) return true;
    if (!this.freeGameStatus) return false;
    return this.freeSpinsTotal > 0 ? this.featureSpinsLeft > 0 : true;
  }

  commitCreditPoints() {
    if (
      this.pendingCreditPoints === null ||
      this.pendingCreditPoints === undefined
    ) {
      return;
    }

    const value = this.pendingCreditPoints;
    this.pendingCreditPoints = null;
    this.creditPoints = value;
  }

  onCreditChange(listener) {
    this.creditListeners.add(listener);

    return () => {
      this.creditListeners.delete(listener);
    };
  }
}

let database = new Database();
export { database as Database };
