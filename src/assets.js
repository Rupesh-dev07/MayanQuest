import { Assets } from "pixi.js";
import { SYMBOLS } from "./config/symbolConfig.js";
import { assetUrl } from "./utils/assetUrl.js";

// Every asset the game loads is registered here, as a bundle. Code never
// loads a file by its path: it loads a bundle (or an alias from one) and
// reads textures out of it.
//
//   GameTexture  — the sprite sheet; every UI / symbol texture is a frame in it
//   Backgrounds  — full-screen backgrounds (too big for the sheet)
//   SymbolSpines — each symbol's Spine skeleton + atlas
//   WinEffect    — Spine effect played over winning symbols
//   WildSymbol   — Question Spine shown in place of WD symbols
//   Scatter      — Spine played over SC symbols when free spins trigger
//   winLine      — payline animations (config/winLineConfig.js)
//   Fonts        — fonts used by Pixi Text
//   commonImages — standalone images
//   Gonzo        — character Spine (~13 MB, 20 atlas pages)
//
// Bundles load in three tiers:
//   boot      — awaited before the loader hides: this orientation's
//               background, GameTexture, Fonts (GameCanvas init)
//   deferred  — fetched in the background once the game is on screen
//               (backgroundLoadRest)
//   on demand — never fetched up front; loaded the first time a feature
//               needs it and unloaded when idle (assetsHandler/onDemandAssets.js)

// Background aliases (Backgrounds bundle)
export const BACKGROUNDS = {
  landscape: "bgLandscape",
  portrait: "bgPortrait",
  bonusLandscape: "bgBonusLandscape", // shown while a scatter / bonus round runs
  bonusPortrait: "bgBonusPortrait",
};

// Font family names (Fonts bundle) — use these as `fontFamily` in Text styles
export const FONTS = {
  robotoBold: "Roboto-Bold",
  palatino: "PalatinoLinotype",
};

// Spine aliases for a symbol key (SymbolSpines bundle)
export const symbolSpineAliases = (key) => ({
  skeleton: `symbolSpine_${key}`,
  atlas: `symbolAtlas_${key}`,
});

// Win effect Spine aliases (WinEffect bundle)
export const WIN_EFFECT = {
  skeleton: "winEffectSkeleton",
  atlas: "winEffectAtlas",
};

// Question Spine aliases (WildSymbol bundle)
export const WILD_SYMBOL = {
  skeleton: "wildSymbolSkeleton",
  atlas: "wildSymbolAtlas",
};

// Scatter Spine aliases (Scatter bundle), played on a free spin trigger
export const SCATTER = {
  skeleton: "scatterSkeleton",
  atlas: "scatterAtlas",
};

// Gonzo character Spine aliases (Gonzo bundle, on demand)
export const GONZO = {
  bundle: "Gonzo",
  skeleton: "gonzoSkeleton",
  atlas: "gonzoAtlas",
};

// Gonzo's file URLs
export const GONZO_FILES = {
  skeleton: assetUrl("/assets/spines/gonzo/gonzo.1e9dc890.json"),
  atlas: assetUrl("/assets/spines/gonzo/gonzo.1e9dc890.atlas"),
};

let bundlesRegistered = false;

export async function registerAssetBundles() {
  if (bundlesRegistered) return "GameTexture";

  Assets.addBundle("GameTexture", [
    {
      alias: "autoSheet",
      src: assetUrl("/assets/spritesheets/Mayan_Json_HASH.json"),
    },
  ]);

  Assets.addBundle("Backgrounds", [
    {
      alias: BACKGROUNDS.landscape,
      src: assetUrl("/assets/sprites/background/BG.webp"),
    },
    {
      alias: BACKGROUNDS.portrait,
      src: assetUrl("/assets/sprites/background/M-Bg.webp"),
    },
    {
      alias: BACKGROUNDS.bonusLandscape,
      src: assetUrl("/assets/sprites/background/BG2.webp"),
    },
    {
      alias: BACKGROUNDS.bonusPortrait,
      src: assetUrl("/assets/sprites/background/M-Bg2.webp"),
    },
  ]);

  Assets.addBundle(
    "SymbolSpines",
    SYMBOLS.flatMap(({ key, spine: { dir, file } }) => {
      const path = `/assets/spines/${encodeURIComponent(dir)}/${encodeURIComponent(file)}`;
      const { skeleton, atlas } = symbolSpineAliases(key);
      return [
        { alias: skeleton, src: assetUrl(`${path}.json`) },
        { alias: atlas, src: assetUrl(`${path}.atlas`) },
      ];
    }),
  );

  Assets.addBundle("WinEffect", [
    {
      alias: WIN_EFFECT.skeleton,
      src: assetUrl("/assets/spines/Effect/Effect.json"),
    },
    {
      alias: WIN_EFFECT.atlas,
      src: assetUrl("/assets/spines/Effect/Effect.atlas"),
    },
  ]);

  Assets.addBundle("WildSymbol", [
    {
      alias: WILD_SYMBOL.skeleton,
      src: assetUrl("/assets/spines/Question/Question.json"),
    },
    {
      alias: WILD_SYMBOL.atlas,
      src: assetUrl("/assets/spines/Question/Question.atlas"),
    },
  ]);

  Assets.addBundle("Scatter", [
    {
      alias: SCATTER.skeleton,
      src: assetUrl("/assets/spines/scatter/scatter.json"),
    },
    {
      alias: SCATTER.atlas,
      src: assetUrl("/assets/spines/scatter/scatter.atlas"),
    },
  ]);

  Assets.addBundle(GONZO.bundle, [
    { alias: GONZO.skeleton, src: GONZO_FILES.skeleton },
    { alias: GONZO.atlas, src: GONZO_FILES.atlas },
  ]);

  Assets.addBundle("Fonts", [
    {
      alias: "fontRobotoBold",
      src: assetUrl("/assets/fonts/Roboto-Bold.ttf"),
      data: { family: FONTS.robotoBold },
    },
    {
      alias: "fontPalatino",
      src: assetUrl("/assets/fonts/PalatinoLinotype.ttf"),
      data: { family: FONTS.palatino },
    },
  ]);

  // off until the line art is ready
  // Assets.addBundle("winLine", [
  //   {
  //     alias: "winLineSpine",
  //     src: assetUrl("/assets/spines/win_lines/win_lines.json"),
  //   },
  //   {
  //     alias: "winLineAtlas",
  //     src: assetUrl("/assets/spines/win_lines/win_lines.atlas"),
  //   },
  // ]);

  Assets.addBundle("commonImages", [
    {
      alias: "blackBg",
      src: assetUrl("/assets/sprites/background/bg-transp.png"),
    },
    // the board picture in How To Play > Game Basics (info.jsx)
    {
      alias: "infoFrame",
      src: assetUrl("/assets/sprites/background/frame.png"),
    },
    // Add more standalone images here
    // {
    //   alias: "coin",
    //   src: assetUrl("/assets/common/img/coin.png"),
    // },
  ]);

  bundlesRegistered = true;

  return "GameTexture";
}

/** getGameTexture — the GameTexture sprite sheet (loads it on first call). */
export async function getGameTexture() {
  await registerAssetBundles();
  const bundle = await Assets.loadBundle("GameTexture");
  return bundle.autoSheet;
}

/**
 * getTexture — one frame from the GameTexture sheet, e.g. getTexture("spin.png").
 * The sheet must already be loaded (await getGameTexture() first).
 */
export function getTexture(name) {
  const texture = Assets.get("autoSheet")?.textures[name];
  if (!texture) console.warn(`GameTexture: no frame named "${name}"`);
  return texture;
}

/**
 * backgroundLoadRest — once the game is on screen, fetch everything the first
 * frame did not need (other / bonus backgrounds, Spines) while the player is
 * idle. A later Assets.load of the same alias picks up the in-flight request.
 */
export async function backgroundLoadRest() {
  await registerAssetBundles();
  Assets.backgroundLoadBundle([
    "SymbolSpines",
    "WinEffect",
    "WildSymbol",
    "Scatter",
    "Backgrounds",
  ]);
}

/** loadFonts — loads the Fonts bundle once; safe to call from anywhere. */
let fontsPromise = null;
export function loadFonts() {
  fontsPromise ??= registerAssetBundles()
    .then(() => Assets.loadBundle("Fonts"))
    .catch((err) => console.error("Fonts bundle failed to load", err));
  return fontsPromise;
}
