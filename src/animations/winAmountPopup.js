// winAmountPopup.js — the amount a win paid, shown over the middle of the
// board while its lines play: it rises from below the board into the
// centre, holds, then fades.
//
//   await showWinAmount(parent, 7.5, centre, holdSeconds);

import { Container, Text } from "pixi.js";
import gsap from "gsap";
import { FONTS } from "../assets.js";
import { formatMoney } from "../betPanel.js";
import { speedTimeScale } from "../gameSpeed.js";

const RISE_FROM_PX = 320; // starts this far below the centre
const RISE_SECONDS = 0.45;
const FADE_SECONDS = 0.3;
const MIN_HOLD_SECONDS = 0.6;
const Z_INDEX = 8; // above the board (5), payline preview (6), counter (7)

const MAX_WIDTH_PX = 1040; // the amount stays inside the board in both orientations

// the scale that fits `text` into MAX_WIDTH_PX: 1 when there is room
const fitScale = (text) => Math.min(1, MAX_WIDTH_PX / text.width);

/**
 * showTotalWin — the round's total once all its line wins have played:
 * "TOTAL WIN" over the amount, popping in over `centre`, held
 * `holdSeconds`, then fading. Resolves once it is gone.
 */
export function showTotalWin(parent, amount, centre, holdSeconds = 1.6) {
  if (!parent || parent.destroyed || !(Number(amount) > 0)) {
    return Promise.resolve();
  }
  const box = new Container();
  box.label = "total-win";
  box.eventMode = "none";
  box.zIndex = Z_INDEX;
  box.position.set(centre.x, centre.y);

  const title = new Text({
    text: "TOTAL WIN",
    style: {
      fontFamily: [FONTS.palatino, "Georgia", "serif"],
      fontSize: 70,
      fontWeight: "bold",
      fill: 0xffffff,
      stroke: { color: 0x3a1b00, width: 10 },
      dropShadow: { color: 0x000000, alpha: 0.55, blur: 8, distance: 5 },
    },
  });
  title.anchor.set(0.5);
  title.y = -85;
  const value = new Text({
    text: formatMoney(amount),
    style: {
      fontFamily: [FONTS.palatino, "Georgia", "serif"],
      fontSize: 150,
      fontWeight: "bold",
      fill: 0xffd75a,
      stroke: { color: 0x5a2c00, width: 12 },
      dropShadow: { color: 0x000000, alpha: 0.55, blur: 10, distance: 6 },
    },
  });
  value.anchor.set(0.5);
  value.y = 30;
  const valueFit = fitScale(value);
  value.scale.set(valueFit);
  box.addChild(title, value);
  box.alpha = 0;
  box.scale.set(0.4);
  parent.addChild(box);

  return new Promise((resolve) => {
    const tl = gsap.timeline({
      onComplete: () => {
        box.destroy({ children: true });
        resolve();
      },
    });
    tl.to(box, { alpha: 1, duration: 0.25 }, 0)
      .to(box.scale, { x: 1, y: 1, duration: 0.5, ease: "back.out(2)" }, 0)
      .to(value.scale, { x: valueFit * 1.08, y: valueFit * 1.08, duration: holdSeconds / 2, yoyo: true, repeat: 1, ease: "sine.inOut" }, 0.5)
      .to(box, { alpha: 0, duration: FADE_SECONDS, ease: "power1.in" }, 0.5 + holdSeconds);
    tl.timeScale(speedTimeScale());
  });
}

/**
 * showWinAmount — rises `amount` into `centre` ({ x, y } in `parent`),
 * keeps it there `holdSeconds` (the win presentation's length, at normal
 * speed), then fades it. Resolves once it is gone. Nothing for amount <= 0.
 */
export function showWinAmount(parent, amount, centre, holdSeconds = 0) {
  if (!parent || parent.destroyed || !(Number(amount) > 0)) {
    return Promise.resolve();
  }
  const text = new Text({
    text: formatMoney(amount),
    style: {
      fontFamily: [FONTS.palatino, "Georgia", "serif"],
      fontSize: 140,
      fontWeight: "bold",
      fill: 0xffd75a,
      stroke: { color: 0x5a2c00, width: 12 },
      dropShadow: { color: 0x000000, alpha: 0.55, blur: 10, distance: 6 },
    },
  });
  text.label = "win-amount";
  text.anchor.set(0.5);
  text.eventMode = "none";
  text.zIndex = Z_INDEX;
  text.position.set(centre.x, centre.y + RISE_FROM_PX);
  text.alpha = 0;
  const fit = fitScale(text);
  text.scale.set(fit * 0.6);
  parent.addChild(text);

  const hold = Math.max(MIN_HOLD_SECONDS, holdSeconds - RISE_SECONDS - FADE_SECONDS);
  return new Promise((resolve) => {
    const tl = gsap.timeline({
      onComplete: () => {
        text.destroy();
        resolve();
      },
    });
    tl.to(text, { y: centre.y, alpha: 1, duration: RISE_SECONDS, ease: "power3.out" }, 0)
      .to(text.scale, { x: fit, y: fit, duration: RISE_SECONDS, ease: "back.out(1.8)" }, 0)
      // a small pulse while it sits in the centre
      .to(text.scale, { x: fit * 1.08, y: fit * 1.08, duration: hold / 2, yoyo: true, repeat: 1, ease: "sine.inOut" }, RISE_SECONDS)
      .to(text, { alpha: 0, duration: FADE_SECONDS, ease: "power1.in" }, RISE_SECONDS + hold);
    tl.timeScale(speedTimeScale());
  });
}
