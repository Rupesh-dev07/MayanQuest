import { Container, Graphics, Rectangle, Text } from "pixi.js";
import { addSprite } from "../../helper/addSprite";
import { getAutoSheet } from "../../assetsHandler/assetsManger";
import { AUTOPLAY_CONFIG, autoplayRoundChoices } from "../../config/autoplayConfig";
import { Database } from "../../Database";
import { canAffordRounds } from "../../autoplayController";
import { addText } from "../../helper/addText";
import { useGameStore } from "../../gameStore/useGameStore";
import { getSpinBet } from "../../getData/getReelData";
import { formatMoney } from "../../betPanel";
import { DESIGN } from "../../utils/scaleManager";
import { FONTS } from "../../assets";

// dims the game behind the popup; taps on it close the popup
const OVERLAY_ALPHA = 0.65;

let _autoPlayContainer = null;
// let isOn = true;
// let isOn2 = true;
/**
 * loadAutoPlay — builds the autoplay popup into `gameContainer`. Tapping a
 * round count closes the popup and calls startAutoPlay(count).
 */
export async function loadAutoPlay(gameContainer, isLandscape, startAutoPlay) {
  const sheet = await getAutoSheet();

  const buttonArr = [10, 20, 30, 40, 50];
  let countAutoPLay = 10;
  let autoSpinValue = 10;
  const config = isLandscape
    ? AUTOPLAY_CONFIG.landscape
    : AUTOPLAY_CONFIG.portrait;

  // Remove old popup
  if (_autoPlayContainer && _autoPlayContainer.parent) {
    _autoPlayContainer.parent.removeChild(_autoPlayContainer);
    _autoPlayContainer.destroy({ children: true });
    _autoPlayContainer = null;
  }

  // Create new popup
  const autoPlayContainer = new Container();
  const toggleGroup = new Container();
  const toggleGroup2 = new Container();
  const okContainer = new Container();
  const sliderContainer = new Container();
  autoPlayContainer.sortableChildren = true;
  autoPlayContainer.eventMode = "static";
  autoPlayContainer.interactiveChildren = true;

  // const autoSpin = config.autoSpin;
  // Layers: overlay (-1) < panel < round buttons < their icons < close / texts.
  // The panel takes taps itself so they don't fall through to the overlay
  // (which closes the popup); labels on the buttons let taps through.
  const PANEL_Z = config.panel.z ?? 100;
  const panel = addSprite(
    autoPlayContainer,
    sheet.textures[config.panel.texture],
    config.panel.x,
    config.panel.y,
    config.panel.z,
    config.panel.anchor,
    config.panel.scale,
    config.panel.width,
    config.panel.height,
  );
  const cross = addSprite(
    autoPlayContainer,
    sheet.textures[config.close.texture],
    config.close.x,
    config.close.y,
    config.close.z,
    config.close.anchor,
    config.close.scale,
    config.close.width,
    config.close.height,
  );
  panel.eventMode = "static";
  cross.zIndex = PANEL_Z + 3;

  cross.eventMode = "static";
  cross.cursor = "pointer";

  const close = () => {
    autoPlayContainer.visible = false;
  };
  cross.on("pointertap", close);

  // black see-through layer over the whole game area, under the panel: it
  // dims the game and swallows taps so nothing behind the popup reacts
  const design = isLandscape ? DESIGN.LANDSCAPE : DESIGN.PORTRAIT;
  const overlay = new Graphics()
    .rect(0, 0, design.width, design.height)
    .fill({ color: 0x000000, alpha: OVERLAY_ALPHA });
  overlay.label = "autoplay-overlay";
  overlay.zIndex = -1;
  overlay.eventMode = "static";
  overlay.on("pointertap", close);
  autoPlayContainer.addChild(overlay);
  const AutoplayUper = addSprite(
    autoPlayContainer,
    sheet.textures[config.AutoPlayUper.texture],
    config.AutoPlayUper.x,
    config.AutoPlayUper.y,
    config.AutoPlayUper.z,
    config.AutoPlayUper.anchor,
    config.AutoPlayUper.scale,
    config.AutoPlayUper.width,
    config.AutoPlayUper.height,
  );
  // console.log(config.StopAutoPlayText);
  //All Text
  const StopAutoPlayText = addText(
    autoPlayContainer,
    config.StopAutoPlayText.value,
    config.StopAutoPlayText.x,
    config.StopAutoPlayText.y,
    1000,
    {
      fontSize: config.StopAutoPlayText.fontSize,
      fill: config.StopAutoPlayText.fill,
      stroke: config.StopAutoPlayText.stroke,
      strokeThickness: config.StopAutoPlayText.strokeThickness,
      anchor: 0.5,
    },
  );

  addText(
    autoPlayContainer,
    config.InfoAutoPlay.value,
    config.InfoAutoPlay.x,
    config.InfoAutoPlay.y,
    1000,
    {
      fontSize: config.InfoAutoPlay.fontSize,
      fill: config.InfoAutoPlay.fill,
      stroke: config.InfoAutoPlay.stroke,
      strokeThickness: config.InfoAutoPlay.strokeThickness,
      anchor: 0.5,
    },
  );
  // "BET PER ROUND" then the amount in gold, centred together (design)
  const perRound = new Container();
  perRound.zIndex = 1000;
  const perRoundStyle = (fill) => ({
    fontFamily: [FONTS.robotoBold, "Arial", "sans-serif"],
    fontWeight: "bold",
    fontSize: config.BetPerRound.fontSize,
    fill,
    stroke: { color: config.BetPerRound.stroke, width: config.BetPerRound.strokeThickness },
  });
  const perRoundLabel = new Text({
    text: `${config.BetPerRound.value.trim()} `,
    style: perRoundStyle(config.BetPerRound.fill),
  });
  const perRoundValue = new Text({
    text: formatMoney(getSpinBet()),
    style: perRoundStyle(config.BetPerRound.valueFill),
  });
  perRoundValue.x = perRoundLabel.width;
  perRound.addChild(perRoundLabel, perRoundValue);
  perRound.pivot.set(perRound.width / 2, perRound.height / 2);
  perRound.position.set(config.BetPerRound.x, config.BetPerRound.y);
  autoPlayContainer.addChild(perRound);

  // the round counts on offer, from the range /init allows
  const choices = autoplayRoundChoices(Database.minAutoCount, Database.maxAutoCount);
  const groupBox = (boxConfig, index) => {
    // a narrow range has fewer choices than boxes: the rest stay off
    if (choices[index] == null) return;
    boxConfig = { ...boxConfig, Round: choices[index] };
    const AutoplayBtn = addSprite(
      autoPlayContainer,
      sheet.textures[boxConfig.texture],
      boxConfig.x,
      boxConfig.y,
      boxConfig.z ?? 0,
      boxConfig.anchor ?? 0.5,
      boxConfig.scale ?? 1,
    );
    AutoplayBtn.zIndex = PANEL_Z + 1;
    const rounds = Number(boxConfig.Round);
    // the balance must cover every round: otherwise the box is greyed out
    const affordable = canAffordRounds(rounds);
    AutoplayBtn.eventMode = affordable ? "static" : "none";
    AutoplayBtn.cursor = affordable ? "pointer" : "default";
    if (!affordable) AutoplayBtn.tint = 0x666666;
    AutoplayBtn.on("pointertap", () => {
      close();
      startAutoPlay(rounds);
    });
    const playIcon = addSprite(
      autoPlayContainer,
      sheet.textures[boxConfig.AutplayTexture],
      boxConfig.x,
      boxConfig.AutplayTextureY,
      PANEL_Z + 2,
      boxConfig.anchor ?? 0.5,
      boxConfig.scale ?? 1,
    );
    playIcon.eventMode = "none";
    const roundsLabel = addText(
      autoPlayContainer,
      boxConfig.Round,
      boxConfig.TextX,
      boxConfig.TextY,
      1000,
      {
        fontSize: boxConfig.fontSize,
        fill: boxConfig.fill,
        stroke: boxConfig.stroke,
        strokeThickness: boxConfig.strokeThickness,
        anchor: 0.5,
      },
    );
    roundsLabel.eventMode = "none";
    const roundsWord = addText(
      autoPlayContainer,
      boxConfig.RoundText,
      boxConfig.RoundTextX,
      boxConfig.RoundTextY,
      1000,
      {
        fontSize: boxConfig.RoundfontSize,
        fill: boxConfig.Roundfill,
        stroke: boxConfig.stroke,
        strokeThickness: boxConfig.strokeThickness,
        anchor: 0.5,
      },
    );
    roundsWord.eventMode = "none";
    // what the whole session costs at the bet in play (design: "$20")
    const step = boxConfig.RoundTextY - boxConfig.TextY;
    const total = addText(
      autoPlayContainer,
      formatMoney(rounds * getSpinBet()),
      boxConfig.RoundTextX,
      boxConfig.RoundTextY + step,
      1000,
      {
        fontSize: boxConfig.RoundfontSize * 0.78,
        fill: boxConfig.Roundfill,
        stroke: boxConfig.stroke,
        strokeThickness: boxConfig.strokeThickness,
        anchor: 0.5,
      },
    );
    total.eventMode = "none";
    // long amounts shrink to stay well inside the box (clear of its edges)
    const maxWidth = AutoplayBtn.width * 0.74;
    if (total.width > maxWidth) total.scale.set(maxWidth / total.width);
    // a round count the balance can not cover: the whole box fades out
    if (!affordable) [AutoplayBtn, playIcon, roundsLabel, roundsWord, total].forEach((part) => (part.alpha = 0.4));
  };
  [config.firstbox, config.Secbox, config.Thirdbox, config.Fourthbox, config.Fifthbox]
    .forEach(groupBox);

  autoPlayContainer.zIndex = 10;
  gameContainer.addChild(autoPlayContainer);

  _autoPlayContainer = autoPlayContainer;

  return autoPlayContainer;
}
