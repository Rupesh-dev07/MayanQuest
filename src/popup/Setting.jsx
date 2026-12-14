import { Container, Graphics, Sprite, Text } from "pixi.js";
import { getAutoSheet } from "../assetsHandler/assetsManger";
import { SETTING_CONFIG } from "../config/settingConfig";
import { useGameStore } from "../gameStore/useGameStore";
import { FONTS, loadFonts } from "../assets.js";

const LABEL_FONT = FONTS.robotoBold;
const TITLE_FONT = FONTS.palatino;

let _settingContainer = null;
let _activeTab = "sound"; // remembered between openings and orientation flips

function sprite(parent, texture, x, y) {
  const s = new Sprite(texture);
  s.anchor.set(0.5);
  s.position.set(x, y);
  parent.addChild(s);
  return s;
}

function text(parent, value, x, y, style, anchorX = 0.5) {
  const t = new Text({
    text: value,
    style: {
      fontFamily: LABEL_FONT,
      fontWeight: "bold",
      stroke: { color: "#2a1a0c", width: 4 },
      ...style,
    },
  });
  t.anchor.set(anchorX, 0.5);
  t.position.set(x, y);
  parent.addChild(t);
  return t;
}

function button(target, onTap) {
  target.eventMode = "static";
  target.cursor = "pointer";
  target.on("pointertap", onTap);
}

// A choice that is already selected (the open tab, the chosen speed) takes
// no taps: the game's click sound and press effect only go to things with a
// pointer cursor, so tapping it again does nothing at all.
function setClickable(target, clickable) {
  target.eventMode = clickable ? "static" : "none";
  target.cursor = clickable ? "pointer" : "default";
}

/**
 * loadSetting — builds the settings popup (General / SOUND tabs) on top of
 * the game. Values live in useGameStore().settings.
 */
export async function loadSetting(gameContainer, isLandscape) {
  const [sheet] = await Promise.all([getAutoSheet(), loadFonts()]);
  const config = isLandscape
    ? SETTING_CONFIG.landscape
    : SETTING_CONFIG.portrait;
  const tex = (name) => sheet.textures[name];

  // Remove old popup
  if (_settingContainer && _settingContainer.parent) {
    _settingContainer.parent.removeChild(_settingContainer);
    _settingContainer.destroy({ children: true });
    _settingContainer = null;
  }

  const wholeContainer = new Container();
  wholeContainer.zIndex = 10;

  // dim the game and swallow clicks behind the popup
  const overlay = new Graphics()
    .rect(0, 0, config.screen.width, config.screen.height)
    .fill({ color: 0x000000, alpha: config.overlayAlpha });
  overlay.eventMode = "static";
  wholeContainer.addChild(overlay);

  const panel = new Container();
  panel.position.set(config.panelX, config.panelY);
  wholeContainer.addChild(panel);

  sprite(panel, tex(config.panel.texture), 0, 0);

  // ── title + close ──────────────────────────────────────────────────
  sprite(panel, tex(config.title.texture), config.title.x, config.title.y);
  text(panel, config.title.text, config.title.x, config.title.y + 2, {
    fontFamily: TITLE_FONT,
    fontSize: config.title.fontSize,
    fill: "#f3c64f",
    stroke: { color: "#3b2208", width: 6 },
  });

  const close = sprite(panel, tex(config.close.texture), config.close.x, config.close.y);
  button(close, () => {
    wholeContainer.visible = false;
  });

  // ── tab pages ──────────────────────────────────────────────────────
  const pages = {
    sound: buildSoundPage(config.sound, config.labelFill, tex),
    general: buildGeneralPage(config.general, config.labelFill, tex),
  };
  Object.values(pages).forEach((page) => panel.addChild(page.container));

  // ── tabs ───────────────────────────────────────────────────────────
  const { tabs } = config;
  const tabViews = tabs.items.map((item) => {
    const tab = new Container();
    tab.position.set(item.x, tabs.y);
    const bg = sprite(tab, tex(tabs.inactiveTexture), 0, 0);
    const label = text(tab, item.label, 0, 2, { fontSize: tabs.fontSize });
    button(tab, () => selectTab(item.id));
    panel.addChild(tab);
    return { id: item.id, tab, bg, label };
  });

  function selectTab(id) {
    _activeTab = id;
    tabViews.forEach((view) => {
      const active = view.id === id;
      view.bg.texture = tex(active ? tabs.activeTexture : tabs.inactiveTexture);
      view.label.style.fill = active ? tabs.activeFill : tabs.inactiveFill;
      // the open tab isn't a button: no click sound or press effect on it
      setClickable(view.tab, !active);
    });
    Object.entries(pages).forEach(([pageId, page]) => {
      page.container.visible = pageId === id;
    });
  }
  selectTab(_activeTab);

  // keep every control in step with the store
  const refresh = (settings) =>
    Object.values(pages).forEach((page) => page.refresh(settings));
  refresh(useGameStore.getState().settings);
  const unsubscribe = useGameStore.subscribe((state, prev) => {
    if (state.settings !== prev.settings) refresh(state.settings);
  });
  wholeContainer.on("destroyed", unsubscribe);

  gameContainer.addChild(wholeContainer);
  _settingContainer = wholeContainer;
  return wholeContainer;
}

// SOUND tab: All Sounds / Game Effects / Music on-off toggles
function buildSoundPage(cfg, labelFill, tex) {
  const container = new Container();
  const toggles = cfg.rows.map((row) => {
    text(container, row.label, cfg.labelX, row.y, { fontSize: cfg.fontSize, fill: labelFill }, 0);

    const toggle = new Container();
    toggle.position.set(cfg.toggleX, row.y);
    const bg = sprite(toggle, tex(cfg.onTexture), 0, 0);
    const label = text(toggle, "ON", 0, 0, {
      fontSize: cfg.toggleFontSize,
      fill: "#ffffff",
      stroke: { color: "#2a1a0c", width: 3 },
    });
    button(toggle, () => {
      const { settings, setSetting } = useGameStore.getState();
      setSetting(row.key, !settings[row.key]);
    });
    container.addChild(toggle);
    return { key: row.key, bg, label };
  });

  const refresh = (settings) => {
    toggles.forEach(({ key, bg, label }) => {
      const on = settings[key];
      bg.texture = tex(on ? cfg.onTexture : cfg.offTexture);
      label.text = on ? "ON" : "OFF";
      // the knob is on the right when ON, on the left when OFF
      label.x = on ? -cfg.toggleTextOffset : cfg.toggleTextOffset;
    });
  };
  return { container, refresh };
}

// General tab: spin speed radio group
function buildGeneralPage(cfg, labelFill, tex) {
  const container = new Container();
  const labelStyle = { fontSize: cfg.fontSize, fill: labelFill };

  const radios = cfg.speeds.map((speed) => {
    const icon = sprite(container, tex(cfg.radioOffTexture), cfg.iconX, speed.y);
    const label = text(container, speed.label, cfg.labelX, speed.y, labelStyle, 0);
    const select = () =>
      useGameStore.getState().setSetting("spinSpeed", speed.value);
    button(icon, select);
    button(label, select);
    return { value: speed.value, icon, label };
  });

  // the space bar checkbox: a gold box, ticked when on
  const box = cfg.checkbox;
  const check = new Container();
  check.position.set(cfg.iconX, box.y);
  const half = box.size / 2;
  check.addChild(
    new Graphics()
      .roundRect(-half, -half, box.size, box.size, box.radius)
      .fill({ color: box.fill, alpha: 0.6 })
      .stroke({ color: box.color, width: 4 }),
  );
  const tick = new Graphics()
    .moveTo(-half * 0.5, 0)
    .lineTo(-half * 0.1, half * 0.42)
    .lineTo(half * 0.55, -half * 0.45)
    .stroke({ color: box.color, width: 6, cap: "round", join: "round" });
  check.addChild(tick);
  container.addChild(check);
  const checkLabel = text(container, box.label, cfg.labelX, box.y, labelStyle, 0);
  const toggle = () => {
    const { settings, setSetting } = useGameStore.getState();
    setSetting(box.key, !settings[box.key]);
  };
  button(check, toggle);
  button(checkLabel, toggle);

  const refresh = (settings) => {
    radios.forEach(({ value, icon, label }) => {
      const selected = settings.spinSpeed === value;
      icon.texture = tex(selected ? cfg.radioOnTexture : cfg.radioOffTexture);
      // the chosen speed isn't a button: no click sound or press effect on it
      setClickable(icon, !selected);
      setClickable(label, !selected);
    });
    tick.visible = Boolean(settings[box.key]);
  };
  return { container, refresh };
}
