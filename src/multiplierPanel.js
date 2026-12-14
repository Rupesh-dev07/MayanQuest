// multiplierPanel.js — the MULTIPLIER bar above the board: X1 X2 X3 X5 in
// the base game, X3 X6 X9 X15 in free spins (setMultiplierMode).
//
// Built from three GameTexture frames:
//   multiplayer.png  — the frame with the "MULTIPLIER" tab
//   multiplayer1.png — the selected cell
//   multiplayer2.png — an unselected cell
// Position and scale per orientation live in uiConfig.js (`multiplier`).
//
// Display only: it shows the round's win multiplier from the server
// (`multiplier` in the spin and tumble responses), which steps up with
// each tumble. GameCanvas calls setMultiplier.

import { Container, Sprite, Text } from "pixi.js";
import gsap from "gsap";
import { FONTS, getTexture, loadFonts } from "./assets.js";
import { playSound } from "./sound/soundManager.js";

// the ladder in the base game, and in free spins (the server's multiplier
// starts at 3 there and steps 3 -> 6 -> 9 -> 15 with each tumble)
export const MULTIPLIER_SETS = {
  base: [1, 2, 3, 5],
  free: [3, 6, 9, 15],
};
const CELL_COUNT = 4;

// Inside of multiplayer.png's dark slot, relative to the frame's centre
// (frame is 909×244, slot is x 45–868, y 75–188).
const SLOT_LEFT = 45 - 909 / 2;
const SLOT_WIDTH = 824;
const SLOT_CENTER_Y = (75 + 188) / 2 - 244 / 2;
const CELL_W = 204;
const CELL_H = 111;
const CELL_STEP = SLOT_WIDTH / CELL_COUNT;

const TEXT_STYLE = {
  selected: { fill: "#f3cf6a", stroke: { color: "#5a3a0c", width: 6 } },
  idle: { fill: "#6fc4b8", stroke: { color: "#0b2f2c", width: 6 } },
};

// kept outside the panel so the values survive orientation rebuilds
let _mode = "base";
let _selected = MULTIPLIER_SETS.base[0];
let _cells = [];

const ladder = () => MULTIPLIER_SETS[_mode];

export const getMultiplier = () => _selected;
function paintCell(cell, i) {
  const { bg, label } = cell;
  if (label.destroyed) return;
  cell.value = ladder()[i];
  label.text = `X${cell.value}`;
  const selected = cell.value === _selected;
  bg.texture = getTexture(selected ? "multiplayer1.png" : "multiplayer2.png");
  Object.assign(label.style, selected ? TEXT_STYLE.selected : TEXT_STYLE.idle);
}

function paintCells() {
  _cells.forEach(paintCell);
}

/**
 * setMultiplier — lights the cell for the server's multiplier. A value the
 * bar has no cell for lights the highest cell below it (and logs it).
 */
export function setMultiplier(value) {
  const steps = ladder();
  const n = Number(value) || steps[0];
  const cell = [...steps].reverse().find((m) => m <= n) ?? steps[0];
  if (cell !== n) console.warn(`multiplierPanel: no X${n} cell, showing X${cell}`);
  if (cell === _selected) return;
  playSound(cell > _selected ? "multiplierUp" : "multiplierReset");
  _selected = cell;
  paintCells();

  // a little pop on the cell that just lit up
  const lit = _cells.find((c) => c.value === cell)?.label;
  if (lit && !lit.destroyed) {
    gsap.killTweensOf(lit.scale);
    lit.scale.set(1.35);
    gsap.to(lit.scale, { x: 1, y: 1, duration: 0.35, ease: "back.out(3)" });
  }
}

/** resetMultiplier — a new round: the lowest cell of the current ladder. */
export function resetMultiplier() {
  setMultiplier(ladder()[0]);
}

/**
 * setMultiplierMode — free spins on (X3 X6 X9 X15) or off (X1 X2 X3 X5).
 * The cells flip over one after another to their new values, landing on
 * the lowest. Without `animate` it just switches (orientation rebuilds).
 */
export function setMultiplierMode(free, { animate = true } = {}) {
  const mode = free ? "free" : "base";
  if (mode === _mode) return;
  _mode = mode;
  _selected = ladder()[0];
  const live = _cells.filter((c) => !c.label.destroyed);
  if (!animate || !live.length) {
    paintCells();
    return;
  }
  playSound("multiplierUp");
  // the old lit cell goes dark straight away; each cell then turns over
  // to its new value in turn
  _cells.forEach((cell) => {
    if (cell.label.destroyed) return;
    cell.bg.texture = getTexture("multiplayer2.png");
    Object.assign(cell.label.style, TEXT_STYLE.idle);
  });
  _cells.forEach((cell, i) => {
    const node = cell.label.parent;
    if (!node || node.destroyed) return;
    gsap.killTweensOf(node.scale);
    gsap
      .timeline({ delay: i * 0.12 })
      .to(node.scale, { y: 0, duration: 0.16, ease: "power2.in" })
      .add(() => {
        if (!node.destroyed) paintCell(cell, i);
      })
      .to(node.scale, { y: 1, duration: 0.3, ease: "back.out(2.5)" });
  });
  // the lit first cell gets a pop once they have all turned
  const first = live[0].label;
  gsap.delayedCall(live.length * 0.12 + 0.5, () => {
    if (first.destroyed) return;
    first.scale.set(1.35);
    gsap.to(first.scale, { x: 1, y: 1, duration: 0.35, ease: "back.out(3)" });
  });
}

/**
 * createMultiplierPanel — builds the panel and adds it to `parent`.
 * `config` is uiConfig's `multiplier` entry for the current orientation.
 */
export function createMultiplierPanel(parent, config) {
  const panel = new Container();
  panel.label = "multiplier-panel";
  panel.position.set(config.x, config.y);
  panel.scale.set(config.scale ?? 1);
  panel.zIndex = config.z ?? 3;

  const frame = new Sprite(getTexture("multiplayer.png"));
  frame.anchor.set(0.5);
  panel.addChild(frame);

  _cells = ladder().map((value, i) => {
    const cell = new Container();
    cell.position.set(SLOT_LEFT + CELL_STEP * (i + 0.5), SLOT_CENTER_Y);

    const bg = new Sprite(getTexture("multiplayer2.png"));
    bg.anchor.set(0.5);
    bg.width = CELL_W;
    bg.height = CELL_H;

    const label = new Text({
      text: `X${value}`,
      style: {
        fontFamily: [FONTS.palatino, "Georgia", "serif"],
        fontSize: 74,
        fontWeight: "bold",
        ...TEXT_STYLE.idle,
      },
    });
    label.anchor.set(0.5);

    cell.addChild(bg, label);
    panel.addChild(cell);
    return { value, bg, label };
  });
  paintCells();

  // the font may still be loading on first build; restyle once it's in
  loadFonts().then(() => _cells.forEach(({ label }) => label.style.update?.()));

  parent.addChild(panel);
  return panel;
}
