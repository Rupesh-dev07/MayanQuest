export const INFO_CONFIG = {
  landscape: {
    screen: { width: 1920, height: 1080 },
    overlayAlpha: 0.55,
    panel: {
      texture: "how-to-play-popup.png",
      x: 960,
      y: 570,
      z: 0,
      anchor: 0.5,
      scale: 1,
      width: 1750,
      height: 980,
    },
    howToPlay: {
      texture: "how-to-play-upar.png",
      x: 950,
      y: 110,
      z: 2,
      anchor: 0.5,
      scale: 1,
    },
    slider: {
      texture: "how-to-divider.png",
      // between the menu and the page, as in the design (QA #19)
      x: 565,
      y: 580,
      z: 2,
      anchor: 0.5,
      scale: 1,
    },
    close: {
      texture: "cross.png",
      x: 1800,
      y: 100,
      z: 2,
      anchor: 0.5,
      scale: 1,
      width: 60,
      height: 60,
    },

    // LEFT MENU
    // sizes and places measured from the design (QA #19: bigger, bold menu)
    menu: {
      x: 165,
      startY: 195,
      gap: 60,
      width: 380,

      fontSize: 34,
      fill: "#f5f0e8",
      activeFill: "#f7e46c",
    },

    // RIGHT SIDE CONTENT: y is its top; it scrolls inside `view`
    content: {
      x: 595,
      y: 195,
      width: 1110,
    },
    view: { x: 585, y: 185, width: 1135, height: 840 },
    // page text (size, line height): heading, sub-heading, body
    text: { title: [34, 42], subtitle: [28, 36], body: [23, 31] },
    scrollbar: {
      x: 1778,
      width: 12,
      minThumb: 70,
      trackColor: 0x000000,
      thumbColor: 0xf3c64f,
    },
    wheelSpeed: 1,
    // Other Controls table
    row: { iconSize: 80, iconColumn: 1.5, gap: 30, gapAfter: 26 },
    // Paytable grid
    paytable: { columns: 3, iconSize: 150, payWidth: 260, fontSize: 26, lineHeight: 36, gapAfter: 44 },

    titleStyle: {
      x: 180,
      startY: 180,
      fontSize: 25,
      fill: "#f7f8b5",
      gapAfter: 40,
    },

    descStyle: {
      x: 180,
      fontSize: 20,
      fill: "#0a0a0a",
      wordWrapWidth: 1350,
      lineHeight: 28,
      gapAfter: 40,
    },

    title: {
      fontSize: 42,
      x: 950,
      y: 110,
    },
  },

  // the same parts as landscape, laid out for the tall screen: the panel
  // (stretched with its corners kept, nineSlice) fills most of the screen,
  // the page list down the left, the page on the right
  portrait: {
    screen: { width: 1242, height: 2688 },
    overlayAlpha: 0.55,
    panel: {
      texture: "how-to-play-popup.png",
      x: 621,
      y: 1344,
      z: 0,
      anchor: 0.5,
      scale: 1,
      width: 1200,
      height: 2200,
      // corner size kept unstretched (texture pixels)
      nineSlice: 140,
    },
    howToPlay: {
      texture: "how-to-play-upar.png",
      x: 621,
      y: 330,
      z: 2,
      anchor: 0.5,
      scale: 1.2,
    },
    slider: {
      texture: "how-to-divider.png",
      x: 400,
      y: 1370,
      z: 2,
      anchor: 0.5,
      scale: 1,
      width: 2,
      height: 1900,
    },

    close: {
      texture: "cross.png",
      x: 1140,
      y: 320,
      z: 2,
      anchor: 0.5,
      scale: 1,
      width: 80,
      height: 80,
    },

    menu: {
      x: 70,
      startY: 440,
      gap: 80,
      width: 300,

      fontSize: 32,
      fill: "#eaf5e8",
      activeFill: "#f7e46c",
    },

    // the page text, drawn at `scale` so it reads on a phone; width is
    // before scaling (455 * 1.6 ≈ 730 px). y is its top; it scrolls in `view`
    content: {
      x: 430,
      y: 440,
      width: 455,
      scale: 1.6,
    },
    view: { x: 410, y: 425, width: 755, height: 1960 },
    scrollbar: {
      x: 1175,
      width: 16,
      minThumb: 120,
      trackColor: 0x000000,
      thumbColor: 0xf3c64f,
    },
    wheelSpeed: 1.5,
    // Other Controls table (before scaling)
    row: { iconSize: 70, iconColumn: 1.3, gap: 16, gapAfter: 24 },
    // Paytable grid (before scaling)
    paytable: { columns: 2, iconSize: 110, payWidth: 205, fontSize: 22, lineHeight: 30, gapAfter: 34 },

    titleStyle: {
      x: 80,
      startY: 750,
      fontSize: 45,
      fill: "#f7f8b5",
      gapAfter: 45,
    },

    descStyle: {
      x: 80,
      fontSize: 40,
      fill: "#0a0a0a",
      wordWrapWidth: 540,
      lineHeight: 28,
      gapAfter: 45,
    },

    title: {
      fontSize: 50,
      x: 621,
      y: 330,
    },
  },
};
