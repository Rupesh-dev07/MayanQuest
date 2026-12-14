import { Container } from "pixi.js";
import { PAGE1_CONFIG } from "../config/paytablepage1Config";
import { addSprite } from "../helper/addSprite";
import { getAutoSheet } from "../assetsHandler/assetsManger";
import { addText } from "../helper/addText";

export async function drawPage1(container, isLandscape) {
  const sheet = await getAutoSheet();

  const config = isLandscape ? PAGE1_CONFIG.landscape : PAGE1_CONFIG.portrait;

  // ==========================
  // Queen Combination Container
  // ==========================

  const queenContainer = new Container();
  queenContainer.zIndex = 5;

  config.queenImages.forEach((item) => {
    addSprite(
      queenContainer,
      sheet.textures[item.texture],
      item.x,
      item.y,
      item.z,
      item.anchor,
      item.scale,
      item.width,
      item.height,
    );
  });

  container.addChild(queenContainer);

  // ==========================
  // Arrow
  // ==========================

  const arrow = addSprite(
    container,
    sheet.textures[config.arrow.texture],
    config.arrow.x,
    config.arrow.y,
    config.arrow.z,
    config.arrow.anchor,
    config.arrow.scale,
    config.arrow.width,
    config.arrow.height,
  );
  if (isLandscape) {
    arrow.rotation = Math.PI / 2;
  }

  //==============================
  //SIDEiMAGE
  const sideImage = addSprite(
    container,
    sheet.textures[config.SideImage.texture],
    config.SideImage.x,
    config.SideImage.y,
    config.SideImage.z,
    config.SideImage.anchor,
    config.SideImage.scale,
    config.SideImage.width,
    config.SideImage.height,
  );

  sideImage.zIndex = 120;
  // ==========================
  // Center Queen
  // ==========================

  addSprite(
    container,
    sheet.textures[config.centerQueen.texture],
    config.centerQueen.x,
    config.centerQueen.y,
    config.centerQueen.z,
    config.centerQueen.anchor,
    config.centerQueen.scale,
    config.centerQueen.width,
    config.centerQueen.height,
  );

  config.payouts.forEach((item) => {
    addText(container, item.multiplier, item.x, item.y, 150, {
      fontSize: 25,
      fill: "#ffe17b",
      anchor: 0.5,
      stroke: "#000",
      strokeThickness: 4,
    });

    addText(container, item.value, item.x + 80, item.y, 150, {
      fontSize: 25,
      fill: "#ffffff",
      anchor: 0.5,
      stroke: "#000",
      strokeThickness: 4,
    });
  });
  // ==========================
  // FREE SPIN Title
  // ==========================

  addText(
    container,
    config.title.text,
    config.title.x,
    config.title.y,
    config.title.width,
    config.title.style,
  );

  // ==========================
  // Free Spin Description
  // ==========================

  addText(
    container,
    config.freeSpinInfo.text,
    config.freeSpinInfo.x,
    config.freeSpinInfo.y,
    config.freeSpinInfo.width,
    config.freeSpinInfo.style,
  );

  // ==========================
  // SCATTER Title
  // ==========================

  addText(
    container,
    config.scatterTitle.text,
    config.scatterTitle.x,
    config.scatterTitle.y,
    config.scatterTitle.width,
    config.scatterTitle.style,
  );

  // ==========================
  // Scatter Description
  // ==========================

  addText(
    container,
    config.scatterInfo.text,
    config.scatterInfo.x,
    config.scatterInfo.y,
    config.scatterInfo.width,
    config.scatterInfo.style,
  );
  //================================
  //winUp to
  addText(
    container,
    config.WinUp.text,
    config.WinUp.x,
    config.WinUp.y,
    config.WinUp.width,
    config.WinUp.style,
  );

  //==================================
  addText(
    container,
    config.specialExpandText.text,
    config.specialExpandText.x,
    config.specialExpandText.y,
    config.specialExpandText.width,
    config.specialExpandText.style,
  );
}
