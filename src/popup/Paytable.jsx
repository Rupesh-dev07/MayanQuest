import { Container } from "pixi.js";
import { getAutoSheet } from "../assetsHandler/assetsManger";
import { PAYTABLE_LAYOUT } from "../config/paytableLayout";
import { addSprite } from "../helper/addSprite";
import { PAGES } from "../pages";

let _paytableContainer = null;
let _contentContainer = null;
let _currentPage = 0;
let _isLandscape = true;
let _sheet = null;
let _dots = [];
export async function loadPaytable(gameContainer, isLandscape) {
  _sheet = await getAutoSheet();
  _isLandscape = isLandscape;

  const config = isLandscape
    ? PAYTABLE_LAYOUT.landscape
    : PAYTABLE_LAYOUT.portrait;

  // Remove previous popup
  if (_paytableContainer) {
    _paytableContainer.destroy({
      children: true,
    });
    _paytableContainer = null;
  }

  _currentPage = 0;

  _paytableContainer = new Container();
  _paytableContainer.sortableChildren = true;
  _paytableContainer.eventMode = "static";
  _paytableContainer.interactiveChildren = true;

  // ================= Background =================

  addSprite(
    _paytableContainer,
    _sheet.textures[config.panel.texture],
    config.panel.x,
    config.panel.y,
    config.panel.z,
    config.panel.anchor,
    config.panel.scale,
    config.panel.width,
    config.panel.height,
  );

  // ================= Page Container =================

  _contentContainer = new Container();
  _contentContainer.zIndex = 20;

  _paytableContainer.addChild(_contentContainer);

  // ================= Left Arrow =================

  const leftArrow = addSprite(
    _paytableContainer,
    _sheet.textures[config.leftArrow.texture],
    config.leftArrow.x,
    config.leftArrow.y,
    30,
    config.leftArrow.anchor,
    config.leftArrow.scale,
  );

  leftArrow.eventMode = "static";
  leftArrow.cursor = "pointer";

  leftArrow.on("pointertap", async () => {
    await previousPage();
  });

  // ================= Right Arrow =================

  const rightArrow = addSprite(
    _paytableContainer,
    _sheet.textures[config.rightArrow.texture],
    config.rightArrow.x,
    config.rightArrow.y,
    30,
    config.rightArrow.anchor,
    config.rightArrow.scale,
  );

  rightArrow.eventMode = "static";
  rightArrow.cursor = "pointer";

  rightArrow.on("pointertap", async () => {
    await nextPage();
  });

  // ================= dots =================

  _dots = [];

  for (let i = 0; i < PAGES.length; i++) {
    const dot = addSprite(
      _paytableContainer,
      _sheet.textures[
        i === 0 ? config.activeDot.texture : config.inactiveDot.texture
      ],
      config.dots.startX + i * config.dots.gap,
      config.dots.y,
      35,
      config.activeDot.anchor,
      config.activeDot.scale,
    );

    _dots.push(dot);
  }
  // ================= Close =================

  const close = addSprite(
    _paytableContainer,
    _sheet.textures[config.close.texture],
    config.close.x,
    config.close.y,
    40,
    config.close.anchor,
    config.close.scale,
    config.close.width,
    config.close.height,
  );

  close.eventMode = "static";
  close.cursor = "pointer";

  close.on("pointertap", () => {
    _paytableContainer.visible = false;
  });

  _paytableContainer.zIndex = 100;

  gameContainer.addChild(_paytableContainer);

  await drawCurrentPage();

  return _paytableContainer;
}

async function nextPage() {
  _currentPage++;

  if (_currentPage >= PAGES.length) {
    _currentPage = 0;
  }

  await drawCurrentPage();
}

async function previousPage() {
  _currentPage--;

  if (_currentPage < 0) {
    _currentPage = PAGES.length - 1;
  }

  await drawCurrentPage();
}

async function drawCurrentPage() {
  if (!_contentContainer) return;

  _contentContainer.removeChildren().forEach((child) => {
    child.destroy({ children: true });
  });

  const page = PAGES[_currentPage];

  if (!page) return;

  await page(_contentContainer, _isLandscape);

  updateDots();
}
function updateDots() {
  const config = _isLandscape
    ? PAYTABLE_LAYOUT.landscape
    : PAYTABLE_LAYOUT.portrait;

  _dots.forEach((dot, index) => {
    dot.texture =
      index === _currentPage
        ? _sheet.textures[config.activeDot.texture]
        : _sheet.textures[config.inactiveDot.texture];
  });
}
