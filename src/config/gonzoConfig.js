// gonzoConfig.js — Gonzo's animation pools, priorities and the knobs his
// director uses to decide when to react. Position / scale per orientation
// is in gameConfig.js (`gonzo`). Every name here is an animation in
// gonzo.1e9dc890.json; a "<name>_portrait" version is used automatically in
// portrait when it exists.
//
// What the export contains (inspected): 20 animations, every one a
// full-body image sequence that keys all 12 slots, so only one can play at
// a time (single track). By content:
//   GonozEntry        drops in and lands (0.8s)
//   Gonzobreath       standing, breathing — seamless loop (2.3s)
//   Gonzobeard        strokes his beard, thinking (3.7s)
//   Gonzohead         turns his head, looks around (2.3s)
//   Gonzomap          reads his map (5.2s)
//   GonzoDanceHat     short hat dance (2.5s)
//   gonzoCelebration / gonzoDance / gonzoRobotDance
//                     three cuts of one dance sequence (3.4–4.0s)
//   GonzoDanceMoon    moonwalk that travels sideways (4.5s, + portrait)
//   bigWin_In/_middle/_Out, FreeSpinIntro/Outro — dedicated sequences,
//                     only played when the game asks for them

// Higher wins: a request below the playing priority is refused, an equal or
// higher one replaces it.
export const GONZO_PRIORITY = {
  IDLE: 0, // breathing and idle variations
  SPIN: 1, // a glance at the reels
  ENTRY: 2,
  REACTION: 3, // normal reactions to a round
  MAJOR_WIN: 4, // important gameplay reactions (big normal wins)
  FREE_SPIN: 5, // dedicated sequences, triggered by the game only
  BIG_WIN: 6,
};

export const GONZO_ANIM = {
  entry: "GonozEntry",
  idle: "Gonzobreath",
  idleVariants: ["Gonzobeard", "Gonzomap", "Gonzohead"],
  spinGlance: "Gonzohead",
  // after several losing rounds in a row, now and then
  lossReaction: "Gonzobeard",
  smallWin: ["GonzoDanceHat", "Gonzohead"],
  mediumWin: ["gonzoCelebration", "GonzoDanceHat"],
  largeWin: ["gonzoDance", "gonzoRobotDance"],
  // travels sideways: only where there is room for it (portrait)
  largeWinPortraitExtra: ["GonzoDanceMoon"],
  bigWinIn: "bigWin_In",
  bigWinMiddle: "bigWin_middle",
  bigWinOut: "bigWin_Out",
  freeSpinIntro: "FreeSpinIntro",
  freeSpinOutro: "FreeSpinOutro",
  // while the reels slow down for a possible third scatter
  moonDance: "GonzoDanceMoon",
  // after FreeSpinOutro, still centre stage: the middle and exit
  outroMiddle: "bigWin_middle",
  outroExit: "bigWin_Out",
};

// how long the moondance lasts when Gonzo isn't loaded to ask (seconds);
// the slowed reels fill this long
export const MOONDANCE_FALLBACK_SECONDS = 4.47;

// Win size by the round's total win / bet.
export const GONZO_WIN_TIERS = {
  mediumX: 1, // at least the bet back
  largeX: 5,
};

// How the director paces him (ms unless noted).
export const GONZO_PACING = {
  // idle variation after a random number of breathing loops (2.3s each)
  idleLoopsMin: 3,
  idleLoopsMax: 6,
  // chance of a glance at the reels when a spin starts, and its cooldown
  spinGlanceChance: 0.25,
  spinGlanceCooldown: 20000,
  // small wins: often nothing, sometimes a subtle reaction
  smallWinChance: 0.35,
  // a celebration this recent turns the next medium win into a subtle one
  celebrationCooldown: 10000,
  reactionCooldown: 12000,
  // after this many losses in a row, a thinking reaction now and then
  lossStreakForReaction: 4,
  lossReactionChance: 0.3,
  lossReactionCooldown: 25000,
  // consecutive small wins beyond this stay quiet
  quietAfterSmallWinStreak: 2,
  // an animation played this recently is skipped when there's another choice
  recentHistory: 2,
};

// how many times bigWin_middle repeats between In and Out (gonzoPlayBigWin)
export const BIG_WIN_MIDDLE_LOOPS = 1;
