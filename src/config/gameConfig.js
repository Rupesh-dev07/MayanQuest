// gameConfig.js — board layout per orientation, and the BIG WIN threshold.
// Restored on 2026-11-12 from the live build (index-BR8MVluH.js) after the
// original file went missing; the values are exactly what that build used.

// a base round that wins at least this many times the bet gets the BIG WIN popup
export const BIG_WIN_X = 20;

export const GAME_CONFIG = {
  landscape: {
    startX: 450,
    startY: 253,
    reelGap: 260,
    rowGap: 260,
    scale: 1,
    cameraFocus: {
      x: 958,
      y: 476
    },
    gonzo: {
      x: 135,
      y: 715,
      scale: 1.4
    },
    gonzoCentre: {
      x: 100,
      y: 705,
      scale: 1.4
    },
    coinFountain: {
      x: 867,
      y: 520
    },
    winPopup: {
      x: 960,
      y: 540,
      scale: 0.7,
      coinScale: 0.8
    },
    freeSpinCounter: {
      x: 490,
      y: 59
    },
    waterfalls: [
      {
        x: 152,
        top: 526,
        bottom: 866,
        topWidth: 34,
        bottomWidth: 70,
        speed: 200
      },
      {
        x: 1805,
        top: 526,
        bottom: 838,
        topWidth: 32,
        bottomWidth: 64,
        speed: 120
      }
    ],
    flames: [
      {
        x: 54,
        y: 702,
        h: 160,
        lipY: 696,
        lipDepth: 1
      },
      {
        x: 1876,
        y: 739,
        h: 160,
        lipY: 733,
        lipDepth: 1
      }
    ],
    spineAnimations: {
      masaal: {
        bundle: "A",
        skeleton: "masaalSpine",
        atlas: "masaalAtlas",
        animation: "Win",
        x: 220,
        y: 300,
        scale: 0.8
      },
      winLine: {
        bundle: "winLine",
        skeleton: "winLineSpine",
        atlas: "winLineAtlas",
        animation: "1",
        x: 0,
        y: 0,
        scale: 1
      }
    }
  },
  portrait: {
    startX: 181,
    startY: 830,
    reelGap: 220,
    rowGap: 220,
    scale: 0.83,
    cameraFocus: {
      x: 618,
      y: 1259
    },
    gonzo: {
      x: 300,
      y: 1918,
      scale: 1.4
    },
    gonzoCentre: {
      x: 300,
      y: 1918,
      scale: 1.4
    },
    freeSpinCounter: {
      x: 621,
      y: 340
    },
    winPopup: {
      x: 621,
      y: 1062,
      scale: 0.8,
      coinsFollowHat: false
    },
    spineAnimations: {
      masaal: {
        bundle: "A",
        skeleton: "masaalSpine",
        atlas: "masaalAtlas",
        animation: "Win",
        x: 620,
        y: 420,
        scale: 0.65
      },
      winLine: {
        bundle: "winLine",
        skeleton: "winLineSpine",
        atlas: "winLineAtlas",
        animation: "1",
        x: 0,
        y: 0,
        scale: 1
      }
    }
  }
};
