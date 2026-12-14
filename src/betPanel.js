// betPanel.js — the BET panel (- / value / +), the WIN box and the BALANCE
// box in the HUD.
//
// BET walks through the bet steps from /init (Database.betValues): - and +
// go one step down / up, and each dims at its end. Changing the bet is only
// possible between rounds: not while a round plays, during autoplay or free
// spins. BALANCE follows Database's balance (taken off when a spin starts,
// back on if it fails, the server's figure once the round has played out).
//
// WIN shows the current round's win (GameCanvas calls setHudWin: 0 when a
// spin starts, then the running total after each win / tumble; in free spins
// the free spins' total so far).
//
// Position / scale per orientation: uiConfig.js `betPanel`, `winPanel` and
// `balancePanel`.
// Both are rebuilt with the HUD; createBetPanels returns an unbind function
// for the HUD teardown.

import { Container, Graphics, Rectangle, Sprite, Text } from "pixi.js";
import gsap from "gsap";
import { FONTS, getTexture } from "./assets.js";
import { Database } from "./Database.js";
import { useGameStore } from "./gameStore/useGameStore.js";
import { addTooltip } from "./tooltip.js";

const LABEL_STYLE = {
  fontFamily: [FONTS.robotoBold, "Arial", "sans-serif"],
  fontWeight: "bold",
  fill: "#ffffff",
};
const VALUE_STYLE = {
  fontFamily: [FONTS.robotoBold, "Arial", "sans-serif"],
  fontWeight: "bold",
  fill: "#f3cf6a",
  stroke: { color: "#2a1606", width: 4 },
};
const DIM_TINT = 0x777777;

// The bet list (design): tapping the amount opens a "BET" list above the
// panel with every bet, the current one lit; tapping one sets it. Sizes in
// the panel's own pixels (it scales with the panel).
// Styled like the reference: a brown panel with a gold frame, "BET" on top,
// the plain amounts in white, the current one on a lighter band, and a
// round close button on its top-right corner.
const BET_LIST = {
  width: 400,
  rowHeight: 70,
  maxRows: 9, // more than this scroll (wheel or drag)
  titleHeight: 96,
  gap: 16, // between the list and the panel's top edge
  fontSize: 50,
  titleSize: 56,
  radius: 18,
  fill: 0x3b2616,
  fillTop: 0x5a3c24, // the panel is lighter at the top
  border: 0xd5a24a,
  borderDark: 0x2a1708,
  rowFill: "#ffffff",
  // a bet the balance can't pay for
  unaffordableAlpha: 0.3,
  selectedBand: 0xb08a63,
  titleFill: "#f1e3c4",
  close: { radius: 34, fill: 0x7a6650, stroke: 0x2a1708, cross: "#f4ead6" },
};

// a bet in the list: just the amount (10, 0.20), no currency
function plainAmount(value) {
  const v = Number(value) || 0;
  return Number.isInteger(v) ? String(v) : v.toFixed(Database.moneyDecimals);
}

/**
 * formatMoney — 2 -> "HKD 2.00" (fiat), "HKD 2.00000000" (crypto): the
 * currency code and Database.moneyDecimals decimals, for every amount shown.
 */
export function formatMoney(value) {
  const decimals = Database.moneyDecimals;
  const amount = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number(value) || 0);
  return `${Database.currency} ${amount}`;
}

// the value text shrinks to fit its box
function fitText(text, maxWidth, baseScale = 1) {
  text.scale.set(baseScale);
  if (text.width > maxWidth) text.scale.set((baseScale * maxWidth) / text.width);
}

/**
 * The BET panel: add-remove-bg.png with add-remove.png (-) at its left end,
 * add.png (+) at its right, "BET" and the amount in the dark middle. Laid
 * out in the background's own pixels (650 x 194) and scaled as a whole.
 */
function buildBetPanel(parent, cfg) {
  const panel = new Container();
  panel.label = "bet-panel";
  panel.position.set(cfg.x, cfg.y);
  panel.scale.set(cfg.scale);
  panel.zIndex = cfg.z ?? 3;

  const bg = new Sprite(getTexture("add-remove-bg.png"));
  bg.anchor.set(0.5);

  const size = cfg.buttonScale ?? 1;
  const button = (texture, x, direction, label) => {
    const b = new Sprite(getTexture(texture));
    b.anchor.set(0.5);
    b.position.set(x, cfg.buttonY ?? 0);
    b.scale.set(size);
    b.label = label;
    b.eventMode = "static";
    b.cursor = "pointer";
    b.on("pointertap", () => {
      if (!canChangeBet()) return;
      if (Database.stepBet(direction)) {
        gsap.killTweensOf(b.scale);
        b.scale.set(size * 0.88);
        gsap.to(b.scale, { x: size, y: size, duration: 0.25, ease: "back.out(3)" });
      }
    });
    return b;
  };
  const minus = button("add-remove.png", -cfg.buttonX, -1, "bet-minus");
  const plus = button("add.png", cfg.buttonX, 1, "bet-plus");

  const label = new Text({
    text: "BET",
    style: { ...LABEL_STYLE, fontSize: cfg.labelSize },
  });
  label.anchor.set(0.5);
  label.y = cfg.labelY;
  const value = new Text({
    text: "",
    style: { ...VALUE_STYLE, fontSize: cfg.valueSize },
  });
  value.anchor.set(0.5);
  value.y = cfg.valueY;

  panel.addChild(bg, minus, plus, label, value);

  // the amount (and its label) opens the bet list
  const amountHit = new Container();
  amountHit.label = "bet-amount";
  amountHit.hitArea = new Rectangle(-170, -90, 340, 170);
  amountHit.pressEffect = false; // the list opening is the feedback
  panel.addChild(amountHit);
  const list = buildBetList(panel, bg.height / 2);

  parent.addChild(panel);
  return { panel, minus, plus, value, amountHit, list };
}

/**
 * buildBetList — the BET list over `panel` (closed at first). Returns
 * { open(), close(), toggle(), refresh(), isOpen() }.
 */
function buildBetList(panel, panelHalfHeight) {
  const L = BET_LIST;
  let root = null;
  let offset = 0; // first row shown, when the list scrolls

  const close = () => {
    root?.destroy({ children: true });
    root = null;
  };

  const open = () => {
    close();
    const values = Database.betValues ?? [];
    if (!values.length) return;
    const rows = Math.min(values.length, L.maxRows);
    const height = L.titleHeight + rows * L.rowHeight + 20;
    const bottom = -panelHalfHeight - L.gap;
    const top = bottom - height;

    root = new Container();
    root.label = "bet-list";
    root.zIndex = 50;

    // a tap anywhere outside the list closes it
    const outside = new Graphics().rect(-6000, -6000, 12000, 12000).fill({ color: 0x000000, alpha: 0.001 });
    outside.eventMode = "static";
    outside.on("pointertap", close);
    root.addChild(outside);

    // the panel: dark outline, gold frame, brown inside lighter at the top
    const box = new Graphics()
      .roundRect(-L.width / 2 - 6, top - 6, L.width + 12, height + 12, L.radius + 6)
      .fill(L.borderDark)
      .roundRect(-L.width / 2, top, L.width, height, L.radius)
      .fill(L.border)
      .roundRect(-L.width / 2 + 8, top + 8, L.width - 16, height - 16, L.radius - 6)
      .fill(L.fill)
      .roundRect(-L.width / 2 + 8, top + 8, L.width - 16, L.titleHeight, L.radius - 6)
      .fill({ color: L.fillTop, alpha: 0.6 });
    box.eventMode = "static"; // taps on the box don't fall through to `outside`
    root.addChild(box);

    // round close button on the top-right corner
    const closeButton = new Container();
    closeButton.position.set(L.width / 2 - 4, top + 4);
    closeButton.addChild(
      new Graphics()
        .circle(0, 0, L.close.radius)
        .fill(L.close.fill)
        .stroke({ color: L.close.stroke, width: 5 }),
    );
    const cross = new Text({
      text: "\u2715",
      style: { ...LABEL_STYLE, fontSize: L.close.radius * 1.15, fill: L.close.cross },
    });
    cross.anchor.set(0.5);
    closeButton.addChild(cross);
    closeButton.eventMode = "static";
    closeButton.cursor = "pointer";
    closeButton.on("pointertap", close);

    const title = new Text({
      text: "BET",
      style: { ...LABEL_STYLE, fontSize: L.titleSize, fill: L.titleFill },
    });
    title.anchor.set(0.5);
    title.position.set(0, top + L.titleHeight / 2 + 4);
    root.addChild(title);

    // rows, clipped to the list window
    const rowsTop = top + L.titleHeight;
    const rowsLayer = new Container();
    const clip = new Graphics().rect(-L.width / 2, rowsTop, L.width, rows * L.rowHeight).fill(0xffffff);
    rowsLayer.mask = clip;
    root.addChild(rowsLayer, clip);

    const maxOffset = values.length - rows;
    // start with the current bet in view
    offset = Math.max(0, Math.min(maxOffset, Database.betIndex - Math.floor(rows / 2)));
    const drawRows = () => {
      rowsLayer.removeChildren().forEach((c) => c.destroy());
      for (let i = 0; i < rows; i++) {
        const index = offset + i;
        const y = rowsTop + i * L.rowHeight;
        if (index === Database.betIndex) {
          rowsLayer.addChild(
            new Graphics()
              .rect(-L.width / 2 + 8, y + 6, L.width - 16, L.rowHeight - 12)
              .fill({ color: L.selectedBand, alpha: 0.55 }),
          );
        }
        const label = new Text({
          text: plainAmount(values[index]),
          style: { ...LABEL_STYLE, fontSize: L.fontSize, fill: L.rowFill },
        });
        label.anchor.set(0.5);
        label.position.set(0, y + L.rowHeight / 2);
        fitText(label, L.width - 40);
        // more than the balance can pay: shown faded, can't be picked
        if (!canAffordBet(values[index])) label.alpha = L.unaffordableAlpha;
        rowsLayer.addChild(label);
      }
    };
    drawRows();

    // taps pick a row; drags and the wheel scroll a long list
    const hit = new Container();
    hit.hitArea = new Rectangle(-L.width / 2, rowsTop, L.width, rows * L.rowHeight);
    hit.eventMode = "static";
    hit.cursor = "pointer";
    hit.pressEffect = false;
    let downY = null;
    let downOffset = 0;
    let dragged = false;
    const rowAt = (e) => {
      const local = hit.toLocal(e.global);
      return offset + Math.floor((local.y - rowsTop) / L.rowHeight);
    };
    hit.on("pointerdown", (e) => {
      downY = hit.toLocal(e.global).y;
      downOffset = offset;
      dragged = false;
    });
    hit.on("globalpointermove", (e) => {
      if (downY === null || maxOffset <= 0) return;
      const dy = hit.toLocal(e.global).y - downY;
      if (Math.abs(dy) > 12) dragged = true;
      const next = Math.max(0, Math.min(maxOffset, downOffset - Math.round(dy / L.rowHeight)));
      if (next !== offset) {
        offset = next;
        drawRows();
      }
    });
    const release = () => {
      downY = null;
    };
    hit.on("pointerupoutside", release);
    hit.on("pointertap", (e) => {
      const wasDrag = dragged;
      release();
      if (wasDrag) return;
      const index = rowAt(e);
      if (index < 0 || index >= values.length || !canChangeBet()) return;
      if (!canAffordBet(values[index])) return; // faded: not enough balance
      Database.setTotalBet(values[index]);
      close();
    });
    hit.on("wheel", (e) => {
      if (maxOffset <= 0) return;
      offset = Math.max(0, Math.min(maxOffset, offset + Math.sign(e.deltaY)));
      drawRows();
    });
    root.addChild(hit);
    root.addChild(closeButton);
    root.redraw = drawRows;
    panel.addChild(root);
  };

  return {
    open,
    close,
    toggle: () => (root ? close() : open()),
    refresh: () => root?.redraw?.(),
    isOpen: () => Boolean(root),
  };
}

// the WIN box's amount; kept here so a HUD rebuilt mid-round shows it too
let _hudWin = 0;
const _winListeners = new Set();

/** setHudWin — the amount the WIN box shows. */
export function setHudWin(amount) {
  _hudWin = Number(amount) || 0;
  _winListeners.forEach((listener) => listener());
}

/** The BALANCE / WIN box: a dark rounded box with its label and the amount. */
function buildBalancePanel(parent, cfg, title = "BALANCE", name = "balance-panel") {
  const panel = new Container();
  panel.label = name;
  panel.position.set(cfg.x, cfg.y);
  panel.zIndex = cfg.z ?? 3;

  const box = new Graphics()
    .roundRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, cfg.radius)
    .fill({ color: 0x3a2516, alpha: 0.92 })
    .stroke({ color: 0x1c0f06, width: 3, alpha: 0.8 });
  const label = new Text({
    text: title,
    style: { ...LABEL_STYLE, fontSize: cfg.labelSize },
  });
  label.anchor.set(0.5);
  label.y = cfg.labelY;
  const value = new Text({
    text: "",
    style: { ...LABEL_STYLE, fontSize: cfg.valueSize },
  });
  value.anchor.set(0.5);
  value.y = cfg.valueY;

  panel.addChild(box, label, value);
  parent.addChild(panel);
  return { panel, value, maxWidth: cfg.width * 0.9 };
}

// Can the balance pay for a round at this bet? While the balance isn't
// known yet (/init on its way) every bet counts as affordable.
export function canAffordBet(value) {
  if (!Database.balanceKnown) return true;
  return Number(value) <= (Number(Database.balance) || 0) + 1e-9;
}

// the highest bet step the balance can pay for, or null if none
function highestAffordableBet() {
  const values = Database.betValues ?? [];
  for (let i = values.length - 1; i >= 0; i--) if (canAffordBet(values[i])) return values[i];
  return null;
}

// the bet can change only between rounds of the base game
function canChangeBet() {
  const { roundPhase, autoplay, freeSpinMode } = useGameStore.getState();
  // a round carried over from /init plays at its own bet
  return roundPhase === "idle" && !autoplay.active && !freeSpinMode && !Database.openRound;
}

function setButtonEnabled(button, enabled) {
  if (button.destroyed) return;
  button.eventMode = enabled ? "static" : "none";
  button.cursor = enabled ? "pointer" : "default";
  button.tint = enabled ? 0xffffff : DIM_TINT;
}

/**
 * createBetPanels — builds BET and BALANCE into `parent` (the HUD) from
 * `config` (uiConfig for this orientation). Returns an unbind function.
 */
export function createBetPanels(parent, config) {
  const bet = config.betPanel ? buildBetPanel(parent, config.betPanel) : null;
  const balance = config.balancePanel
    ? buildBalancePanel(parent, config.balancePanel)
    : null;
  const win = config.winPanel
    ? buildBalancePanel(parent, config.winPanel, "WIN", "win-panel")
    : null;
  const applyWin = () => {
    if (!win || win.panel.destroyed) return;
    win.value.text = formatMoney(_hudWin);
    fitText(win.value, win.maxWidth);
  };
  _winListeners.add(applyWin);

  const applyBet = () => {
    if (!bet || bet.panel.destroyed) return;
    bet.value.text = formatMoney(Database.totalBet);
    fitText(bet.value, config.betPanel.valueMaxWidth);
    const open = canChangeBet() && Database.betValues.length > 0;
    // Not enough balance for the bet, between rounds (never during a round,
    // autoplay or free spins, which keep their bet): it steps down to the
    // highest bet the balance can pay for. Autoplay stops by itself when it
    // can't pay for the next round (autoplayController), and then this runs.
    if (open && !canAffordBet(Database.totalBet)) {
      const lower = highestAffordableBet();
      if (lower !== null && lower !== Database.totalBet) {
        Database.setTotalBet(lower); // notifies: applyBet runs again
        return;
      }
    }
    // the balance can't pay for even the smallest bet: the whole panel
    // (- / + and the amount's list) is disabled, as SPIN is
    const noBetAffordable = open && highestAffordableBet() === null;
    bet.panel.tint = noBetAffordable ? DIM_TINT : 0xffffff; // greyed as a whole
    if (noBetAffordable) {
      // the bet goes to the lowest step (SPIN and autoplay stay off: the
      // balance can't pay even that)
      const lowest = Database.betValues[0];
      if (Database.totalBet !== lowest) {
        Database.setTotalBet(lowest); // notifies: applyBet runs again
        return;
      }
      setButtonEnabled(bet.minus, false);
      setButtonEnabled(bet.plus, false);
      setButtonEnabled(bet.amountHit, false);
      bet.list.close();
      return;
    }
    const next = Database.betValues[Database.betIndex + 1];
    setButtonEnabled(bet.minus, open && Database.betIndex > 0);
    setButtonEnabled(
      bet.plus,
      open && Database.betIndex < Database.betValues.length - 1 && canAffordBet(next),
    );
    // the amount opens the bet list only while the bet can change; a round
    // starting closes it
    setButtonEnabled(bet.amountHit, open);
    bet.amountHit.tint = 0xffffff;
    if (!open) bet.list.close();
    else bet.list.refresh(); // - / + moved the lit row
  };
  if (bet) {
    bet.amountHit.on("pointertap", () => bet.list.toggle());
    // QA #50: what the BET amount and its - / + do
    addTooltip(parent, bet.amountHit, "SELECT BET", { placeOver: bet.panel });
    addTooltip(parent, bet.minus, "DECREASE BET");
    addTooltip(parent, bet.plus, "INCREASE BET");
  }

  let shown = null;
  let countUp = null; // the running count-up tween
  const applyBalance = (animate = true) => {
    if (!balance || balance.panel.destroyed) return;
    const target = Database.balanceKnown ? Number(Database.balance) || 0 : null;
    if (target === null) {
      balance.value.text = "--";
      return;
    }
    countUp?.kill();
    countUp = null;
    const from = shown ?? target;
    const counter = { v: from };
    const draw = () => {
      shown = counter.v;
      balance.value.text = formatMoney(counter.v);
      fitText(balance.value, balance.maxWidth);
    };
    // a win counts up, a bet taken off is instant
    if (animate && target > from) {
      countUp = gsap.to(counter, {
        v: target,
        duration: Math.min(1.2, 0.4 + (target - from) / Math.max(1, target) * 4),
        ease: "power1.out",
        onUpdate: draw,
        onComplete: draw,
      });
    } else {
      counter.v = target;
      draw();
    }
  };

  const unsubBet = Database.subscribe(applyBet);
  const unsubBalance = Database.onCreditChange(() => {
    applyBalance(true);
    applyBet(); // what the balance can pay for changed
  });
  // round phase / autoplay / free spins open and close the - / + buttons
  let last = null;
  const unsubStore = useGameStore.subscribe((state) => {
    const key = `${state.roundPhase}|${state.autoplay.active}|${state.freeSpinMode}`;
    if (key === last) return;
    last = key;
    applyBet();
  });
  // /init may still be on its way: refresh once it has answered
  Promise.resolve(Database.gameStartPromise).finally(() => {
    applyBet();
    applyBalance(false);
    applyWin(); // the currency is known once /init has answered
  });
  applyBet();
  applyBalance(false);
  applyWin();

  return () => {
    _winListeners.delete(applyWin);
    unsubBet();
    unsubBalance();
    unsubStore();
    countUp?.kill();
  };
}
