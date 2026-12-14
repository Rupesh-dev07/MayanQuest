// uiTexture.js
import { Assets, Container, Rectangle, Sprite, Texture } from "pixi.js";
import { addSprite } from "./helper/addSprite";
import { UI_CONFIG } from "./uiConfig";
import { addText } from "./helper/addText";
import { createMultiplierPanel } from "./multiplierPanel";
import { createPaylineBadges } from "./paylineBadges";
import { createBetPanels } from "./betPanel";
import { isFreeSpinCounterShown } from "./freeSpinCounter";
import { bindSpinControls } from "./spinControls";
import { bindSpinArrows } from "./animations/spinButtonArrows.js";
import { bindSpeedDial } from "./speedDial";
import { addTooltip } from "./tooltip";
import { getSpinSpeed } from "./gameSpeed";
import { GAME_CONFIG } from "./config/gameConfig";
import { getAutoSheet } from "./assetsHandler/assetsManger";
import { useGameStore } from "./gameStore/useGameStore";
import { useEffect } from "react";

let sheet = null;
// Keep track of the UI container so we can clear & rebuild it on orientation change
let _uiContainer = null;
// stops the SPIN / autoplay state updates of the HUD being torn down
let _unbindSpinControls = null;
// stops the SPIN button's turning arrows of the HUD being torn down
let _unbindSpinArrows = null;
// stops the speed dial's updates of the HUD being torn down
let _unbindSpeedDial = null;
// stops the BET / BALANCE panels' updates of the HUD being torn down
let _unbindBetPanels = null;
// the board frame (in the main scene, under the symbols); rebuilt with the HUD
let _boardFrame = null;
// main scene layers: background < board frame 4 < board (symbols) 5
const BOARD_FRAME_Z = 4;

// slot-outer.png is a stone base under the reels, two carved pillars at
// its ends joined by a thin top line, and a dark brown panel filling the
// middle (rgb ~40,15,12 at ~75% alpha). The background already has its own
// pillars, so only the base is kept: a copy of the frame is made with the
// panel, the pillars and the top line cleared. Made once and reused across
// HUD rebuilds.
//
// Where the pillars are, in the frame's region of the sheet AS STORED
// (TexturePacker rotated it: 1021 x 1886 there, frame x runs along sheet y
// and frame y along sheet x, the base at small sheet x). The base's top
// edge is sheet x ~180 along its length; its two raised end corners lie
// outside y 150..1810 and are kept. Everything above the base inside that
// band (pillars, capitals, top line) is cleared.
const FRAME_STORED_SIZE = { width: 1021, height: 1886 };
const FRAME_ABOVE_BASE = { minX: 182, minY: 150, maxY: 1810 };
let _framePanelless = null;
function frameWithoutPanel(texture) {
  if (_framePanelless) return _framePanelless;
  const image = texture?.source?.resource;
  if (!image) return texture;
  try {
    // the frame's region of the sheet as stored (it may be rotated there;
    // the new texture keeps the same frame / orig / rotate, so it draws the same)
    const { x, y, width, height } = texture.frame;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height);
    const d = pixels.data;
    // only cut the pillars out of the sheet layout they were measured in
    const knownLayout =
      width === FRAME_STORED_SIZE.width && height === FRAME_STORED_SIZE.height;
    const { minX, minY, maxY } = FRAME_ABOVE_BASE;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      const px = (i / 4) % width;
      const py = Math.floor(i / 4 / width);
      if (knownLayout && px >= minX && py >= minY && py <= maxY) {
        d[i + 3] = 0; // pillars / top line
      } else if (
        a >= 170 &&
        a <= 212 &&
        Math.abs(d[i] - 40) < 14 &&
        Math.abs(d[i + 1] - 15) < 14 &&
        Math.abs(d[i + 2] - 12) < 14
      ) {
        d[i + 3] = 0;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    _framePanelless = new Texture({
      source: Texture.from(canvas).source,
      frame: new Rectangle(0, 0, width, height),
      orig: texture.orig,
      trim: texture.trim,
      rotate: texture.rotate,
      label: "slot-outer-base-only",
    });
    return _framePanelless;
  } catch (err) {
    console.warn("board frame: could not cut it down to the base", err);
    return texture;
  }
}

/**
 * loadTexture(gameContainer, isLandscape)
 *
 * Called on init AND every time orientation changes.
 * Clears the previous UI sprites, then rebuilds them
 * using the correct landscape / portrait config so positions
 * are always correct at runtime without needing a page reload.
 */
export async function loadTexture(
  gameContainer,
  isLandscape,
  openAutoPlay,
  openSetting,
  openInfo,
  handleSpin,
  openPaytable,
) {
  // if (!gameContainer || typeof gameContainer.addChild !== "function") {
  //   console.error("Invalid gameContainer", gameContainer);
  //   return;
  // }

  const { credit_point } = useGameStore.getState();
  const sheet = await getAutoSheet();
  const config = isLandscape ? UI_CONFIG.landscape : UI_CONFIG.portrait;

  // const blackBgImage = await Assets.loadBundle("commonImages");

  // const blackBgTexture = blackBgImage.blackBg;
  // ── Tear down old UI ──────────────────────────────────────────────────
  if (_uiContainer && _uiContainer.parent) {
    _uiContainer.parent.removeChild(_uiContainer);
    _unbindSpinControls?.();
    _unbindSpinControls = null;
    _unbindSpinArrows?.();
    _unbindSpinArrows = null;
    _unbindSpeedDial?.();
    _unbindSpeedDial = null;
    _unbindBetPanels?.();
    _unbindBetPanels = null;
    _uiContainer.destroy({ children: true });
    _uiContainer = null;
  }
  const totalBet = useGameStore.getState().getTotalBet();
  const coinValueTotal = useGameStore.getState().getCoinValue();
  // ── Build fresh UI container ──────────────────────────────────────────
  const uiContainer = new Container();
  uiContainer.label = "ui-container";
  uiContainer.sortableChildren = true;
  // main scene layers: board 5 < Gonzo 5.5 < free spin layers < UI 9.5 <
  // popups (10+). The spin buttons and the rest of the HUD stay on top of
  // Gonzo and the symbols.
  uiContainer.zIndex = 9.5;

  //functions

  const updateBetMax = () => {
    betMaxText.text = useGameStore.getState().getTotalBet().toString();
  };

  //Text for All Sprite
  // const stoneBtnText = addText(
  //   uiContainer,
  //   config.stoneBtn.text.value,
  //   config.stoneBtn.x + config.stoneBtn.text.x,
  //   config.stoneBtn.y + config.stoneBtn.text.y,
  //   5,
  //   {
  //     fontSize: config.stoneBtn.text.fontSize,
  //     anchor: 0.5,
  //     fill: config.stoneBtn.text.fill,
  //     stroke: "#0c0b0b",
  //     strokeThickness: 3,
  //   },
  // );
  // const paytableBtn = addText(
  //   uiContainer,
  //   config.paytableBtn.text.value,
  //   config.paytableBtn.x + config.paytableBtn.text.x,
  //   config.paytableBtn.y + config.paytableBtn.text.y,
  //   5,
  //   {
  //     fontSize: config.paytableBtn.text.fontSize,
  //     fill: config.paytableBtn.text.fill,
  //     anchor: 0.5,
  //   },
  // );

  // stoneBtnText.zIndex = 10;

  // const spinText = addText(
  //   uiContainer,
  //   config.spin.text.value,
  //   config.spin.x + config.spin.text.x,
  //   config.spin.y + config.spin.text.y,
  //   5,
  //   {
  //     fontSize: config.spin.text.fontSize,
  //     fill: config.spin.text.fill,
  //     anchor: 0.5,
  //   },
  // );
  // spinText.zIndex = 10;
  // const betMax = addText(
  //   uiContainer,
  //   config.betMax.text.value,
  //   config.betMax.x + config.betMax.text.x,
  //   config.betMax.y + config.betMax.text.y,
  //   5,
  //   {
  //     fontSize: config.betMax.text.fontSize,
  //     fill: config.betMax.text.fill,
  //     anchor: 0.5,
  //   },
  // );

  // const bet = addText(
  //   uiContainer,
  //   config.bet.value,
  //   config.bet.x,
  //   config.bet.y,
  //   5,
  //   {
  //     fontSize: config.bet.fontSize,
  //     fill: config.bet.fill,
  //     anchor: 0.5,
  //   },
  // );

  // const balnceText = addText(
  //   uiContainer,
  //   `${config.balanceText.value} ${credit_point}`,
  //   config.balanceText.x,
  //   config.balanceText.y,
  //   5,
  //   {
  //     fontSize: config.balanceText.fontSize,
  //     fill: config.balanceText.fill,
  //     anchor: 0.5,
  //   },
  // );

  // const bet2Text = addText(
  //   uiContainer,
  //   `${useGameStore.getState().getBet().toString()}`,
  //   config.bet2Text.x,
  //   config.bet2Text.y,
  //   5,
  //   {
  //     fontSize: config.bet2Text.fontSize,
  //     fill: config.bet2Text.fill,
  //     anchor: 0.5,
  //   },
  // );

  // const bet2TextNew = addText(
  //   uiContainer,
  //   config.bet2TextNew.value,
  //   config.bet2TextNew.x,
  //   config.bet2TextNew.y,
  //   5,
  //   {
  //     fontSize: config.bet2TextNew.fontSize,
  //     fill: config.bet2TextNew.fill,
  //     anchor: 0.5,
  //   },
  // );
  // const autoplayText = addText(
  //   uiContainer,
  //   config.autoplay.text.value,
  //   config.autoplay.x + config.autoplay.text.x,
  //   config.autoplay.y + config.autoplay.text.y,
  //   5,
  //   {
  //     fontSize: config.autoplay.text.fontSize,
  //     fill: config.autoplay.text.fill,
  //     anchor: 0.5,
  //   },
  // );

  // const coinBox = addText(
  //   uiContainer,
  //   useGameStore.getState().getCoins1Value().toString(),
  //   config.coinBox.x + config.coinBox.text.x,
  //   config.coinBox.y + config.coinBox.text.y,
  //   5,
  //   {
  //     fontSize: config.coinBox.text.fontSize,
  //     fill: config.coinBox.text.fill,
  //     anchor: 0.5,
  //   },
  // );
  // const betMaxText = addText(
  //   uiContainer,
  //   useGameStore.getState().getTotalBet().toString(),
  //   config.coinBox2.text.x,
  //   config.coinBox2.y,
  //   1000,
  //   {
  //     fontSize: config.coinBox2.text.fontSize,
  //     fill: "#aa9b47",
  //     anchor: 0.5,
  //     stroke: "#0c0b0b",
  //     strokeThickness: 3,
  //   },
  // );

  // betMaxText.zIndex = 20;

  // const coinValue = addText(
  //   uiContainer,
  //   `COIN VALUE`,
  //   config.coinValue.x + config.coinValue.text.x,
  //   config.coinValue.y + config.coinValue.text.y,
  //   5,
  //   {
  //     fontSize: config.coinValue.text.fontSize,
  //     fill: config.coinValue.text.fill,
  //     anchor: 0.5,
  //   },
  // );
  // const coinValueText = addText(
  //   uiContainer,
  //   useGameStore.getState().getCoinValue().toString(),
  //   config.coinValueText.x,
  //   config.coinValueText.y,
  //   1000,
  //   {
  //     fontSize: config.coinValueText.fontSize,
  //     fill: "#aa9b47",
  //     anchor: 0.5,
  //     stroke: "#0c0b0b",
  //     strokeThickness: 3,
  //   },
  // );
  // const lines = addText(
  //   uiContainer,
  //   config.lines.text.value,
  //   config.lines.x + config.lines.text.x,
  //   config.lines.y + config.lines.text.y,
  //   5,
  //   {
  //     fontSize: config.lines.text.fontSize,
  //     fill: config.lines.text.fill,
  //     anchor: 0.5,
  //   },
  // );
  // const coins = addText(
  //   uiContainer,
  //   config.coins.text.value,
  //   config.coins.x + config.coins.text.x,
  //   config.coins.y + config.coins.text.y,
  //   5,
  //   {
  //     fontSize: config.coins.text.fontSize,
  //     fill: config.coins.text.fill,
  //     anchor: 0.5,
  //   },
  // );

  // Board frame, cut down to its stone base (frameWithoutPanel).
  // In the main scene under the board container (5), not in this HUD
  // (9.5), so symbols draw over the frame. It lives outside the HUD, so the
  // previous build's frame is removed here.
  _boardFrame?.destroy();
  _boardFrame = addSprite(
    gameContainer,
    frameWithoutPanel(sheet.textures[config.board.texture]),
    config.board.x,
    config.board.y,
    BOARD_FRAME_Z,
    config.board.anchor ?? 0.5,
    config.board.scale ?? 1,
  );
  _boardFrame.label = "board-frame";
  // the teal panels either side of the spin button (speed dial + autoplay);
  // labelled so GameCanvas can hide them with the spin button
  const spinBase = [];
  spinBase.push(
    addSprite(
      uiContainer,
      sheet.textures[config.turbo.texture],
      config.turbo.x,
      config.turbo.y,
      config.turbo.z ?? 1,
      config.turbo.anchor ?? 0.5,
      config.turbo.scale ?? 1,
    ),
  );
  spinBase.push(
    addSprite(
      uiContainer,
      sheet.textures[config.speedbtn.texture],
      config.speedbtn.x,
      config.speedbtn.y,
      config.speedbtn.z ?? 1,
      config.speedbtn.anchor ?? 0.5,
      config.speedbtn.scale ?? 1,
    ),
  );
  spinBase.push(
    addSprite(
      uiContainer,
      sheet.textures[config.speedleft.texture],
      config.speedleft.x,
      config.speedleft.y,
      config.speedleft.z ?? 1,
      config.speedleft.anchor ?? 0.5,
      config.speedleft.scale ?? 1,
    ),
  );
  spinBase.push(
    addSprite(
      uiContainer,
      sheet.textures[config.speedRight.texture],
      config.speedRight.x,
      config.speedRight.y,
      config.speedRight.z ?? 1,
      config.speedRight.anchor ?? 0.5,
      config.speedRight.scale ?? 1,
    ),
  );
  spinBase.push(
    addSprite(
      uiContainer,
      sheet.textures[config.speedUper.texture],
      config.speedUper.x,
      config.speedUper.y,
      config.speedUper.z ?? 1,
      config.speedUper.anchor ?? 0.5,
      config.speedUper.scale ?? 1,
    ),
  );
  // the speed dial: tap to change spin speed, shows the current one
  const [dialBase, dialNeedle, dialLeft, dialRight, dialTop] = spinBase;
  _unbindSpeedDial = bindSpeedDial({
    base: dialBase,
    needle: dialNeedle,
    left: dialLeft,
    top: dialTop,
    right: dialRight,
  });
  // QA #49: what the dial is and the speed it is on (read on show)
  const SPEED_NAMES = { regular: "REGULAR", quick: "QUICK", superQuick: "SUPER QUICK" };
  addTooltip(uiContainer, dialBase, () => `SPIN SPEED: ${SPEED_NAMES[getSpinSpeed()] ?? "REGULAR"}`);

  // addSprite(
  //   uiContainer,
  //   sheet.textures[config.footerStone.texture],
  //   config.footerStone.x,
  //   config.footerStone.y,
  //   config.footerStone.z ?? 1,
  //   config.footerStone.anchor ?? 0.5,
  //   config.footerStone.scale ?? 1,
  // );
  // addSprite(
  //   uiContainer,
  //   sheet.textures[config.stoneBtn.texture],
  //   config.stoneBtn.x,
  //   config.stoneBtn.y,
  //   config.stoneBtn.z ?? 1,
  //   config.stoneBtn.anchor ?? 0.5,
  //   config.stoneBtn.scale ?? 1,
  // );
  // const paytableBtnClick = addSprite(
  //   uiContainer,
  //   sheet.textures[config.paytableBtn.texture],
  //   config.paytableBtn.x,
  //   config.paytableBtn.y,
  //   config.paytableBtn.z ?? 1,
  //   config.paytableBtn.anchor ?? 0.5,
  //   config.paytableBtn.scale ?? 1,
  // );

  // paytableBtnClick.eventMode = "static";
  // paytableBtnClick.cursor = "pointer";

  // paytableBtnClick.on("pointertap", () => {
  //   console.log("betCoins clicked");
  //   openPaytable();
  // });
  // addSprite(
  //   uiContainer,
  //   sheet.textures[config.coinBox.texture],
  //   config.coinBox.x,
  //   config.coinBox.y,
  //   config.coinBox.z ?? 1,
  //   config.coinBox.anchor ?? 0.5,
  //   config.coinBox.scale ?? 1,
  // );
  // let betCoins = addSprite(
  //   uiContainer,
  //   sheet.textures[config.coinValue.texture],
  //   config.coinValue.x,
  //   config.coinValue.y,
  //   config.coinValue.z ?? 1,
  //   config.coinValue.anchor ?? 0.5,
  //   config.coinValue.scale ?? 1,
  // );

  // betCoins.eventMode = "static";
  // betCoins.cursor = "pointer";

  // betCoins.on("pointertap", () => {
  //   console.log("betCoins clicked");
  // });

  // const minusIcon = addSprite(
  //   uiContainer,
  //   sheet.textures[config.minusIcon.texture],
  //   config.minusIcon.x,
  //   config.minusIcon.y,
  //   config.minusIcon.z ?? 1,
  //   config.minusIcon.anchor ?? 0.5,
  //   config.minusIcon.scale ?? 1,
  // );

  // minusIcon.eventMode = "static";
  // minusIcon.cursor = "pointer";
  // minusIcon.alpha = 0.5;

  // // Initial state
  // if (useGameStore.getState().getValue("coinValue") <= 0.04) {
  //   minusIcon.alpha = 0.5;
  // }

  // minusIcon.on("pointertap", () => {
  //   const store = useGameStore.getState();

  //   const value = store.getValue("coinValue");

  //   // Enable plus button whenever we decrement
  //   plusIcon.alpha = 1;

  //   if (value <= 0.01) return;

  //   store.decrementCoinValue();
  //   coinBox.text = store.getCoins1Value().toString();
  //   bet2Text.text = store.getBet().toString(); // <-- Update bet text

  //   coinValueText.text = store.getCoinValue().toString();

  //   if (store.getValue("coinValue") <= 0.01) {
  //     minusIcon.alpha = 0.5;
  //   }
  // });
  // const plusIcon = addSprite(
  //   uiContainer,
  //   sheet.textures[config.plusIcon.texture],
  //   config.plusIcon.x,
  //   config.plusIcon.y,
  //   config.plusIcon.z ?? 1,
  //   config.plusIcon.anchor ?? 0.5,
  //   config.plusIcon.scale ?? 1,
  // );
  // plusIcon.eventMode = "static";
  // plusIcon.cursor = "pointer";

  // plusIcon.on("pointertap", () => {
  //   const store = useGameStore.getState();

  //   const value = store.getValue("coinValue");

  //   minusIcon.alpha = 1;

  //   if (value >= 2) return;
  //   store.incrementCoinValue();

  //   coinBox.text = store.getCoins1Value().toString();
  //   coinValueText.text = store.getCoinValue().toString();
  //   bet2Text.text = store.getBet().toString(); // <-- Update bet text

  //   // updateBetMax();

  //   if (store.getValue("coinValue") >= 2) {
  //     plusIcon.alpha = 0.5;
  //   }
  // });
  // addSprite(
  //   uiContainer,
  //   sheet.textures[config.coins.texture],
  //   config.coins.x,
  //   config.coins.y,
  //   config.coins.z ?? 1,
  //   config.coins.anchor ?? 0.5,
  //   config.coins.scale ?? 1,
  // );

  // let blackBg = addSprite(
  //   uiContainer,
  //   blackBgTexture,
  //   config.blackBg.x,
  //   config.blackBg.y,
  //   config.blackBg.z ?? 1,
  //   config.blackBg.anchor ?? 0.5,
  //   config.blackBg.scale ?? 1,
  // );

  // blackBg.eventMode = "static";
  // blackBg.cursor = "pointer";
  // blackBg.alpha = 0.6;
  // blackBg.on("pointertap", (e) => {
  //   e.stopPropagation();
  // });

  // blackBg.visible = false;
  // const coinMinus1 = addSprite(
  //   uiContainer,
  //   sheet.textures[config.minusIcon1.texture],
  //   config.minusIcon1.x,
  //   config.minusIcon1.y,
  //   config.minusIcon1.z ?? 1,
  //   config.minusIcon1.anchor ?? 0.5,
  //   config.minusIcon1.scale ?? 1,
  // );
  // coinMinus1.eventMode = "static";
  // coinMinus1.cursor = "pointer";
  // coinMinus1.alpha = 0.5;

  // coinMinus1.on("pointertap", () => {
  //   useGameStore.getState().decrementValue("coinPlus");
  //   coinPlus.alpha = 1;

  //   const value = useGameStore.getState().getValue("coinPlus");
  //   if (value <= 1) {
  //     coinMinus1.alpha = 0.5;
  //   }
  //   console.log(value);

  //   coinsText.text = value.toString();
  //   betMaxText.text = useGameStore.getState().getTotalBet().toString();
  //   bet2Text.text = useGameStore.getState().getBet().toString();
  // });

  // const coinPlus = addSprite(
  //   uiContainer,
  //   sheet.textures[config.plusIcon1.texture],
  //   config.plusIcon1.x,
  //   config.plusIcon1.y,
  //   config.plusIcon1.z ?? 1,
  //   config.plusIcon1.anchor ?? 0.5,
  //   config.plusIcon1.scale ?? 1,
  // );

  // coinPlus.eventMode = "static";
  // coinPlus.cursor = "pointer";

  // coinPlus.on("pointertap", () => {
  //   const store = useGameStore.getState();
  //   const value = store.getValue("coinPlus");

  //   coinMinus1.alpha = 1;

  //   // Stop at 5
  //   if (value >= 5) return;

  //   store.incrementValue("coinPlus");

  //   const newValue = store.getValue("coinPlus");

  //   coinsText.text = newValue.toString();
  //   betMaxText.text = store.getTotalBet().toString();
  //   bet2Text.text = store.getBet().toString();

  //   if (newValue >= 5) {
  //     coinPlus.alpha = 0.5;
  //   }
  // });

  //coinMinusText -2
  // const linesText = addText(
  //   uiContainer,
  //   useGameStore.getState().getValue("linesText").toString(),
  //   config.linesText.x,
  //   config.linesText.y,
  //   1000,
  //   {
  //     fontSize: config.linesText.fontSize,
  //     fill: "#aa9b47",
  //     anchor: 0.5,
  //     stroke: "#0c0b0b",
  //     strokeThickness: 3,
  //   },
  // );
  // linesText.zIndex = 20;

  const spin = addSprite(
    uiContainer,
    sheet.textures[config.spin.texture],
    config.spin.x,
    config.spin.y,
    config.spin.z ?? 1,
    config.spin.anchor ?? 0.5,
    config.spin.scale ?? 1,
  );
  spin.sfx = null; // GameCanvas onSpinPressed plays click / clickFail itself
  spin.label = "spin-button"; // GameCanvas hides it during the scatter camera move
  spin.eventMode = "static";
  spin.cursor = "pointer";

  spin.on("pointertap", () => {
    // blackBg.visible = true;
    handleSpin();
  });

  // addSprite(
  //   uiContainer,
  //   sheet.textures[config.lines.texture],
  //   config.lines.x,
  //   config.lines.y,
  //   config.lines.z ?? 1,
  //   config.lines.anchor ?? 0.5,
  //   config.lines.scale ?? 1,
  // );

  // const lineMinus = addSprite(
  //   uiContainer,
  //   sheet.textures[config.minusIcon2.texture],
  //   config.minusIcon2.x,
  //   config.minusIcon2.y,
  //   config.minusIcon2.z ?? 1,
  //   config.minusIcon2.anchor ?? 0.5,
  //   config.minusIcon2.scale ?? 1,
  // );
  // lineMinus.eventMode = "static";
  // lineMinus.cursor = "pointer";
  // lineMinus.alpha = 0.5;

  // lineMinus.on("pointertap", () => {
  //   useGameStore.getState().decrementValue("linesText");

  //   linePlus.alpha = 1;

  //   const value = useGameStore.getState().getValue("linesText");

  //   if (value <= 1) {
  //     lineMinus.alpha = 0.5;
  //   }
  //   linesText.text = value.toString();
  //   betMaxText.text = useGameStore.getState().getTotalBet().toString();
  //   bet2Text.text = useGameStore.getState().getBet().toString();
  // });
  // const linePlus = addSprite(
  //   uiContainer,
  //   sheet.textures[config.plusIcon2.texture],
  //   config.plusIcon2.x,
  //   config.plusIcon2.y,
  //   config.plusIcon2.z ?? 1,
  //   config.plusIcon2.anchor ?? 0.5,
  //   config.plusIcon2.scale ?? 1,
  // );
  // linePlus.eventMode = "static";
  // linePlus.cursor = "pointer";

  // linePlus.on("pointertap", () => {
  //   const store = useGameStore.getState();
  //   const value = store.getValue("linesText");

  //   lineMinus.alpha = 1;

  //   if (value >= 10) return;

  //   store.incrementValue("linesText");

  //   const newValue = store.getValue("linesText");

  //   linesText.text = newValue.toString(); // ✅ use newValue
  //   betMaxText.text = store.getTotalBet().toString();
  //   bet2Text.text = store.getBet().toString();

  //   if (newValue >= 10) {
  //     linePlus.alpha = 0.5;
  //   }

  //   console.log(newValue);
  // });
  // const balanceBg = addSprite(
  //   uiContainer,
  //   balanceTexture,
  //   config.balanceBg.x,
  //   config.balanceBg.y,
  //   config.balanceBg.z ?? 1,
  //   config.balanceBg.anchor ?? 0.5,
  //   config.balanceBg.scale ?? 1,
  //   config.balanceBg.width ?? 100,
  //   config.balanceBg.height ?? 100,
  // );

  // const betBg = addSprite(
  //   uiContainer,
  //   balanceTexture,
  //   config.betBg.x,
  //   config.betBg.y,
  //   config.betBg.z ?? 1,
  //   config.betBg.anchor ?? 0.5,
  //   config.betBg.scale ?? 1,
  //   config.betBg.width ?? 100,
  //   config.betBg.height ?? 100,
  // );
  // const betMaxButton = addSprite(
  //   uiContainer,
  //   sheet.textures[config.betMax.texture],
  //   config.betMax.x,
  //   config.betMax.y,
  //   config.betMax.z ?? 1,
  //   config.betMax.anchor ?? 0.5,
  //   config.betMax.scale ?? 1,
  // );

  // betMaxButton.eventMode = "static";
  // betMaxButton.cursor = "pointer";

  // betMaxButton.on("pointertap", () => {
  //   const store = useGameStore.getState();

  //   // Set max bet
  //   store.maxBet();
  //   coinPlus.alpha = 0.5;
  //   linePlus.alpha = 0.5;
  //   coinMinus1.alpha = 1;
  //   lineMinus.alpha = 1;
  //   // Update all UI texts
  //   coinsText.text = store.getValue("coinPlus").toString();
  //   linesText.text = store.getValue("linesText").toString();
  //   betMaxText.text = store.getTotalBet().toString();
  //   bet2Text.text = store.getBet().toString();
  //   coinValueText.text = store.getCoinValue().toString();
  // });

  // addSprite(
  //   uiContainer,
  //   sheet.textures[config.coinBox2.texture],
  //   config.coinBox2.x,
  //   config.coinBox2.y,
  //   config.coinBox2.z ?? 1,
  //   config.coinBox2.anchor ?? 0.5,
  //   config.coinBox2.scale ?? 1,
  // );

  const autoplaySprite = addSprite(
    uiContainer,
    sheet.textures[config.autoplay.texture],
    config.autoplay.x,
    config.autoplay.y,
    config.autoplay.z ?? 1,
    config.autoplay.anchor ?? 0.5,
    config.autoplay.scale ?? 1,
  );
  spinBase.push(autoplaySprite);
  spinBase.forEach((sprite) => (sprite.label = "spin-base"));
  autoplaySprite.eventMode = "static";
  autoplaySprite.cursor = "pointer";

  autoplaySprite.on("pointertap", () => {
    openAutoPlay(); // opens the popup, or stops a running autoplay
  });
  // QA #48
  addTooltip(uiContainer, autoplaySprite, "AUTOPLAY");

  // enabled / disabled, STOP face and rounds-left counter
  _unbindSpinControls = bindSpinControls(uiContainer, spin, autoplaySprite);
  // the arrows painted on SPIN turn (spinButtonArrows.js)
  _unbindSpinArrows = bindSpinArrows(uiContainer, spin);

  const settingButton = addSprite(
    uiContainer,
    sheet.textures[config.setting.texture],
    config.setting.x,
    config.setting.y,
    config.setting.z ?? 1,
    config.setting.anchor ?? 0.5,
    config.setting.scale ?? 1,
  );

  settingButton.eventMode = "static";
  settingButton.cursor = "pointer";

  settingButton.on("pointertap", () => {
    openSetting();
  });

  createMultiplierPanel(uiContainer, config.multiplier);
  // BET (- / amount / +) and BALANCE
  _unbindBetPanels = createBetPanels(uiContainer, config);
  // badges in the main scene under Gonzo (not in the HUD, which draws over
  // him); the line they preview is drawn above the reels
  createPaylineBadges(
    gameContainer,
    config.paylineBadges,
    isLandscape ? GAME_CONFIG.landscape : GAME_CONFIG.portrait,
    gameContainer,
  );

  // addSprite(
  //   uiContainer,
  //   sheet.textures[config.quick.texture],
  //   config.quick.x,
  //   config.quick.y,
  //   config.quick.z ?? 1,
  //   config.quick.anchor ?? 0.5,
  //   config.quick.scale ?? 1,
  // );
  // //
  // const coinsText = addText(
  //   uiContainer,
  //   useGameStore.getState().getValue("coinPlus").toString(),
  //   config.coinPLus1.x,
  //   config.coinPLus1.y,
  //   1000,
  //   {
  //     fontSize: config.coinPLus1.fontSize,
  //     fill: "#aa9b47",
  //     anchor: 0.5,
  //     stroke: "#0c0b0b",
  //     strokeThickness: 3,
  //   },
  // );
  // coinsText.zIndex = 20;
  const info = addSprite(
    uiContainer,
    sheet.textures[config.questions.texture],
    config.questions.x,
    config.questions.y,
    config.questions.z ?? 1,
    config.questions.anchor ?? 0.5,
    config.questions.scale ?? 1,
  );

  info.eventMode = "static";
  info.cursor = "pointer";

  info.on("pointertap", () => {
    openInfo();
  });

  // the game logo (logo.png, 967 x 215)
  if (config.logo && sheet.textures[config.logo.texture]) {
    const logo = addSprite(
      uiContainer,
      sheet.textures[config.logo.texture],
      config.logo.x,
      config.logo.y,
      config.logo.z ?? 3,
      config.logo.anchor ?? 0.5,
      config.logo.scale ?? 1,
    );
    logo.label = "game-logo";
    logo.eventMode = "none";
    // free spins running (HUD rebuilt mid-round): their counter has its place
    logo.visible = !isFreeSpinCounterShown();
  }
  // // Board group sprites
  const boardGroup = new Container();
  boardGroup.sortableChildren = true;

  // config.boardGroup.forEach((item) => {
  //   addSprite(
  //     boardGroup,
  //     sheet.textures[item.texture],
  //     item.x,
  //     item.y,
  //     item.z ?? 1,
  //     item.anchor ?? 0.5,
  //     item.scale ?? 1,
  //     item.text,
  //   );
  // });
  // uiContainer.addChild(boardContainer);
  uiContainer.addChild(boardGroup);
  boardGroup.zIndex = 1;
  boardGroup.position.set(0, 5);
  gameContainer.addChild(uiContainer);

  _uiContainer = uiContainer;

  return { uiContainer, boardGroup };
}
