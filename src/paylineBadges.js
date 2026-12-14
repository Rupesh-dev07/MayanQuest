// paylineBadges.js — the numbered payline badges beside the reels, and the
// line path they show.
//
// Each badge shows a server line_index + 1 (config/paylines.js). A line's
// badge sits beside a row it actually uses: on the left next to the row it
// starts on, or on the right next to the row it ends on, whichever side
// has room (BAND_CAP badges per row per side). Position and scale per
// orientation live in uiConfig.js (`paylineBadges`); the reel grid comes
// from gameConfig.js.
//
// Interaction:
//   hover (desktop)  shows that line's path over the reels while hovered
//   tap / click      shows it for PIN_SECONDS, then it goes by itself; tap
//                    it again or anywhere else to dismiss it sooner
// Only one line is shown at a time. Winning lines' badges light up
// (highlightPaylines) independently of this.

import { Container, Graphics, Sprite, Text } from "pixi.js";
import gsap from "gsap";
import { FONTS, getTexture, loadFonts } from "./assets.js";
import { PAYLINES } from "./config/paylines.js";

// badges per row band on one side; 3 rows x 2 sides x 4 = room for 24
const BAND_CAP = 4;

const TEXT_STYLE = {
  fontFamily: [FONTS.palatino, "Georgia", "serif"],
  fontSize: 40,
  fontWeight: "bold",
  fill: "#f3cf6a",
  stroke: { color: "#3a2306", width: 5 },
};
const HIGHLIGHT_SCALE = 1.25;
// the hexagon's face sits above the middle of slot-no-box.png (its shadow
// hangs below): the number is centred on the face, in the image's pixels
const FACE_CENTRE = { x: -1, y: -5 };
// a tapped line's path stays up this long, then goes by itself
const PIN_SECONDS = 2;
const PREVIEW_SCALE = 1.3;
const LINE_COLOR = 0xf3cf6a;
const LINE_SHADOW = 0x3a2306;
// the main scene sorts by zIndex: just above the reels (board-container is
// 5), below Gonzo
const OVERLAY_Z = 6;
// the badge columns: over the reels, under Gonzo (5.5) and the outro dim (6.2)
const BADGES_Z = 5.2;
let _panel = null;

// line number -> badge container; rebuilt with the HUD on every orientation flip
let _badges = new Map();
// line numbers lit by the last win, kept so a flip mid-win re-lights them
let _lit = new Set();
// the line path overlay, and which line is shown / pinned
let _overlay = null;
let _shown = null;
let _pinned = null;
let _geometry = null; // { layout, leftX, rightX } of the current build
let _removeOutsideTap = null;
let _lastBadgeTap = 0;
let _hovered = null; // the badge under the mouse
let _unpinTimer = null; // takes a tapped line down after PIN_SECONDS

// pins `number` (null unpins), taking it down again after PIN_SECONDS
function setPinned(number) {
  _unpinTimer?.kill();
  _unpinTimer = null;
  _pinned = number;
  if (number != null) {
    _unpinTimer = gsap.delayedCall(PIN_SECONDS, () => {
      _unpinTimer = null;
      if (_pinned !== number) return;
      _pinned = null;
      // gone even if the mouse is still on the badge (QA: it must not stay
      // up); hovering it again shows it again
      showLine(null);
    });
  }
}

/**
 * badgeLayout — which side and row band each line's badge goes in, from
 * the line table: { left: [[numbers in row 0], [row 1], [row 2]], right: … }.
 * Lines are placed in order; each takes the side (start row on the left,
 * end row on the right) that has fewer badges so far. Then each row is
 * evened out between its two sides.
 */
export function badgeLayout() {
  const sides = { left: [[], [], []], right: [[], [], []] };
  const total = (side) => sides[side].reduce((n, band) => n + band.length, 0);

  PAYLINES.forEach((rows, index) => {
    const options = [
      ["left", rows[0]],
      ["right", rows[rows.length - 1]],
    ]
      .filter(([side, row]) => sides[side][row].length < BAND_CAP)
      .sort(
        ([sa, ra], [sb, rb]) =>
          total(sa) - total(sb) || sides[sa][ra].length - sides[sb][rb].length,
      );
    // both of its rows are full: the emptiest band anywhere
    const [side, row] =
      options[0] ??
      ["left", "right"]
        .flatMap((s) => [0, 1, 2].map((r) => [s, r]))
        .sort(([sa, ra], [sb, rb]) => sides[sa][ra].length - sides[sb][rb].length)[0];
    sides[side][row].push(index + 1);
  });

  // Even out each row: while one side has 2+ more badges than the other,
  // move across a line that also starts (left) / ends (right) on that row,
  // so no side of a row looks empty (top row: 2 left, 4 right -> 3 and 3).
  const rowOf = { left: (rows) => rows[0], right: (rows) => rows[rows.length - 1] };
  for (let row = 0; row < 3; row++) {
    for (;;) {
      const [from, to] =
        sides.right[row].length - sides.left[row].length >= 2
          ? ["right", "left"]
          : sides.left[row].length - sides.right[row].length >= 2
            ? ["left", "right"]
            : [];
      if (!from) break;
      const movable = sides[from][row].find(
        (number) => rowOf[to](PAYLINES[number - 1]) === row,
      );
      if (movable === undefined) break;
      sides[from][row] = sides[from][row].filter((n) => n !== movable);
      sides[to][row] = [...sides[to][row], movable].sort((a, b) => a - b);
    }
  }

  // Then the two columns: the same number of badges each side (design: 10
  // and 10). A line moves to the side where its other end is, into the row
  // band its path ends (right) / starts (left) on, the emptiest such band.
  for (;;) {
    const diff = total("left") - total("right");
    if (Math.abs(diff) < 2) break;
    const [from, to] = diff > 0 ? ["left", "right"] : ["right", "left"];
    let best = null;
    sides[from].forEach((band, row) =>
      band.forEach((number) => {
        const target = rowOf[to](PAYLINES[number - 1]);
        const room = sides[to][target].length;
        if (!best || room < best.room) best = { number, row, target, room };
      }),
    );
    if (!best) break;
    sides[from][best.row] = sides[from][best.row].filter((n) => n !== best.number);
    sides[to][best.target] = [...sides[to][best.target], best.number].sort((a, b) => a - b);
  }
  return sides;
}

function makeBadge(number, scale) {
  const badge = new Container();
  badge.label = `payline-badge-${number}`;
  badge.baseScale = scale;
  badge.scale.set(scale);

  const box = new Sprite(getTexture("slot-no-box.png"));
  box.anchor.set(0.5);
  const label = new Text({ text: String(number), style: TEXT_STYLE });
  label.anchor.set(0.5);
  label.position.set(FACE_CENTRE.x, FACE_CENTRE.y);
  badge.addChild(box, label);

  badge.eventMode = "static";
  badge.cursor = "pointer";
  badge.pressEffect = false; // it scales itself (hover / win highlight)
  badge.on("pointerover", (e) => {
    if (e.pointerType === "mouse") _hovered = number;
    showLine(number);
  });
  badge.on("pointerout", () => {
    if (_hovered === number) _hovered = null;
    showLine(_pinned);
  });
  badge.on("pointertap", (e) => {
    _lastBadgeTap = performance.now();
    setPinned(_pinned === number ? null : number);
    // with a mouse it is still hovered, so it stays up until the pointer leaves
    showLine(_pinned ?? (e.pointerType === "mouse" ? number : null));
  });
  return badge;
}

function applyScale(badge) {
  if (badge.destroyed) return;
  const lit = _lit.has(badge.number);
  const shown = _shown === badge.number;
  gsap.killTweensOf(badge.scale);
  gsap.killTweensOf(badge);
  badge.alpha = 1;
  const s =
    badge.baseScale * (shown ? PREVIEW_SCALE : lit ? HIGHLIGHT_SCALE : 1);
  gsap.to(badge.scale, { x: s, y: s, duration: 0.2, ease: "back.out(2)" });
  if (lit && !shown) {
    gsap.to(badge, { alpha: 0.6, duration: 0.35, yoyo: true, repeat: -1 });
  }
}

/** showLine — draws line `number`'s path over the reels; null hides it. */
function showLine(number) {
  const previous = _shown;
  _shown = number ?? null;
  [previous, _shown].forEach((n) => n && _badges.get(n) && applyScale(_badges.get(n)));
  if (!_overlay || _overlay.destroyed) return;
  _overlay.removeChildren().forEach((child) => child.destroy());
  if (!_shown || !_geometry) return;

  const { layout, leftX, rightX } = _geometry;
  const rows = PAYLINES[_shown - 1];
  if (!rows) return;
  const points = rows.map((row, reel) => [
    layout.startX + reel * layout.reelGap,
    layout.startY + row * layout.rowGap,
  ]);
  const cell = 230 * layout.scale;

  // the cells the line passes through
  const cells = new Graphics();
  points.forEach(([x, y]) =>
    cells
      .roundRect(x - cell / 2, y - cell / 2, cell, cell, 18 * layout.scale)
      .stroke({ color: LINE_COLOR, width: 6 * layout.scale, alpha: 0.9 }),
  );

  // the path, from its badge across the reels to the far side
  const path = new Graphics();
  const trace = (g) => {
    g.moveTo(leftX, points[0][1]);
    points.forEach(([x, y]) => g.lineTo(x, y));
    g.lineTo(rightX, points[points.length - 1][1]);
    return g;
  };
  trace(path).stroke({ color: LINE_SHADOW, width: 16 * layout.scale, alpha: 0.7, join: "round", cap: "round" });
  trace(path).stroke({ color: LINE_COLOR, width: 8 * layout.scale, join: "round", cap: "round" });

  _overlay.addChild(cells, path);
}

/**
 * createPaylineBadges — builds both badge columns into `parent` and the
 * line overlay into `overlayParent` (above the reels).
 * `config` is uiConfig's `paylineBadges` entry: { leftX, rightX, scale,
 * spacing, z }; `layout` is gameConfig's grid for this orientation.
 */
export function createPaylineBadges(parent, config, layout, overlayParent) {
  // the last HUD's badges (they live in the main scene, not the HUD, so
  // tearing the HUD down doesn't take them)
  _panel?.destroy({ children: true });
  const panel = new Container();
  _panel = panel;
  panel.label = "payline-badges";
  // in the main scene, just over the reels (board 5) and under Gonzo (5.5),
  // so he and the free spin outro's dim layer draw over the badges
  // (portrait: above the HUD, whose board frame covers the reel edges there)
  panel.zIndex = config.zIndex ?? BADGES_Z;
  // the old HUD is being torn down: stop its tweens and its overlay
  _badges.forEach((badge) => {
    gsap.killTweensOf(badge);
    gsap.killTweensOf(badge.scale);
  });
  _badges = new Map();
  _overlay?.destroy({ children: true });
  _removeOutsideTap?.();

  _geometry = { layout, leftX: config.leftX, rightX: config.rightX };
  const sides = badgeLayout();
  // one column each side (design): top row's badges, then the middle's,
  // then the bottom's, spaced evenly down the whole height of the reels
  const place = (bands, x) => {
    const numbers = bands.flat();
    const top = layout.startY - layout.rowGap / 2;
    const step = (layout.rowGap * 3) / numbers.length;
    numbers.forEach((number, i) => {
      const badge = makeBadge(number, config.scale ?? 1);
      badge.number = number;
      badge.position.set(x, top + step * (i + 0.5));
      panel.addChild(badge);
      _badges.set(number, badge);
    });
  };
  place(sides.left, config.leftX);
  place(sides.right, config.rightX);

  _overlay = new Container();
  _overlay.label = "payline-preview";
  _overlay.zIndex = OVERLAY_Z;
  _overlay.eventMode = "none"; // never blocks the badges or the game
  overlayParent.addChild(_overlay);
  // the winning lines, under the hover / pinned preview
  if (_winOverlay) gsap.killTweensOf(_winOverlay);
  _winOverlay?.destroy({ children: true });
  _winOverlay = new Container();
  _winOverlay.label = "payline-wins";
  _winOverlay.zIndex = OVERLAY_Z - 0.01;
  _winOverlay.eventMode = "none";
  overlayParent.addChild(_winOverlay);
  drawWinLines();
  _badges.forEach(applyScale);
  showLine(_pinned);

  // a tap anywhere that isn't a badge dismisses a pinned line. Checked
  // after Pixi has handled the same pointerup, so a badge tap (which stamps
  // _lastBadgeTap) is told apart from a tap elsewhere.
  const onDomTap = () =>
    setTimeout(() => {
      if (_pinned && performance.now() - _lastBadgeTap > 50) {
        setPinned(null);
        showLine(null);
      }
    }, 0);
  window.addEventListener("pointerup", onDomTap);
  _removeOutsideTap = () => window.removeEventListener("pointerup", onDomTap);

  // the font may still be loading on first build; restyle once it's in
  loadFonts().then(() =>
    _badges.forEach((badge) => badge.children[1]?.style.update?.()),
  );

  parent.addChild(panel);
  return panel;
}

/** highlightPaylines — lights the badges of the server's winning line_index values. */
export function highlightPaylines(lineIndexes = []) {
  clearPaylineHighlights();
  lineIndexes.forEach((index) => _lit.add(Number(index) + 1));
  _lit.forEach((number) => _badges.get(number) && applyScale(_badges.get(number)));
}

/** clearPaylineHighlights — back to all badges unlit. */
export function clearPaylineHighlights() {
  const was = _lit;
  _lit = new Set();
  was.forEach((number) => _badges.get(number) && applyScale(_badges.get(number)));
}

// ── winning lines ───────────────────────────────────────────────────────
// While a win plays, every winning payline is drawn complete — from its
// badge on the left, through its cell on every reel, to the right — each in
// its own colour, over the reels.
const WIN_COLORS = [0xffd84a, 0x4ae0ff, 0xff5ab4, 0x7cff5a, 0xff8a3d, 0xb08cff, 0xff4a4a, 0x3dffc8];
let _winOverlay = null;
let _winShown = []; // line numbers drawn now (redrawn after a rebuild)

function drawWinLines() {
  if (!_winOverlay || _winOverlay.destroyed) return;
  gsap.killTweensOf(_winOverlay);
  _winOverlay.removeChildren().forEach((child) => child.destroy());
  _winOverlay.alpha = 1;
  if (!_winShown.length || !_geometry) return;
  const { layout, leftX, rightX } = _geometry;
  const w = layout.scale;

  _winShown.forEach((number, i) => {
    const rows = PAYLINES[number - 1];
    if (!rows) return;
    const color = WIN_COLORS[i % WIN_COLORS.length];
    // a few px apart so lines sharing cells stay readable
    const offset = (i - (_winShown.length - 1) / 2) * 5 * w;
    const points = rows.map((row, reel) => [
      layout.startX + reel * layout.reelGap,
      layout.startY + row * layout.rowGap + offset,
    ]);
    const trace = (g) => {
      g.moveTo(leftX, points[0][1]);
      points.forEach(([x, y]) => g.lineTo(x, y));
      g.lineTo(rightX, points[points.length - 1][1]);
      return g;
    };
    const line = new Graphics();
    trace(line).stroke({ color: LINE_SHADOW, width: 18 * w, alpha: 0.6, join: "round", cap: "round" });
    trace(line).stroke({ color, width: 10 * w, join: "round", cap: "round" });
    trace(line).stroke({ color: 0xffffff, width: 3 * w, alpha: 0.7, join: "round", cap: "round" });
    // a dot on each cell it passes through
    points.forEach(([x, y]) => line.circle(x, y, 11 * w).fill(color).stroke({ color: 0xffffff, width: 3 * w }));
    _winOverlay.addChild(line);
  });

  // in: a quick fade, then a gentle pulse while the win plays
  _winOverlay.alpha = 0;
  gsap
    .timeline()
    .to(_winOverlay, { alpha: 1, duration: 0.2 })
    .to(_winOverlay, { alpha: 0.65, duration: 0.45, yoyo: true, repeat: -1, ease: "sine.inOut" });
}

/** showWinPaylines — draws the complete paths of the server's winning line_index values. */
export function showWinPaylines(lineIndexes = []) {
  _winShown = [...new Set(lineIndexes.map((index) => Number(index) + 1))];
  drawWinLines();
}

/** clearWinPaylines — removes the winning line paths. */
export function clearWinPaylines() {
  _winShown = [];
  drawWinLines();
}

/** hidePaylinePreview — drops a shown or pinned line (a spin is starting). */
export function hidePaylinePreview() {
  setPinned(null);
  showLine(null);
}
