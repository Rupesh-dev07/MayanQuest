// Settings popup layout. Everything inside the panel is positioned relative
// to the panel's centre, so both orientations share the same layout and only
// the panel position differs (matches the D-V2 / M-V1 setting screens).

const PANEL_LAYOUT = {
  panel: { texture: "setting-popup.png" },

  title: {
    texture: "popup-upar-box.png",
    x: 0,
    y: -302,
    text: "SETTING",
    fontSize: 46,
  },

  close: { texture: "cross.png", x: 588, y: -304 },

  tabs: {
    activeTexture: "select-setting-tab.png",
    inactiveTexture: "dselect-setting-tab.png",
    y: -171,
    fontSize: 36,
    activeFill: "#f6d77a",
    inactiveFill: "#ffffff",
    items: [
      { id: "general", label: "General", x: -126 },
      { id: "sound", label: "SOUND", x: 126 },
    ],
  },

  // SOUND tab: label on the left, on/off toggle on the right
  sound: {
    labelX: -248,
    toggleX: 113,
    fontSize: 34,
    rows: [
      { key: "allSounds", label: "All Sounds", y: -53 },
      { key: "gameEffects", label: "Game Effects", y: 47 },
      { key: "music", label: "Music", y: 147 },
    ],
    onTexture: "on.png",
    offTexture: "off.png",
    toggleTextOffset: 22, // ON/OFF text sits opposite the knob
    toggleFontSize: 24,
  },

  // General tab: spin speed radio buttons, then the space bar checkbox
  // (as in the design: four rows, closer together)
  general: {
    iconX: -117,
    labelX: -68,
    fontSize: 34,
    speeds: [
      { value: "regular", label: "Regular Spins", y: -78 },
      { value: "quick", label: "Quick Spins", y: 2 },
      { value: "superQuick", label: "Super quick spins", y: 82 },
    ],
    radioOnTexture: "select-circle.png",
    radioOffTexture: "dselect-circle.png",
    // drawn (no texture for it): gold box, tick when on
    checkbox: {
      key: "spacebarSpin",
      label: "Spacebar to spin / stop spin",
      y: 162,
      size: 46,
      radius: 8,
      color: 0xe0a83a,
      fill: 0x3a2516,
    },
  },

  labelFill: "#ead3a0",
  overlayAlpha: 0.55,
};

export const SETTING_CONFIG = {
  landscape: {
    ...PANEL_LAYOUT,
    screen: { width: 1920, height: 1080 },
    panelX: 960,
    panelY: 507,
  },
  portrait: {
    ...PANEL_LAYOUT,
    screen: { width: 1242, height: 2688 },
    panelX: 610,
    panelY: 1350,
  },
};
