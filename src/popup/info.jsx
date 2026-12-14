import { Assets, Container, Graphics, NineSliceSprite, Sprite, Text } from "pixi.js";
import { INFO_CONFIG } from "../config/infoConfig";
import { INFO_PAGES } from "./infoPages";
import { createScrollView } from "./scrollView";
import { addSprite } from "../helper/addSprite";
import { addText } from "../helper/addText";
import { getAutoSheet } from "../assetsHandler/assetsManger";
import { FONTS, loadFonts, registerAssetBundles } from "../assets.js";
import { createWildIcon, loadWildSymbol } from "../animations/wildSymbol.js";
import { formatMoney } from "../betPanel.js";
import { SYMBOLS } from "../config/symbolConfig.js";
import { Database } from "../Database.js";
import infoFrameUrl from "../images/infoFrame.png";

const BODY_FONT = [FONTS.robotoBold, "Arial", "sans-serif"];

let _infoContainer = null;
// the page being read: kept when the screen turns (the popup is rebuilt),
// back to the first page once the player closes the popup
let _activePage = "gameBasics";

/**
 * buildInfoContent — every page, one under the other, into `container`.
 * Returns { height, pageTops: { pageKey: y } } in the container's own units.
 */
// page text (size, line height) when the layout doesn't set its own
const DEFAULT_TEXT = { title: [38, 46], subtitle: [30, 38], body: [25, 34] };

function buildInfoContent(container, sheet, { width, row, paytable, text = DEFAULT_TEXT }) {
  const pageTops = {};
  let y = 0;

  const paragraph = (value, x, wrapWidth, fontSize, lineHeight, fill) => {
    const text = addText(container, value, x, y, 5, {
      fontFamily: BODY_FONT,
      fontWeight: "normal",
      fontSize,
      fill,
      lineHeight,
      align: "left",
      wordWrapWidth: wrapWidth,
    });
    return text.height;
  };

  const drawRow = ({ textures, layers = [], large, wild, label, desc }) => {
    const top = y;
    const columnWidth = row.iconSize * row.iconColumn;
    const iconSize = large ? columnWidth : row.iconSize;
    // the row's icons, side by side and centred in the icon column
    const icons = textures.map((name) => {
      const icon = new Sprite(sheet.textures[name]);
      icon.scale.set(
        Math.min(
          columnWidth / textures.length / icon.texture.width,
          iconSize / icon.texture.height,
        ),
      );
      layers.forEach((layer) => {
        const piece = new Sprite(sheet.textures[layer.texture]);
        piece.anchor.set(0.5);
        piece.position.set(
          icon.texture.width / 2 + layer.x,
          icon.texture.height / 2 + layer.y,
        );
        icon.addChild(piece);
      });
      container.addChild(icon);
      return icon;
    });
    const iconsWidth = icons.reduce((sum, icon) => sum + icon.width, 0);
    let iconX = Math.max(0, (columnWidth - iconsWidth) / 2);
    icons.forEach((icon) => {
      icon.position.set(iconX, top + (iconSize - icon.height) / 2);
      iconX += icon.width;
    });

    // the wild's real picture is the Question Spine: drawn over its sprite
    // the way the board does it (same scale, centred on it)
    const question = wild ? createWildIcon() : null;
    if (question) {
      const [icon] = icons;
      question.scale.set(icon.scale.x);
      question.position.set(
        icon.x + icon.width / 2,
        icon.y + icon.height / 2,
      );
      icon.renderable = false;
      container.addChild(question);
    }

    const textX = columnWidth + row.gap;
    const textWidth = width - textX;
    y += paragraph(label, textX, textWidth, 24, 32, "#f7e46c") + 2;
    y += paragraph(desc, textX, textWidth, 22, 30, "#ffffff");
    y = Math.max(y, top + iconSize) + row.gapAfter;
  };

  // Each symbol over its pays for 5, 4 and 3 on a line, at the bet in play.
  // Uses the board's own picture of the symbol.
  // a picture of a HUD piece, `width` wide at the left: its texture, pieces
  // laid on it (offsets from its centre, in texture pixels) and texts
  // (each { text, y, size, fill, stroke? } in texture pixels; text may be a
  // function, worked out now)
  // `fraction` (0..1) sizes it to that share of the text column instead of
  // `width`; `center` centres it in the column, with `gapAbove` px above it
  const drawImage = ({
    texture,
    layers = [],
    texts = [],
    width: imageWidth,
    fraction,
    center = false,
    gapAbove = 0,
  }) => {
    // a sprite sheet frame, or a standalone image loaded by loadInfo
    const tex = sheet.textures[texture] ?? (Assets.cache.has(texture) ? Assets.get(texture) : null);
    if (!tex) return; // not loaded: leave it out rather than show a blank
    const image = new Sprite(tex);
    image.anchor.set(0.5);
    layers.forEach((layer) => {
      const piece = new Sprite(sheet.textures[layer.texture]);
      piece.anchor.set(0.5);
      piece.position.set(layer.x, layer.y);
      if (layer.scale) piece.scale.set(layer.scale);
      image.addChild(piece);
    });
    texts.forEach(({ text, y: textY, size, fill, stroke }) => {
      const label = new Text({
        text: typeof text === "function" ? text() : text,
        style: { fontFamily: BODY_FONT, fontWeight: "bold", fontSize: size, fill, stroke },
      });
      label.anchor.set(0.5);
      label.y = textY;
      image.addChild(label);
    });
    const shown = fraction ? width * fraction : Math.min(imageWidth, width);
    image.scale.set(shown / image.texture.width);
    y += gapAbove;
    image.position.set(center ? width / 2 : image.width / 2, y + image.height / 2);
    container.addChild(image);
    y += image.height + 20;
  };

  const drawPaytable = (table) => {
    const { columns, iconSize, payWidth, fontSize, lineHeight, gapAfter } = paytable;
    const counts = [5, 4, 3];
    const cellWidth = width / columns;
    const cellHeight = iconSize + 10 + counts.length * lineHeight + gapAfter;
    const payText = (value, x, rowY, fill) =>
      addText(container, value, x, rowY, 5, {
        fontFamily: BODY_FONT,
        fontWeight: "bold",
        fontSize,
        fill,
        lineHeight,
        align: "left",
      });

    const entries = Object.entries(table);
    entries.forEach(([key, pays], index) => {
      const centre = (index % columns + 0.5) * cellWidth;
      const top = y + Math.floor(index / columns) * cellHeight;

      const frame = SYMBOLS.find((symbol) => symbol.key === key)?.frame;
      const icon = new Sprite(sheet.textures[frame]);
      icon.anchor.set(0.5);
      icon.scale.set(iconSize / icon.texture.height);
      icon.position.set(centre, top + iconSize / 2);
      container.addChild(icon);

      // the count, then its amount left-aligned; the block centred under the
      // icon by its widest amount
      const countWidth = fontSize * 1.2;
      const amounts = counts.map((count, line) =>
        payText(
          formatMoney(pays[count] * Database.totalBet),
          0,
          top + iconSize + 10 + line * lineHeight,
          "#ffffff",
        ),
      );
      // a long amount (crypto) shrinks only if it wouldn't fit
      const room = payWidth - countWidth;
      amounts.forEach((amount) => {
        if (amount.width > room) amount.scale.set(room / amount.width);
      });
      const blockWidth = countWidth + Math.max(...amounts.map((amount) => amount.width));
      const left = centre - blockWidth / 2;
      amounts.forEach((amount, line) => {
        amount.x = left + countWidth;
        payText(String(counts[line]), left, amount.y, "#f7e46c");
      });
    });
    y += Math.ceil(entries.length / columns) * cellHeight;
  };

  // QA #19: every payline as its number beside a 5 x 3 grid of the reels,
  // the cells the line takes lit (rows: 0 top .. 2 bottom per reel), five to
  // a row in landscape and four in portrait
  const drawPaylines = (lines) => {
    const perRow = width >= 900 ? 5 : 4;
    const itemWidth = width / perRow;
    const numberWidth = 44;
    const cell = Math.min(26, Math.floor((itemWidth - numberWidth - 16) / 5.6));
    const gap = Math.max(2, Math.round(cell * 0.18));
    const gridWidth = 5 * cell + 4 * gap;
    const gridHeight = 3 * cell + 2 * gap;
    const itemHeight = gridHeight + 22;
    lines.forEach((rows, index) => {
      const left = (index % perRow) * itemWidth + (itemWidth - numberWidth - gridWidth) / 2;
      const top = y + Math.floor(index / perRow) * itemHeight;
      const number = addText(container, String(index + 1), left + numberWidth - 10, top + gridHeight / 2, 5, {
        fontFamily: BODY_FONT,
        fontWeight: "bold",
        fontSize: 24,
        fill: "#ffffff",
        align: "right",
      });
      number.anchor?.set(1, 0.5);
      const grid = new Graphics();
      for (let reel = 0; reel < 5; reel++) {
        for (let row = 0; row < 3; row++) {
          grid
            .rect(reel * (cell + gap), row * (cell + gap), cell, cell)
            .fill(rows[reel] === row ? 0xf3cf6a : { color: 0xffffff, alpha: 0.18 });
        }
      }
      grid.position.set(left + numberWidth, top);
      container.addChild(grid);
    });
    y += Math.ceil(lines.length / perRow) * itemHeight + 16;
  };

  Object.entries(INFO_PAGES).forEach(([pageKey, page], index) => {
    if (index > 0) y += 55;
    pageTops[pageKey] = y;
    y += paragraph(page.title, 0, width, ...text.title, "#f7e46c") + 20;

    page.blocks.forEach((block) => {
      if (block.rows) {
        block.rows.forEach(drawRow);
        return;
      }
      if (block.paytable) {
        drawPaytable(block.paytable);
        return;
      }
      if (block.image) {
        drawImage(block.image);
        return;
      }
      if (block.paylines) {
        drawPaylines(block.paylines);
        return;
      }
      if (block.title) {
        y += paragraph(block.title, 0, width, ...text.subtitle, "#f7f8b5") + 8;
      }
      // a function: text worked out now (e.g. the bet limits from /init)
      const desc = typeof block.desc === "function" ? block.desc() : block.desc;
      y += paragraph(desc, 0, width, ...text.body, "#ffffff") + 20;
    });
  });

  return { height: y, pageTops };
}

// Game Basics' board picture (frame.png). From the asset CDN like every
// other image; if it isn't uploaded there, the copy bundled with the code
// (src/images/infoFrame.png: Vite serves it without a dev server restart and
// gives it the right path under the build's /S0005/ base). Either way it
// ends up cached as "infoFrame" for drawImage.
const INFO_FRAME_LOCAL = infoFrameUrl;
async function loadInfoFrame() {
  if (Assets.cache.has("infoFrame")) return;
  try {
    await registerAssetBundles();
    if (!(await Assets.load("infoFrame"))) throw new Error("not on the CDN");
  } catch {
    Assets.cache.remove?.("infoFrame");
    try {
      const tex = await Assets.load({ alias: "infoFrameLocal", src: INFO_FRAME_LOCAL });
      if (tex) Assets.cache.set("infoFrame", tex);
    } catch (err) {
      console.warn("info: board picture (frame.png) failed to load", err);
    }
  }
}

export async function loadInfo(gameContainer, isLandscape) {
  const [sheet] = await Promise.all([
    getAutoSheet(),
    loadFonts(),
    loadWildSymbol(),
    // standalone images the pages show (Game Basics' board picture)
    loadInfoFrame(),
  ]);

  const config = isLandscape ? INFO_CONFIG.landscape : INFO_CONFIG.portrait;

  // --------------------------------------------------
  // Remove old popup
  // --------------------------------------------------

  if (_infoContainer && _infoContainer.parent) {
    _infoContainer.parent.removeChild(_infoContainer);

    _infoContainer.destroy({
      children: true,
    });

    _infoContainer = null;
  }

  // --------------------------------------------------
  // Main Info Container
  // --------------------------------------------------

  const infoContainer = new Container();

  infoContainer.zIndex = 100;
  infoContainer.sortableChildren = true;

  // dim the game and swallow clicks behind the popup
  const overlay = new Graphics()
    .rect(0, 0, config.screen.width, config.screen.height)
    .fill({ color: 0x000000, alpha: config.overlayAlpha });
  overlay.eventMode = "static";
  overlay.zIndex = -1;
  infoContainer.addChild(overlay);

  // Background Panel. nineSlice: stretched to width x height with its
  // corners (that many texture pixels) kept their own size
  if (config.panel.nineSlice) {
    const b = config.panel.nineSlice;
    const panel = new NineSliceSprite({
      texture: sheet.textures[config.panel.texture],
      leftWidth: b,
      rightWidth: b,
      topHeight: b,
      bottomHeight: b,
    });
    panel.width = config.panel.width;
    panel.height = config.panel.height;
    panel.position.set(
      config.panel.x - config.panel.width / 2,
      config.panel.y - config.panel.height / 2,
    );
    panel.zIndex = config.panel.z ?? 0;
    panel.eventMode = "static"; // taps on the panel don't reach the game
    infoContainer.addChild(panel);
  } else {
    const panel = addSprite(
      infoContainer,
      sheet.textures[config.panel.texture],
      config.panel.x,
      config.panel.y,
      config.panel.z,
      config.panel.anchor,
      config.panel.scale,
      config.panel.width,
      config.panel.height,
    );
    panel.eventMode = "static"; // taps on the panel don't reach the game
  }

  // optional parts: a missing entry no longer stops the popup opening
  for (const part of [config.slider, config.howToPlay]) {
    if (!part || !sheet.textures[part.texture]) continue;
    addSprite(
      infoContainer,
      sheet.textures[part.texture],
      part.x,
      part.y,
      part.z,
      part.anchor,
      part.scale,
      part.width,
      part.height,
    );
  }
  // --------------------------------------------------
  // CLOSE BUTTON
  // --------------------------------------------------

  const close = addSprite(
    infoContainer,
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
    infoContainer.visible = false;
    // reopening starts again at the top, with the first menu item lit
    _activePage = Object.keys(INFO_PAGES)[0];
  });

  //bg

  // --------------------------------------------------
  // MAIN TITLE
  // --------------------------------------------------

  addText(infoContainer, "HOW TO PLAY", config.title.x, config.title.y, 1000, {
    // as in the design: the logo's serif, warm gold with a dark brown edge
    // (QA #51 asked for a gold title; it was a near-white Arial)
    fontFamily: [FONTS.palatino, "Georgia", "serif"],
    fontSize: config.title.fontSize,
    fill: "#f3cd73",
    anchor: 0.5,
    stroke: "#3b1d06",
    strokeThickness: 5,
  });

  // --------------------------------------------------
  // RULES: all the pages in one scrolling column
  // --------------------------------------------------

  const contentContainer = new Container();
  const contentScale = config.content.scale ?? 1;
  contentContainer.position.set(config.content.x, config.content.y);
  contentContainer.scale.set(contentScale);
  contentContainer.zIndex = 10;
  infoContainer.addChild(contentContainer);

  const { height, pageTops } = buildInfoContent(contentContainer, sheet, {
    width: config.content.width,
    row: config.row,
    paytable: config.paytable,
    text: config.text,
  });

  // --------------------------------------------------
  // LEFT MENU: jumps to a page, and lights up the one being read
  // --------------------------------------------------

  const menuContainer = new Container();
  menuContainer.zIndex = 5;
  infoContainer.addChild(menuContainer);

  const pageKeys = Object.keys(INFO_PAGES);
  const scrollTopOf = (pageKey) => pageTops[pageKey] * contentScale;

  // A short last page can't reach the top of the window, so a page picked
  // from the menu stays lit until the player scrolls.
  let pickedPage = null;
  // the item under the mouse lights up too
  let hoveredPage = null;
  const MENU_TAP_GAP_MS = 300;
  let lastMenuTap = -Infinity;

  const menuItems = pageKeys.map((pageKey, index) => {
    const item = addText(
      menuContainer,
      INFO_PAGES[pageKey].menuTitle,
      config.menu.x,
      config.menu.startY + index * config.menu.gap,
      0,
      {
        // the game's bold face, as in the design (it was Arial)
        fontFamily: BODY_FONT,
        fontSize: config.menu.fontSize,
        fill: config.menu.fill,
        align: "left",
        wordWrapWidth: config.menu.width,
      },
    );
    item.eventMode = "static";
    item.cursor = "pointer";
    item.on("pointerover", () => {
      hoveredPage = pageKey;
      paintMenu();
    });
    item.on("pointerout", () => {
      if (hoveredPage === pageKey) hoveredPage = null;
      paintMenu();
    });
    item.on("pointertap", () => {
      // QA #52: rapid repeat taps count once: the page already picked does
      // nothing, and taps closer together than MENU_TAP_GAP_MS are dropped
      const now = performance.now();
      if (pageKey === pickedPage || now - lastMenuTap < MENU_TAP_GAP_MS) return;
      lastMenuTap = now;
      pickedPage = pageKey;
      scroll.scrollTo(scrollTopOf(pageKey), true);
      showActivePage(0);
    });
    return { pageKey, item };
  });

  function paintMenu() {
    if (infoContainer.destroyed) return;
    menuItems.forEach(({ pageKey, item }) => {
      item.style.fill =
        pageKey === _activePage || pageKey === hoveredPage
          ? config.menu.activeFill
          : config.menu.fill;
    });
  }

  // The page being read is the one whose heading has reached the upper part
  // of the window. The last pages are short, so their headings can't get
  // that high before the scroll ends: over the last screen of scrolling the
  // reading line slides down to the window's bottom, so each of them still
  // lights up in turn (Unfinished Rounds, then Technical Information).
  const viewH = config.view.height;
  // the scroll view's own limit once it exists (it reports while being built)
  let maxScroll = Math.max(0, height * contentScale - viewH);
  function showActivePage(scrollY, atEnd) {
    if (infoContainer.destroyed) return;
    const tail = Math.min(1, Math.max(0, (scrollY - (maxScroll - viewH)) / viewH));
    const readingLine = scrollY + viewH * (0.15 + 0.85 * tail);
    _activePage =
      pickedPage ??
      (atEnd ? pageKeys[pageKeys.length - 1] : null) ??
      pageKeys.findLast((key) => scrollTopOf(key) <= readingLine) ??
      pageKeys[0];
    paintMenu();
  }

  // back where the player was (reopened, or the orientation flipped)
  pickedPage = _activePage;

  const scroll = createScrollView({
    parent: infoContainer,
    content: contentContainer,
    contentHeight: height * contentScale,
    view: config.view,
    bar: config.scrollbar,
    zIndex: 11,
    wheelSpeed: config.wheelSpeed,
    onUserScroll: () => {
      pickedPage = null;
    },
    onScroll: showActivePage,
  });

  maxScroll = scroll.maxScroll;
  scroll.scrollTo(scrollTopOf(_activePage));

  // --------------------------------------------------
  // ADD TO GAME
  // --------------------------------------------------

  gameContainer.addChild(infoContainer);

  _infoContainer = infoContainer;

  return infoContainer;
}
