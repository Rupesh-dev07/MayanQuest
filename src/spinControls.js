// spinControls.js — keeps the SPIN button and the autoplay icon in step
// with the round and autoplay state (useGameStore) and the balance.
//
//   SPIN, normal play  enabled when the round is idle and the balance covers
//                      the bet; dimmed and untappable otherwise
//   SPIN, autoplay     shows STOP; a tap ends autoplay after the round in
//                      flight (dimmed once Stop has been pressed)
//   SPIN, manual spin  shows STOP while the reels move; a tap lands them at
//                      once (dimmed once pressed)
//   autoplay icon      opens the autoplay popup when idle; during autoplay
//                      it shows the rounds left (top-right) and is locked:
//                      only STOP stops autoplay
//
// What a tap does is decided by GameCanvas (onSpinPressed / openAutoPlay);
// this module only shows whether a tap is possible right now.

import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { useGameStore } from "./gameStore/useGameStore";
import { Database } from "./Database";
import { canAffordSpin } from "./autoplayController";
import { FONTS } from "./assets";

const DISABLED_TINT = 0x7a7a7a;

// Where things are in spin.png (285 x 282), in its own pixels from its centre.
// "SPIN" is painted into the artwork, so STOP is drawn to match it: same
// centre and letter height, on a solid disc over the whole green face.
const SPIN_TEXT = { x: -3.5, y: -8, capHeight: 43 };
// centred on the gold ring (fitted to the button's outline), radius just
// covers the green face without touching the gold
const SPIN_DISC = { x: -0.5, y: -4.5, radius: 108 };
const STOP_FONT = `bold %spx "${FONTS.robotoBold}", Arial, sans-serif`;

// The STOP face, drawn at spin.png's own size so a sprite with the SPIN
// button's anchor, position and scale lands exactly on it.
function stopFaceTexture(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const cx = width / 2 + SPIN_DISC.x;
  const cy = height / 2 + SPIN_DISC.y;
  const r = SPIN_DISC.radius;
  const disc = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.35, r * 0.1, cx, cy, r);
  disc.addColorStop(0, "#b5321f");
  disc.addColorStop(0.65, "#86200f");
  disc.addColorStop(1, "#5c1208");
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // size STOP so its letters are as tall as SPIN's, then centre the letters
  // themselves (not the text box) on SPIN's centre
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = STOP_FONT.replace("%s", "100");
  let m = ctx.measureText("STOP");
  const size = (100 * SPIN_TEXT.capHeight) / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
  ctx.font = STOP_FONT.replace("%s", size.toFixed(2));
  m = ctx.measureText("STOP");
  const tx = width / 2 + SPIN_TEXT.x;
  const ty = height / 2 + SPIN_TEXT.y;
  const x = tx - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
  const y = ty + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowOffsetY = 2;
  ctx.shadowBlur = 3;
  ctx.fillStyle = "#f3eccb";
  ctx.fillText("STOP", x, y);

  return Texture.from(canvas);
}

function setEnabled(sprite, enabled) {
  sprite.eventMode = enabled ? "static" : "none";
  sprite.cursor = enabled ? "pointer" : "default";
  sprite.tint = enabled ? 0xffffff : DISABLED_TINT;
}

/**
 * bindSpinControls — adds the STOP face and the autoplay counter to
 * `parent` and keeps both buttons updated. Returns an unbind function
 * (call it before the HUD is torn down).
 */
export function bindSpinControls(parent, spin, autoplayIcon) {
  // STOP face drawn over the SPIN artwork while autoplay runs, covering its
  // painted "SPIN" with STOP in the same place; it doesn't take taps, so
  // they still reach the button underneath
  const { width: artW, height: artH } = spin.texture.orig;
  const stopFace = new Sprite(stopFaceTexture(artW, artH));
  stopFace.label = "spin-stop";
  stopFace.eventMode = "none";
  stopFace.anchor.copyFrom(spin.anchor);
  stopFace.position.copyFrom(spin.position);
  stopFace.scale.copyFrom(spin.scale);
  stopFace.zIndex = spin.zIndex + 1;
  parent.addChild(stopFace);
  // pressed together with SPIN (GameCanvas press effect)
  spin.pressFollowers = [stopFace];

  // rounds-left bubble on the autoplay icon's top-right corner
  const counter = new Container();
  counter.label = "autoplay-counter";
  counter.eventMode = "none";
  const bubbleR = Math.min(autoplayIcon.width, autoplayIcon.height) * 0.2;
  counter.addChild(
    new Graphics()
      .circle(0, 0, bubbleR)
      .fill(0xb8860b)
      .stroke({ color: 0x3a2306, width: bubbleR * 0.15 }),
  );
  const counterText = new Text({
    text: "",
    style: {
      fontFamily: [FONTS.robotoBold, "Arial", "sans-serif"],
      fontSize: bubbleR * 1.05,
      fontWeight: "bold",
      fill: "#ffffff",
    },
  });
  counterText.anchor.set(0.5);
  counter.addChild(counterText);
  counter.position.set(
    autoplayIcon.x + autoplayIcon.width * 0.3,
    autoplayIcon.y - autoplayIcon.height * 0.3,
  );
  counter.zIndex = autoplayIcon.zIndex + 1;
  parent.addChild(counter);

  const apply = () => {
    if (spin.destroyed) return;
    const { roundPhase, autoplay, freeSpinMode, freeSpinAuto, quickStop } =
      useGameStore.getState();
    const idle = roundPhase === "idle";
    // a manual spin with its reels still moving: STOP lands them at once
    const manualSpinning = roundPhase === "spinning" && !autoplay.active && !freeSpinAuto;

    // free spins play by themselves: SPIN is locked while they do
    setEnabled(
      spin,
      autoplay.active
        ? !autoplay.stopping
        : manualSpinning
          ? !quickStop
          : idle && !freeSpinAuto && canAffordSpin(),
    );
    stopFace.visible = autoplay.active || manualSpinning;
    // once Stop is pressed it greys out but stays solid, so "SPIN" never
    // shows through
    const stopPressed = autoplay.active ? autoplay.stopping : quickStop;
    stopFace.tint = stopPressed ? DISABLED_TINT : 0xffffff;

    // free spins are played one by one: no autoplay; while autoplay runs
    // it is locked (only STOP stops it). Not enough balance for a spin
    // (the bet is already the lowest then, betPanel.js): no autoplay either.
    setEnabled(
      autoplayIcon,
      !autoplay.active && idle && !freeSpinMode && canAffordSpin(),
    );
    counter.visible = autoplay.active;
    counterText.text = String(autoplay.remaining);
    // three digits (200) shrink to stay inside the bubble
    counterText.scale.set(1);
    counterText.scale.set(Math.min(1, (bubbleR * 1.6) / counterText.width));
  };

  const unsubscribeStore = useGameStore.subscribe(apply);
  const unsubscribeBalance = Database.onCreditChange(apply);
  // the bet changing (- / +, the bet list) decides too whether the balance
  // covers a spin: without this, lowering the bet below the balance left
  // SPIN greyed out until something else refreshed it
  const unsubscribeBet = Database.subscribe(apply);
  apply();

  return () => {
    unsubscribeStore();
    unsubscribeBalance();
    unsubscribeBet();
  };
}
