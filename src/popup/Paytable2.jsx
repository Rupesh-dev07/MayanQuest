// import { Container } from "pixi.js";
// import { addSprite } from "../../helper/addSprite";
// import { getAutoSheet } from "../../assetsHandler/assetsManger";
// import { PAYTABLE2_CONFIG } from "../../config/paytable2Config";

import { Container } from "pixi.js";
import { getAutoSheet } from "../assetsHandler/assetsManger";
import { PAYTABLE2_CONFIG } from "../config/paytable2Config";
import { addSprite } from "../helper/addSprite";
import { addText } from "../helper/addText";

let _paytable2Container = null;

export async function loadPaytable2(gameContainer, isLandscape) {
  const sheet = await getAutoSheet();

  const config = isLandscape
    ? PAYTABLE2_CONFIG.landscape
    : PAYTABLE2_CONFIG.portrait;

  // Remove old popup
  if (_paytable2Container && _paytable2Container.parent) {
    _paytable2Container.parent.removeChild(_paytable2Container);
    _paytable2Container.destroy({ children: true });
    _paytable2Container = null;
  }

  // Create popup container
  const paytable2Container = new Container();
  const QueenContainer = new Container();

  paytable2Container.sortableChildren = true;
  paytable2Container.eventMode = "static";
  paytable2Container.interactiveChildren = true;

  // Background panel
  addSprite(
    paytable2Container,
    sheet.textures[config.panel.texture],
    config.panel.x,
    config.panel.y,
    config.panel.z,
    config.panel.anchor,
    config.panel.scale,
    config.panel.width,
    config.panel.height,
  );
  addSprite(
    QueenContainer,
    sheet.textures[config.queenImg1.texture],
    config.queenImg1.x,
    config.queenImg1.y,
    config.queenImg1.z,
    config.queenImg1.anchor,
    config.queenImg1.scale,
    config.queenImg1.width,
    config.queenImg1.height,
  );

  addSprite(
    QueenContainer,
    sheet.textures[config.queenImg1.texture],
    config.queenImg1.x,
    config.queenImg1.y,
    config.queenImg1.z,
    config.queenImg1.anchor,
    config.queenImg1.scale,
    config.queenImg1.width,
    config.queenImg1.height,
  );

  addSprite(
    QueenContainer,
    sheet.textures[config.queenImg2.texture],
    config.queenImg2.x,
    config.queenImg2.y,
    config.queenImg2.z,
    config.queenImg2.anchor,
    config.queenImg2.scale,
    config.queenImg2.width,
    config.queenImg2.height,
  );

  addSprite(
    QueenContainer,
    sheet.textures[config.queenImg3.texture],
    config.queenImg3.x,
    config.queenImg3.y,
    config.queenImg3.z,
    config.queenImg3.anchor,
    config.queenImg3.scale,
    config.queenImg3.width,
    config.queenImg3.height,
  );

  addSprite(
    paytable2Container,
    sheet.textures[config.queenImg4.texture],
    config.queenImg4.x,
    config.queenImg4.y,
    config.queenImg4.z,
    config.queenImg4.anchor,
    config.queenImg4.scale,
    config.queenImg4.width,
    config.queenImg4.height,
  );
  const arrow = addSprite(
    paytable2Container,
    sheet.textures[config.Arrow.texture],
    config.Arrow.x,
    config.Arrow.y,
    config.Arrow.z,
    config.Arrow.anchor,
    config.Arrow.scale,
    config.Arrow.width,
    config.Arrow.height,
  );
  arrow.zIndex = 22;

  //AddText
  addText(
    paytable2Container,
    "FREE SPIN",
    config.title.x,
    config.title.y,
    1000,
    {
      fontSize: config.title.fontSize,
      fill: "#a38245",
      anchor: 0.5,
      stroke: "#0c0b0b",
      strokeThickness: 6,
    },
  );

  addText(
    paytable2Container,
    config.freeSpinInfo.value,
    config.freeSpinInfo.x,
    config.freeSpinInfo.y,
    1000,
    {
      fontSize: config.freeSpinInfo.fontSize,
      fill: "#dfc79a",
      anchor: 0.5,
      stroke: "#0c0b0b",
      strokeThickness: 6,
    },
  );

  // Close button
  const close = addSprite(
    paytable2Container,
    sheet.textures[config.close.texture],
    config.close.x,
    config.close.y,
    config.close.z,
    config.close.anchor,
    config.close.scale,
    config.close.width,
    config.close.height,
  );

  close.eventMode = "static";
  close.cursor = "pointer";

  close.on("pointertap", () => {
    paytable2Container.visible = false;
  });

  paytable2Container.zIndex = 20;
  QueenContainer.zIndex = 21;
  paytable2Container.addChild(QueenContainer);
  gameContainer.addChild(paytable2Container);

  _paytable2Container = paytable2Container;

  return paytable2Container;
}
