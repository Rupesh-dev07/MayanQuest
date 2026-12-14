import { Container } from "pixi.js";
import { addSprite } from "../../helper/addSprite";
import { getAutoSheet } from "../../assetsHandler/assetsManger";
import { SETTING_CONFIG } from "../../config/settingConfig";

let _settingContainer = null;

export async function loadSetting(gameContainer, isLandscape) {
  const sheet = await getAutoSheet();

  const config = isLandscape
    ? SETTING_CONFIG.landscape
    : SETTING_CONFIG.portrait;

  // Remove old popup
  if (_settingContainer && _settingContainer.parent) {
    _settingContainer.parent.removeChild(_settingContainer);
    _settingContainer.destroy({ children: true });
    _settingContainer = null;
  }

  // Create popup container
  const settingContainer = new Container();
  settingContainer.sortableChildren = true;
  settingContainer.eventMode = "static";
  settingContainer.interactiveChildren = true;

  // Background panel
  addSprite(
    settingContainer,
    sheet.textures[config.panel.texture],
    config.panel.x,
    config.panel.y,
    config.panel.z,
    config.panel.anchor,
    config.panel.scale,
    config.panel.width,
    config.panel.height,
  );

  // Close button
  const close = addSprite(
    settingContainer,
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
    settingContainer.visible = false;
  });

  gameContainer.addChild(settingContainer);

  _settingContainer = settingContainer;

  return settingContainer;
}
