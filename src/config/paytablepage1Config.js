export const PAGE1_CONFIG = {
  landscape: {
    queenImages: [
      {
        texture: "Queen.png",
        x: 460,
        y: 330,
        z: 21,
        anchor: 0.5,
        scale: 1,
        width: 170,
        height: 170,
      },

      {
        texture: "Queen.png",
        x: 585,
        y: 330,
        z: 21,
        anchor: 0.5,
        scale: 1,
        width: 170,
        height: 170,
      },
      {
        texture: "Queen.png",
        x: 710,
        y: 330,
        z: 21,
        anchor: 0.5,
        scale: 1,
        width: 170,
        height: 170,
      },
    ],
    SideImage: {
      texture: "popupD.png",
      x: 1360,
      y: 430,
      z: 21,
      anchor: 0.5,
      scale: 1,
      width: 670,
      height: 500,
    },
    centerQueen: {
      texture: "Queen.png",
      x: 610,
      y: 630,
      z: 21,
      anchor: 0.5,
      scale: 1,
      width: 170,
      height: 170,
    },
    payouts: [
      {
        multiplier: "x5",
        value: "200",
        x: 710,
        y: 600,
      },
      {
        multiplier: "x2",
        value: "20",
        x: 710,
        y: 640,
      },
      {
        multiplier: "x1",
        value: "2",
        x: 710,
        y: 680,
      },
    ],
    arrow: {
      texture: "arrow.png",
      x: 910,
      y: 330,
      z: 22,
      anchor: 0.5,
      scale: 0.87,
      //   width: 170,
      //   height: 150,
    },

    title: {
      text: "FREE SPIN",
      x: 600,
      y: 220,
      width: 1000,
      style: {
        fontSize: 65,
        fill: "#a38245",
        anchor: 0.5,
        stroke: "#0c0b0b",
        strokeThickness: 6,
      },
    },

    freeSpinInfo: {
      text: "3 or more Tomb SCATTERS reveal the book and award 10 FREE SPINS!",
      x: 600,
      y: 440,
      width: 600,
      style: {
        fontSize: 22,
        fill: "#dfc79a",
        anchor: 0.5,
        stroke: "#0c0b0b",
        strokeThickness: 4,
      },
    },

    WinUp: {
      text: "WIN UP TO 25000 COINS!",
      x: 1000,
      y: 880,
      width: 600,
      style: {
        fontSize: 42,
        fill: "#c08d30",
        anchor: 0.5,
        stroke: "#0c0b0b",
        strokeThickness: 4,
      },
    },

    specialExpandText: {
      text: `A special EXPANDING SYMBOL is randomly chosen 
      to help you win more on free spins. Watch it expand to 
      cover the reel when more prizes are in store! Symbols can 
      appear anywhere along an active line to win!`,
      x: 1410,
      y: 770,
      //   width: 900,
      style: {
        fontSize: 22,
        fill: "#f7f8b5",
        anchor: 0.5,
        stroke: "#000",
        strokeThickness: 3,
      },
    },
    scatterTitle: {
      text: "SCATTER",
      x: 610,
      y: 530,
      width: 500,
      style: {
        fontSize: 48,
        fill: "#f7f8b5",
        anchor: 0.5,
        stroke: "#000",
        strokeThickness: 5,
      },
    },

    scatterInfo: {
      text: `The Tomb SCATTER will pay anywhere on the reels.
       The Tomb is also WILD! It can substitute for any other
        symbol to form a winning combination.`,
      x: 510,
      y: 770,
      width: 900,
      style: {
        fontSize: 25,
        fill: "#f7f8b5",
        anchor: 0.5,
        stroke: "#000",
        strokeThickness: 3,
      },
    },
  },

  portrait: {
    // ==========================
    // TOP REEL IMAGE
    // ==========================

    reelPreview: {
      texture: "reelPreview.png", // your reel preview image
      x: 540,
      y: 420,
      z: 20,
      anchor: 0.5,
      scale: 1,
      width: 760,
      height: 500,
    },

    specialExpandText: {
      text: `A special EXPANDING SYMBOL is randomly chosen
to help you win more on free spins.!`,
      x: 540,
      y: 850,
      width: 850,
      style: {
        fontSize: 28,
        fill: "#f7f8b5",
        anchor: 0.5,
        align: "center",
        stroke: "#000",
        strokeThickness: 4,
      },
    },

    arrow: {
      texture: "arrow.png",
      x: 540,
      y: 950,
      z: 20,
      anchor: 0.5,
      scale: 0.9,
    },

    // ==========================
    // FREE SPIN
    // ==========================

    title: {
      text: "FREE SPIN",
      x: 570,
      y: 1060,
      width: 800,
      style: {
        fontSize: 58,
        fill: "#a38245",
        anchor: 0.5,
        stroke: "#000",
        strokeThickness: 6,
      },
    },

    queenImages: [
      {
        texture: "Queen.png",
        x: 370,
        y: 1250,
        z: 21,
        anchor: 0.5,
        scale: 1,
        // width: 150,
        // height: 150,
      },
      {
        texture: "Queen.png",
        x: 590,
        y: 1250,
        z: 21,
        anchor: 0.5,
        scale: 1,
        // width: 150,
        // height: 150,
      },
      {
        texture: "Queen.png",
        x: 810,
        y: 1250,
        z: 21,
        anchor: 0.5,
        scale: 1,
        // width: 150,
        // height: 150,
      },
    ],

    freeSpinInfo: {
      text: `3 or more Tomb SCATTERS 
      reveal the book and award 10 FREE SPINS!`,
      x: 540,
      y: 1400,
      width: 820,
      style: {
        fontSize: 30,
        fill: "#dfc79a",
        anchor: 0.5,
        align: "center",
        stroke: "#000",
        strokeThickness: 4,
      },
    },

    // ==========================
    // SCATTER
    // ==========================

    scatterTitle: {
      text: "SCATTER",
      x: 540,
      y: 1490,
      width: 600,
      style: {
        fontSize: 54,
        fill: "#f7f8b5",
        anchor: 0.5,
        stroke: "#000",
        strokeThickness: 5,
      },
    },
    SideImage: {
      texture: "popupD.png",
      x: 560,
      y: 630,
      z: 21,
      anchor: 0.5,
      scale: 1,
      width: 670,
      height: 360,
    },
    centerQueen: {
      texture: "Queen.png",
      x: 410,
      y: 1640,
      z: 21,
      anchor: 0.5,
      scale: 1,
      width: 170,
      height: 170,
    },

    payouts: [
      {
        multiplier: "X5",
        value: "200",
        x: 640,
        y: 1580,
      },
      {
        multiplier: "X2",
        value: "20",
        x: 640,
        y: 1635,
      },
      {
        multiplier: "X1",
        value: "2",
        x: 640,
        y: 1700,
      },
    ],

    scatterInfo: {
      text: `The Tomb SCATTER will pay anywhere on the reels.
The Tomb is also WILD! It can substitute for any
other symbol to form a winning combination.`,
      x: 540,
      y: 1820,
      width: 900,
      style: {
        fontSize: 28,
        fill: "#f7f8b5",
        anchor: 0.5,
        align: "center",
        stroke: "#000",
        strokeThickness: 3,
      },
    },

    // ==========================
    // WIN TEXT
    // ==========================

    WinUp: {
      text: "WIN UP TO 250000 COINS!",
      x: 540,
      y: 1900,
      width: 900,
      style: {
        fontSize: 52,
        fill: "#c08d30",
        anchor: 0.5,
        stroke: "#000",
        strokeThickness: 5,
      },
    },

    // ==========================
    // PAGE DOTS
    // ==========================

    dot1: {
      texture: "dselect-roule-cir.png",
      x: 500,
      y: 2210,
      z: 22,
      anchor: 0.5,
      scale: 1,
    },

    dot2: {
      texture: "dselect-roule-cir.png",
      x: 540,
      y: 2210,
      z: 22,
      anchor: 0.5,
      scale: 1,
    },

    dot3: {
      texture: "dselect-roule-cir.png",
      x: 580,
      y: 2210,
      z: 22,
      anchor: 0.5,
      scale: 1,
    },
  },
};
