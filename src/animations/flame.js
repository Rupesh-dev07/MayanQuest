// flame.js — realistic fire burning in the stone cups beside the waterfalls
// (positions in gameConfig `flames`, background pixels).
//
// Each flame plays a looping sprite sheet frame by frame (flame-sheet.png,
// simulated by tools/generateFlameSheet.mjs), with a soft, flickering warm glow
// behind it that lights the cup. The flames start at different frames so the
// two torches don't burn in step.
//
// createFlames returns the layer at once and the sprites appear as soon as the
// sheet has loaded; destroy the layer to stop everything.

import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from "pixi.js";
import gsap from "gsap";
import { assetUrl } from "../utils/assetUrl.js";

const SHEET_URL = assetUrl("/assets/sprites/flame-sheet.png");

// must match tools/generateFlameSheet.mjs
const COLS = 8;
const ROWS = 6;
const CELL_W = 135;
const CELL_H = 192;
const BASE_Y = 0.94; // the flame's base, as a fraction of the cell's height

const FRAME_COUNT = COLS * ROWS;
const FPS = 24; // one loop = 48 frames = 2 seconds; lower is slower
const FLAME_ALPHA = 0.93; // 1 = solid, lower = more see-through
const FLAME_LIGHT = 0.15; // extra glow added on top; higher = brighter, 0 = none

// a soft round warm glow
let _glow = null;
function glowTexture() {
  if (_glow) return _glow;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,210,130,1)");
  g.addColorStop(0.4, "rgba(255,140,40,0.5)");
  g.addColorStop(1, "rgba(255,90,20,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _glow = Texture.from(c);
  return _glow;
}

// the sheet's frames, cut once and shared by every flame
let _frames = null;
const loadFrames = () =>
  (_frames ??= Assets.load(SHEET_URL)
    .then(({ source }) =>
      Array.from(
        { length: FRAME_COUNT },
        (_, i) =>
          new Texture({
            source,
            frame: new Rectangle((i % COLS) * CELL_W, Math.floor(i / COLS) * CELL_H, CELL_W, CELL_H),
          }),
      ),
    )
    .catch((err) => {
      console.error("flame: sprite sheet failed to load", err);
      _frames = null;
      return null;
    }));

function buildFlame(layer, cfg, frames) {
  // cfg.h is the height of the sheet's cell on screen; width follows
  const scale = cfg.h / CELL_H;
  const seed = Math.random() * 6;
  let time = Math.random() * 10;

  // warm glow lighting the cup, behind the flame (additive)
  const glowW = CELL_W * scale * 1.9;
  const glowH = cfg.h * 1.25;
  const glow = new Sprite(glowTexture());
  glow.anchor.set(0.5);
  glow.position.set(cfg.x, cfg.y - cfg.h * 0.32);
  glow.blendMode = "add";
  layer.addChild(glow);

  const flame = new Sprite(frames[0]);
  flame.anchor.set(0.5, BASE_Y);
  flame.position.set(cfg.x, cfg.y);
  flame.scale.set(scale);
  flame.alpha = FLAME_ALPHA;

  // the same frame added on top as light: brighter without looking thicker
  const light = new Sprite(frames[0]);
  light.anchor.set(0.5, BASE_Y);
  light.position.set(cfg.x, cfg.y);
  light.scale.set(scale);
  light.alpha = FLAME_LIGHT;
  light.blendMode = "add";

  const fire = new Container();
  fire.addChild(flame, light);
  layer.addChild(fire);

  // nothing shows below the cup's front lip, so the fire burns inside the cup
  const halfW = (CELL_W * scale) / 2;
  const { lipY, lipDepth } = cfg;
  const mask = new Graphics()
    .rect(cfg.x - halfW, cfg.y - cfg.h * 1.1, halfW * 2, cfg.h * 1.1 + lipY - lipDepth - cfg.y)
    .fill(0xffffff)
    .ellipse(cfg.x, lipY - lipDepth, halfW, lipDepth)
    .fill(0xffffff);
  layer.addChild(mask);
  fire.mask = mask;

  return (dt) => {
    time += dt;
    flame.texture = light.texture = frames[Math.floor(time * FPS) % FRAME_COUNT];
    // the glow breathes with the flame
    glow.alpha = 0.5 + 0.14 * Math.sin(time * 9 + seed) + 0.08 * Math.sin(time * 23);
    glow.scale.set((glowW * (0.94 + 0.08 * Math.sin(time * 7 + seed))) / 128, glowH / 128);
  };
}

/**
 * createFlames — adds a layer to `parent` that animates flames in the cups
 * listed in `configs`. Returns the layer.
 */
export function createFlames(parent, configs, index = 2) {
  const layer = new Container();
  layer.label = "flames";
  layer.eventMode = "none";
  parent.addChildAt(layer, Math.min(index, parent.children.length));

  let steps = [];
  loadFrames().then((frames) => {
    if (!frames || layer.destroyed) return;
    steps = (configs ?? []).map((cfg) => buildFlame(layer, cfg, frames));
  });

  const tick = () => {
    if (layer.destroyed) return;
    const dt = Math.min(0.05, gsap.ticker.deltaRatio() / 60);
    steps.forEach((step) => step(dt));
  };
  gsap.ticker.add(tick);
  layer.on("destroyed", () => gsap.ticker.remove(tick));
  return layer;
}
