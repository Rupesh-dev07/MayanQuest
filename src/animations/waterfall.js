// waterfall.js — real flowing water pouring from the stone faces in the
// background (positions in gameConfig `waterfalls`, background pixels).
//
// Each fall is a single sprite whose shape is the painted stream (an arch
// out of the mouth that narrows, then widens), with a GPU fragment shader
// that draws the water: scrolling domain-warped noise for turbulence, a
// bright core shading to blue edges, highlight threads, foam at the lip and
// a soft fade into mist at the bottom. A small pool of recycled puffs makes
// the splash where it lands. Nothing is allocated per frame.
//
// createWaterfalls returns the layer; destroy it to stop everything.

import { BlurFilter, Container, Filter, GlProgram, Sprite, Texture } from "pixi.js";
import gsap from "gsap";

const FOAM_RATE = 16; // splash puffs per second per fall
const WISP_RATE = 11; // drifting spray wisps per second, scattered along the fall
const POOL = 46; // recycled puffs per fall (splash + wisps)

const rand = (a, b) => a + Math.random() * (b - a);

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// the fall's outline, as a half width for each row: the mouth width at the
// top, growing linearly to the wider base. topW = mouth width, bottomW = base.
function fallHalfWidth(y, h, topW, bottomW) {
  const minHalf = topW / 2;
  const maxHalf = bottomW / 2;
  // a small rounded cap right at the mouth
  const capH = topW * 0.5;
  let base = minHalf;
  if (y < capH) {
    const k = (capH - y) / capH;
    base = minHalf * Math.sqrt(Math.max(0, 1 - k * k));
  }
  // linear growth from mouth to base
  const t = y / (h - 1);
  return base + (maxHalf - minHalf) * t;
}

// the stream's shape, in the sprite's alpha (white rgb). The shader reads
// this alpha as the water's outline, so its soft, slightly wavy edges keep
// the fall from ever looking like a flat rectangle.
function shapeTexture(w, h, topW, bottomW) {
  const c = canvas(w, h);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(c.width, c.height);
  const feather = Math.max(4, w * 0.17); // soft, spread-out edges
  for (let y = 0; y < c.height; y++) {
    const t = y / (c.height - 1);
    const half = fallHalfWidth(y, c.height, topW, bottomW);
    const vy = Math.min(1, (1 - t) / 0.3); // fade out into the mist near the bottom
    for (let x = 0; x < c.width; x++) {
      const d = Math.abs(x + 0.5 - c.width / 2);
      const hx = Math.max(0, Math.min(1, (half - d) / feather));
      const a = Math.round(255 * hx * vy);
      const i = (y * c.width + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = a; // premultiplied white
      img.data[i + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  return Texture.from(c);
}

// a soft round puff for the splash / mist
let _puff = null;
function puffTexture() {
  if (_puff) return _puff;
  const c = canvas(64, 64);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(236,248,255,1)");
  g.addColorStop(0.45, "rgba(188,224,245,0.5)");
  g.addColorStop(1, "rgba(150,205,235,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _puff = Texture.from(c);
  return _puff;
}

// ---- the water shader -------------------------------------------------

const VERT = `in vec2 aPosition;
out vec2 vTextureCoord;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
vec4 filterVertexPosition(void){
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  return vec4(position, 0.0, 1.0);
}
vec2 filterTextureCoord(void){
  return aPosition * (uOutputFrame.zw * uInputSize.zw);
}
void main(void){
  gl_Position = filterVertexPosition();
  vTextureCoord = filterTextureCoord();
}`;

const FRAG = `in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform float uTime;
uniform float uAspect;
uniform float uSpeed;
uniform float uSeed;

float hash(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5;
  for(int i = 0; i < 5; i++){ s += a * vnoise(p); p *= 2.03; a *= 0.5; }
  return s;
}

void main(void){
  float shape = texture(uTexture, vTextureCoord).a;
  if(shape <= 0.002){ finalColor = vec4(0.0); return; }

  float t = uTime;
  vec2 uv = vec2(vTextureCoord.x, vTextureCoord.y * uAspect);

  // a very small domain warp -> only a faint inner shimmer, no snaking
  float warp = fbm(vec2(uv.x * 4.5 + uSeed, uv.y * 2.2 - t * 0.4));

  // the main falling striations: straight vertical runs scrolling down
  float streak = fbm(vec2(uv.x * 8.5 + (warp - 0.5) * 0.25 + uSeed * 9.0,
                          uv.y * 7.5 - t * uSpeed));
  // finer, faster threads on top
  float fine = vnoise(vec2(uv.x * 34.0 + (warp - 0.5) * 0.4,
                           uv.y * 17.0 - t * uSpeed * 1.6));
  float b = streak * 0.62 + fine * 0.42;

  // across the stream: a touch darker/bluer at the feathered edges
  float cx = vTextureCoord.x;
  // (smoothstep needs edge0 < edge1: reversed edges are undefined in GLSL and
  // come out black on some GPUs, so a falling edge is written as 1 - smoothstep)
  float core = smoothstep(0.0, 0.3, cx) * (1.0 - smoothstep(0.65, 1.0, cx));
  float lit = clamp(b * 0.6 + core * 0.5, 0.0, 1.0);

  // pale blue body, only slightly deeper at the edges (not a dark blue)
  vec3 deep = vec3(0.66, 0.79, 0.88);
  vec3 lite = vec3(0.95, 0.99, 1.0);
  vec3 col = mix(deep, lite, lit);

  // a brighter running highlight line left of centre, where the light hits
  float band = 1.0 - smoothstep(0.0, 0.16, abs(cx - 0.40));
  float shimmer = 0.5 + 0.5 * streak;
  col += band * shimmer * 0.16;

  // fine bright threads catching the light
  float hl = smoothstep(0.80, 0.97, b + core * 0.12);
  col += hl * 0.18;

  // foam where it leaves the lip
  float topFoam = (1.0 - smoothstep(0.0, 0.09, vTextureCoord.y)) * (0.45 + 0.55 * fine);
  col = mix(col, vec3(1.0), clamp(topFoam, 0.0, 1.0) * 0.5);

  // denser water: a high base opacity so it reads as a thick, full stream,
  // lifting a little more on the lit threads
  float alpha = shape * (0.84 + 0.16 * lit);
  finalColor = vec4(col * alpha, alpha); // premultiplied
}`;

let _glProgram = null;
function waterProgram() {
  // highp: the noise's hash loses its pattern at a true 16-bit mediump.
  // Pixi falls back to mediump where highp isn't supported.
  _glProgram ??= GlProgram.from({
    vertex: VERT,
    fragment: FRAG,
    name: "waterfall",
    preferredFragmentPrecision: "highp",
  });
  return _glProgram;
}

function buildFall(layer, cfg) {
  const topW = cfg.topWidth;
  const bottomW = cfg.bottomWidth;
  const w = Math.max(topW, bottomW) + 10;
  const h = cfg.bottom - cfg.top;
  const left = cfg.x - w / 2;
  const speed = cfg.speed ?? 300;

  const shapeTex = shapeTexture(w, h, topW, bottomW);

  // a soft, blurred haze around the stream that slowly drifts, so the fall
  // reads spread-out and airy instead of a hard compact column
  const haze = new Sprite(shapeTex);
  haze.anchor.set(0.5, 0);
  haze.position.set(cfg.x, cfg.top);
  haze.tint = 0xd4e6f3;
  haze.alpha = 0.22;
  haze.scale.set(2.0, 1.03);
  haze.filters = [new BlurFilter({ strength: 8, quality: 3 })];
  layer.addChild(haze);

  // the water itself: one sprite (its alpha is the stream shape) + shader
  const water = new Sprite(shapeTex);
  water.position.set(left, cfg.top);
  const filter = new Filter({
    glProgram: waterProgram(),
    resources: {
      waterUniforms: {
        uTime: { value: Math.random() * 20, type: "f32" },
        uAspect: { value: h / w, type: "f32" },
        uSpeed: { value: speed / 48, type: "f32" },
        uSeed: { value: Math.random() * 5, type: "f32" },
      },
    },
  });
  filter.padding = 2;
  water.filters = [filter];
  layer.addChild(water);
  const uniforms = filter.resources.waterUniforms.uniforms;

  // splash + mist where it lands
  const foam = new Container();
  layer.addChild(foam);
  const mist = new Sprite(puffTexture());
  mist.anchor.set(0.5);
  mist.position.set(cfg.x, cfg.bottom - bottomW * 0.2);
  mist.width = bottomW * 2.4;
  mist.height = bottomW * 2.0;
  mist.tint = 0xcfe2f1;
  mist.alpha = 0.42;
  foam.addChild(mist);

  // a fixed pool of puffs, recycled (no per-frame allocation)
  const puffs = [];
  for (let i = 0; i < POOL; i++) {
    const p = new Sprite(puffTexture());
    p.anchor.set(0.5);
    p.visible = false;
    foam.addChild(p);
    puffs.push({ p, active: false, s0: 0, vx: 0, vy: 0, life: 1, age: 0, maxA: 0.3, grow: 1.4 });
  }
  const activate = (x, y, s0, vx, vy, life, maxA, grow) => {
    const f = puffs.find((q) => !q.active);
    if (!f) return;
    f.active = true;
    f.age = 0;
    f.life = life;
    f.s0 = s0;
    f.vx = vx;
    f.vy = vy;
    f.maxA = maxA;
    f.grow = grow;
    f.p.visible = true;
    f.p.position.set(x, y);
    f.p.scale.set(s0);
    f.p.alpha = 0;
  };
  // the splash bursting up where it lands
  const spawnSplash = () =>
    activate(
      cfg.x + rand(-0.45, 0.45) * bottomW,
      cfg.bottom - rand(0, 10),
      (bottomW * rand(0.2, 0.32)) / 64,
      rand(-45, 45),
      rand(-90, -30),
      rand(0.55, 1.05),
      0.3,
      1.4,
    );
  // faint spray drifting off the sides along the length of the fall
  const spawnWisp = () => {
    const ty = rand(0.22, 0.95);
    const half = fallHalfWidth(ty * h, h, topW, bottomW);
    const side = Math.random() < 0.5 ? -1 : 1;
    activate(
      cfg.x + side * half * rand(0.2, 1.0),
      cfg.top + ty * h,
      (half * rand(0.7, 1.3)) / 64,
      side * rand(5, 20),
      rand(8, 36),
      rand(1.0, 1.9),
      0.14,
      1.9,
    );
  };

  let owed = 0;
  let owedW = 0;
  let time = Math.random() * 10;

  return (dt) => {
    time += dt;
    uniforms.uTime += dt;
    mist.alpha = 0.4 + 0.06 * Math.sin(time * 2.3);

    // the haze drifts and breathes around the stream
    haze.x = cfg.x + Math.sin(time * 0.7) * (w * 0.1);
    haze.scale.x = 2.0 + 0.3 * Math.sin(time * 0.55 + 1);
    haze.alpha = 0.19 + 0.07 * Math.sin(time * 1.2);

    owed += FOAM_RATE * dt;
    for (; owed >= 1; owed--) spawnSplash();
    owedW += WISP_RATE * dt;
    for (; owedW >= 1; owedW--) spawnWisp();

    for (let i = 0; i < puffs.length; i++) {
      const f = puffs[i];
      if (!f.active) continue;
      f.age += dt;
      const k = f.age / f.life;
      if (k >= 1) {
        f.active = false;
        f.p.visible = false;
        continue;
      }
      f.p.x += f.vx * dt;
      f.p.y += f.vy * dt;
      f.vy += 40 * dt;
      f.p.scale.set(f.s0 * (1 + f.grow * k));
      f.p.alpha = f.maxA * Math.min(1, k / 0.15) * (1 - k);
    }
  };
}

/**
 * createWaterfalls — adds a layer to `parent` (just above the background)
 * that animates the falls in `configs`. Returns the layer.
 */
export function createWaterfalls(parent, configs, index = 1) {
  const layer = new Container();
  layer.label = "waterfalls";
  layer.eventMode = "none";
  parent.addChildAt(layer, Math.min(index, parent.children.length));
  const steps = (configs ?? []).map((cfg) => buildFall(layer, cfg));
  const tick = () => {
    if (layer.destroyed) return;
    const dt = Math.min(0.05, gsap.ticker.deltaRatio() / 60);
    steps.forEach((step) => step(dt));
  };
  gsap.ticker.add(tick);
  layer.on("destroyed", () => gsap.ticker.remove(tick));
  return layer;
}
