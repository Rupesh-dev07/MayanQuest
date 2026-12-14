import { getAutoSheet } from "../assetsHandler/assetsManger";
import { PAGE3_CONFIG } from "../config/paytablepage3Config";
// import { PAGE2_CONFIG } from "../config/paytablepage2Config";
import { addSprite } from "../helper/addSprite";
import { addText } from "../helper/addText";

export async function drawPage3(container, isLandscape) {
  const sheet = await getAutoSheet();

  const config = isLandscape ? PAGE3_CONFIG.landscape : PAGE3_CONFIG.portrait;
  console.log("draw333333333333333=============");
  // ===========================
  // Draw Background Boxes
  // ===========================

  config.boxes.forEach((box) => {
    addSprite(
      container,
      sheet.textures[box.texture],
      box.x,
      box.y,
      box.z,
      box.anchor,
      box.scale,
      box.width,
      box.height,
    );
  });

  // ===========================
  // Draw Symbols
  // ===========================

  config.symbols.forEach((symbol) => {
    addSprite(
      container,
      sheet.textures[symbol.texture],
      symbol.x,
      symbol.y,
      symbol.z,
      symbol.anchor,
      symbol.scale,
      symbol.width,
      symbol.height,
    );
  });

  // ===========================
  // Win Line Image
  // ===========================

  addSprite(
    container,
    sheet.textures[config.winLines.texture],
    config.winLines.x,
    config.winLines.y,
    config.winLines.z,
    config.winLines.anchor,
    config.winLines.scale,
    config.winLines.width,
    config.winLines.height,
  );

  // ===========================
  // Bottom Information Text
  // ===========================

  addText(
    container,
    config.infoText.text,
    config.infoText.x,
    config.infoText.y,
    config.infoText.width,
    // config.infoText.style,
    {
      fontSize: 22,
      fill: "#efe89c",
      fontWeight: "bold",
      stroke: "#000",
      strokeThickness: 5,
    },
  );

  // ===========================
  // Symbol Pays (Optional)
  // If later you want payouts under every symbol,
  // simply add "payTable" in PAGE2_CONFIG.
  // ===========================

  config.payTable.forEach((pay) => {
    pay.left.forEach((text, i) => {
      addText(container, text, pay.x, pay.y + i * pay.gapY, 100, {
        fontSize: 42,
        fill: "#ffffff",
        fontWeight: "bold",
        stroke: "#000",
        strokeThickness: 5,
      });
    });

    pay.right.forEach((text, i) => {
      addText(
        container,
        text,
        pay.x + pay.rightOffset,
        pay.y + i * pay.gapY,
        100,
        {
          fontSize: 42,
          fill: "#efe89c",
          fontWeight: "bold",
          stroke: "#000",
          strokeThickness: 5,
        },
      );
    });
  });
}
