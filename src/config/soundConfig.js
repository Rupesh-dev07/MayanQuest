// soundConfig.js — which file plays for which game event, and how loud.
// Files live in public/assets/sound. Change a `file` here to re-assign a
// sound; set it to null to silence that event. `channel` is "music" or
// "effects" (the Music / Game Effects toggles in the settings popup).
//
// Sounds the game doesn't use are in unused_assets/sound, outside public/,
// so they stay out of the build.

import { assetUrl } from "../utils/assetUrl.js";

// every Gonzo sound's volume (0..1)
const GONZO_VOLUME = 0.25;

export const SOUNDS = {
  // ── music ──────────────────────────────────────────────────────────
  music: { file: assetUrl("/assets/sound/Background.wav"), channel: "music", volume: 0.45, loop: true },

  // ── buttons / UI ───────────────────────────────────────────────────
  click: { file: assetUrl("/assets/sound/click.wav"), volume: 0.6 }, // any button
  clickFail: { file: assetUrl("/assets/sound/click_Fail.wav"), volume: 0.7 }, // SPIN / autoplay refused (balance too low)
  openPopup: { file: assetUrl("/assets/sound/openPopup.wav"), volume: 0.6 }, // settings / info / paytable / autoplay popup opens
  speedChange: { file: assetUrl("/assets/sound/selectChip.wav"), volume: 0.7 }, // spin speed dial tapped
  autoplayStart: { file: assetUrl("/assets/sound/startAutoPlay.wav"), volume: 0.7 },

  // ── reels ──────────────────────────────────────────────────────────
  reelsStart: { file: assetUrl("/assets/sound/reels_start.mp3"), volume: 0.8 }, // a spin starts
  // one per reel as it lands, by the spin speed setting
  reelLand: { file: assetUrl("/assets/sound/reel_bounce.mp3"), volume: 0.7 }, // Regular
  reelLandQuick: { file: assetUrl("/assets/sound/reel_bounce_turbo.mp3"), volume: 0.7 }, // Quick
  reelLandSuperQuick: { file: assetUrl("/assets/sound/bounce_turbo.mp3"), volume: 0.7 }, // Super quick
  scatterLand: { file: assetUrl("/assets/sound/Warning_beep.wav"), volume: 0.8 }, // a reel lands with a scatter on it
  tumbleBlast: { file: assetUrl("/assets/sound/Explosion.wav"), volume: 0.7 }, // winning symbols blast before a tumble
  scatterShake: { file: assetUrl("/assets/sound/Vibration.wav"), volume: 0.8 }, // reels slide apart and shake (free spins won)

  // ── multiplier ─────────────────────────────────────────────────────
  multiplierUp: { file: assetUrl("/assets/sound/multiplier_win.mp3"), volume: 0.8 }, // steps up on a tumble
  multiplierReset: { file: assetUrl("/assets/sound/multiplier_stop.mp3"), volume: 0.6 }, // back to X1 at the next spin

  // ── wins (by the board's win / total bet, see WIN_TIERS) ───────────
  winSmall: { file: assetUrl("/assets/sound/Win01.wav"), volume: 0.7 },
  winMedium: { file: assetUrl("/assets/sound/Win_Medium.wav"), volume: 0.8 },
  winLarge: { file: assetUrl("/assets/sound/Win_Large.wav"), volume: 0.85 },
  winBig: { file: assetUrl("/assets/sound/BigWin.wav"), volume: 0.9 },
  winMega: { file: assetUrl("/assets/sound/mega_win.mp3"), volume: 0.9 },
  winEpic: { file: assetUrl("/assets/sound/epic_win.mp3"), volume: 0.9 },

  // ── free spins ─────────────────────────────────────────────────────
  freeSpinTick: { file: assetUrl("/assets/sound/timerTick.wav"), volume: 0.5 }, // each free spin starts (counter goes down)
  freeSpinRetrigger: { file: assetUrl("/assets/sound/repeatDouble.wav"), volume: 0.8 }, // more free spins added
  goldRainStart: { file: assetUrl("/assets/sound/GoldRain.wav"), volume: 0.8 }, // outro coin fountain begins
  goldRainLoop: { file: assetUrl("/assets/sound/Goldrain_Loop.wav"), volume: 0.6, loop: true }, // while coins fall
  goldRainEnd: { file: assetUrl("/assets/sound/Goldrain_End.wav"), volume: 0.8 }, // fountain stops
  freeSpinTotal: { file: assetUrl("/assets/sound/winning.mp3"), volume: 0.9 }, // "FREE SPINS WIN" total appears

  // ── Gonzo (see GONZO_SOUNDS) ─────────────────────────────────────────────
  // Recorded:
  gonzoEntry: { file: assetUrl("/assets/sound/gonzo/Enter_Left.wav"), volume: GONZO_VOLUME },
  gonzoHead: { file: assetUrl("/assets/sound/gonzo/Man.wav"), volume: GONZO_VOLUME },
  gonzoMap: { file: assetUrl("/assets/sound/gonzo/Map_Man.wav"), volume: GONZO_VOLUME },
  gonzoDanceHat: { file: assetUrl("/assets/sound/gonzo/Man_Hat.wav"), volume: GONZO_VOLUME },
  gonzoDanceMoon: { file: assetUrl("/assets/sound/gonzo/Man_Moonwalk.wav"), volume: GONZO_VOLUME },
  gonzoFreeSpinIntro: { file: assetUrl("/assets/sound/gonzo/Running.wav"), volume: GONZO_VOLUME },
  // Made by tools/generateGonzoSounds.mjs:
  gonzoBreath: { file: assetUrl("/assets/sound/gonzo/Breathing.wav"), volume: GONZO_VOLUME, loop: true },
  gonzoBeard: { file: assetUrl("/assets/sound/gonzo/Beard.wav"), volume: GONZO_VOLUME },
  gonzoDance: { file: assetUrl("/assets/sound/gonzo/Dance.wav"), volume: GONZO_VOLUME },
  gonzoCelebration: { file: assetUrl("/assets/sound/gonzo/Celebration.wav"), volume: GONZO_VOLUME },
  gonzoRobotDance: { file: assetUrl("/assets/sound/gonzo/RobotDance.wav"), volume: GONZO_VOLUME },
  gonzoBigWinIn: { file: assetUrl("/assets/sound/gonzo/BigWin_In.wav"), volume: GONZO_VOLUME },
  gonzoBigWinMiddle: { file: assetUrl("/assets/sound/gonzo/BigWin_Middle.wav"), volume: GONZO_VOLUME },
  gonzoBigWinOut: { file: assetUrl("/assets/sound/gonzo/BigWin_Out.wav"), volume: GONZO_VOLUME },
  gonzoFreeSpinOutro: { file: assetUrl("/assets/sound/gonzo/FreeSpin_Outro.wav"), volume: GONZO_VOLUME },
};

// Which sound each Gonzo animation plays (portrait versions use the same one).
export const GONZO_SOUNDS = {
  GonozEntry: "gonzoEntry",
  Gonzobreath: "gonzoBreath",
  Gonzohead: "gonzoHead",
  Gonzobeard: "gonzoBeard",
  Gonzomap: "gonzoMap",
  GonzoDanceHat: "gonzoDanceHat",
  GonzoDanceMoon: "gonzoDanceMoon",
  gonzoDance: "gonzoDance",
  gonzoCelebration: "gonzoCelebration",
  gonzoRobotDance: "gonzoRobotDance",
  bigWin_In: "gonzoBigWinIn",
  bigWin_middle: "gonzoBigWinMiddle",
  bigWin_Out: "gonzoBigWinOut",
  FreeSpinIntro: "gonzoFreeSpinIntro",
  FreeSpinOutro: "gonzoFreeSpinOutro",
};

// Win sound by win / total bet: the first tier the ratio is below. A win
// of at least the last tier's `below` plays winEpic.
export const WIN_TIERS = [
  { below: 1, sound: "winSmall" },
  { below: 5, sound: "winMedium" },
  { below: 15, sound: "winLarge" },
  { below: 30, sound: "winBig" },
  { below: 60, sound: "winMega" },
];
export const WIN_TIER_TOP = "winEpic";
