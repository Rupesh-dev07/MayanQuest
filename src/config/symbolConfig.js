// Every board symbol, in one place. Textures come from the GameTexture
// bundle (Mayan_Json_HASH sheet, alias "autoSheet"); the Spine export for
// each symbol lives in public/Mayan_Json ("icon N" animates N.png, except
// "icon15" which animates 1.png).
//
// `key` is the symbol id the backend sends in the spin grid.
// `spine.hideSlots` lists slots of an export that aren't part of the
// symbol and must never show (stripped at load, symbolAnimation.js).
// `wildSkin` is the Question Spine skin showing this symbol (wildSymbol.js).
// `spine.offset` nudges that symbol's Spine from its static image, in px at
// symbol scale 1 (+x right, +y down). Measured by matching the Spine's
// first win frame to the static image pixel by pixel; symbols without one
// fit at 0, 0. Check with SPINE_FIT_DEBUG below.

// Which of each symbol's Spine animations plays on a winning cell:
// "win" or "idle". Switch to compare them.
export const WIN_SYMBOL_ANIMATION = "idle";

// Which animation the board's symbols loop when the game opens, until the
// first spin: "win" or "idle".
export const OPENING_SYMBOL_ANIMATION = "win";

// Debug: draw every board symbol's Spine over it, frozen and see-through,
// to check the fit (debug/spineFit.js). Set enabled to false for release.
//   alpha      how see-through the Spine is (the static image shows below)
//   animation  "win" or "idle": which animation's pose to freeze
//   time       seconds into that animation to freeze at
export const SPINE_FIT_DEBUG = {
  enabled: false,
  alpha: 0.6,
  animation: "win",
  time: 0,
};

export const SYMBOLS = [
  { key: "A", frame: "1.png", wildSkin: "sym2", spine: { dir: "icon15", file: "icon 15", idle: "Idle", win: "Win" } },
  { key: "B", frame: "14.png", wildSkin: "sym14", spine: { dir: "icon 14_", file: "icon 14_", idle: "idle", win: "win" } },
  { key: "C", frame: "3.png", wildSkin: "sym4", spine: { dir: "icon 3", file: "icon 3", idle: "idle", win: "win" } },
  { key: "D", frame: "4.png", wildSkin: "sym6", spine: { dir: "icon 4", file: "icon 4", idle: "idle", win: "win" } },
  { key: "E", frame: "13.png", wildSkin: "sym10", spine: { dir: "icon 13", file: "icon 13", idle: "idle", win: "win" } },
  { key: "F", frame: "10.png", wildSkin: "sym13", spine: { dir: "icon 10", file: "icon 10", idle: "idle", win: "win" } },
  { key: "G", frame: "7.png", wildSkin: "sym12", spine: { dir: "icon 7_", file: "icon 7_", idle: "idle", win: "win" } },
  { key: "WD", frame: "8.png", wildSkin: "sym5", spine: { dir: "Question", file: "Question", idle: "default", win: "win" } },
  { key: "SC", frame: "2.png", wildSkin: "sym0", spine: { dir: "scatter", file: "scatter", idle: "all_animations", win: "win" } },
];

/**
 * getSymbolTextures — { key: Texture } for every symbol, read from the
 * GameTexture sheet. Symbols missing from the sheet are skipped with a warning.
 */
export function getSymbolTextures(sheet) {
  const textures = {};
  SYMBOLS.forEach(({ key, frame }) => {
    const texture = sheet?.textures?.[frame];
    if (texture) textures[key] = texture;
    else console.warn(`symbolConfig: "${frame}" (${key}) not in GameTexture sheet`);
  });
  return textures;
}
