// coinShower.js — coins raining down over the screen (free spin outro),
// made from the game's coin image (public/assets/sprites/coin.png).
//
//   const shower = await startCoinShower(parent, width, height);
//   ...
//   await shower.stop(); // no new coins; resolves once the last has fallen
//
// Each coin falls with a slight drift and "spins" by squashing its width.

import { Assets, Container, Sprite } from "pixi.js";
import gsap from "gsap";
import { assetUrl } from "../utils/assetUrl.js";

const COIN_URL = assetUrl("/assets/sprites/coin.png");
const COINS_PER_SECOND = 28;
const FALL_SECONDS_MIN = 1.4;
const FALL_SECONDS_MAX = 2.4;
const SIZE_MIN_PX = 48; // coin width on screen (the image itself is small)
const SIZE_MAX_PX = 92;

let texturePromise = null;
const loadCoin = () =>
  (texturePromise ??= Assets.load(COIN_URL).catch((err) => {
    console.error("coinShower: coin image failed to load", err);
    texturePromise = null;
    return null;
  }));

const between = (a, b) => a + Math.random() * (b - a);

// ── fireworks: bursts of coins that fly out of a point and fall ────────
const BURSTS_PER_SECOND = 4;
const COINS_PER_BURST_MIN = 22;
const COINS_PER_BURST_MAX = 34;
const BURST_SPEED_MIN = 450; // px/s, outwards from the burst point
const BURST_SPEED_MAX = 1100;
const BURST_UPWARD_BIAS = 380; // px/s added upwards, so a burst blooms up first
const BURST_SPREAD_X = 380; // burst points scatter this far either side of the origin
const BURST_SPREAD_Y = 140;
const GRAVITY = 1500; // px/s²
const FIREWORK_SIZE_MIN_PX = 40;
const FIREWORK_SIZE_MAX_PX = 84;

/**
 * startCoinFireworks — coin fireworks: several times a second a burst of
 * coins bursts out of a point near `getOrigin()` (read at each burst, so it
 * can follow Gonzo), each coin flying out and falling under gravity, spinning
 * as it goes, until it drops off the bottom of a `height`-tall screen. The
 * layer sits at `zIndex` in `parent`. Returns { stop() } — stop() ends the
 * bursts and resolves once the last coin has fallen away.
 */
export async function startCoinFireworks(parent, getOrigin, height, zIndex = 0) {
  const texture = await loadCoin();
  const layer = new Container();
  layer.label = "coin-fireworks";
  layer.eventMode = "none";
  layer.zIndex = zIndex;
  parent.addChild(layer);

  if (!texture) {
    return { stop: () => (layer.destroy({ children: true }), Promise.resolve()) };
  }

  const coins = []; // { sprite, vx, vy, spin, flip, size, phase }
  let stopped = false;
  let onEmpty = null;

  const burst = () => {
    const origin = getOrigin();
    if (!origin) return;
    const cx = origin.x + between(-BURST_SPREAD_X, BURST_SPREAD_X);
    const cy = origin.y + between(-BURST_SPREAD_Y, BURST_SPREAD_Y);
    const count = Math.round(between(COINS_PER_BURST_MIN, COINS_PER_BURST_MAX));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + between(-0.2, 0.2);
      const speed = between(BURST_SPEED_MIN, BURST_SPEED_MAX);
      const sprite = new Sprite(texture);
      sprite.anchor.set(0.5);
      const size = between(FIREWORK_SIZE_MIN_PX, FIREWORK_SIZE_MAX_PX) / texture.width;
      sprite.scale.set(size);
      sprite.position.set(cx, cy);
      sprite.rotation = between(-Math.PI, Math.PI);
      layer.addChild(sprite);
      coins.push({
        sprite,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - BURST_UPWARD_BIAS,
        spin: between(-6, 6), // rad/s
        flip: between(8, 16), // how fast the "coin turning" squash cycles
        phase: between(0, Math.PI * 2),
        size,
      });
    }
  };

  const step = () => {
    const dt = Math.min(0.05, gsap.ticker.deltaRatio() / 60);
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.vy += GRAVITY * dt;
      c.sprite.x += c.vx * dt;
      c.sprite.y += c.vy * dt;
      c.sprite.rotation += c.spin * dt;
      c.phase += c.flip * dt;
      c.sprite.scale.x = c.size * Math.cos(c.phase); // turning over
      if (c.sprite.y > height + 120) {
        c.sprite.destroy();
        coins.splice(i, 1);
      }
    }
    if (stopped && coins.length === 0) onEmpty?.();
  };
  gsap.ticker.add(step);

  const spawner = gsap.to(
    {},
    { duration: 1 / BURSTS_PER_SECOND, repeat: -1, onRepeat: burst },
  );
  burst();

  return {
    stop() {
      if (stopped) return Promise.resolve();
      stopped = true;
      spawner.kill();
      return new Promise((resolve) => {
        onEmpty = () => {
          onEmpty = null;
          gsap.ticker.remove(step);
          layer.destroy({ children: true });
          resolve();
        };
        if (coins.length === 0) onEmpty();
      });
    },
  };
}

// ── fountain: coins spray up out of a point (the hat) and rain back down ─
const FOUNTAIN_RATE_START = 28; // coins per second at the start...
const FOUNTAIN_RATE_END = 99; // ...rising to this (it builds up)
const FOUNTAIN_RAMP_SECONDS = 3;
const FOUNTAIN_SPEED_MIN = 950; // px/s, launch speed
const FOUNTAIN_SPEED_MAX = 1250;
// radians either side of straight up: a narrow column, so the coins come
// straight back down onto the spot below (Gonzo's hat)
const FOUNTAIN_SPREAD = 0.066;
const FOUNTAIN_ORIGIN_JITTER = 12; // px around the origin a coin leaves from
const FOUNTAIN_GRAVITY = 1700; // px/s²
const FOUNTAIN_SIZE_MIN_PX = 30;
const FOUNTAIN_SIZE_MAX_PX = 70;
// the hat's opening: coins this close to the catch point vanish into it
const CATCH_HALF_WIDTH_PX = 90;
const CATCH_DEPTH_PX = 60;

/**
 * startCoinFountain — coins spray up out of `getOrigin()` (read for every
 * coin, so it follows Gonzo's hat), fan out a little, and rain back down
 * under gravity, spinning and turning over, until they drop off the bottom
 * of a `height`-tall screen. The spray builds up over the first seconds.
 * The layer sits at `zIndex` in `parent`. `getCatch()` may give a point
 * (Gonzo's hat) that falling coins disappear into when they reach it, or
 * null while there is nothing to catch them. Returns { stop() } — stop()
 * ends the spray and resolves once the last coin is gone.
 */
export async function startCoinFountain(
  parent,
  getOrigin,
  height,
  zIndex = 0,
  getCatch = () => null,
  { sizeScale = 1 } = {}, // coin size multiplier (smaller in landscape)
) {
  // `height` may be a function: the screen can turn while coins fly
  const floor = typeof height === "function" ? height : () => height;
  const texture = await loadCoin();
  const layer = new Container();
  layer.label = "coin-fountain";
  layer.eventMode = "none";
  layer.zIndex = zIndex;
  parent.addChild(layer);

  if (!texture) {
    return { stop: () => (layer.destroy({ children: true }), Promise.resolve()) };
  }

  const coins = []; // { sprite, vx, vy, spin, flip, phase, size }
  let stopped = false;
  let onEmpty = null;
  let elapsed = 0;
  let owed = 0; // fractional coins carried between frames

  const launch = (origin) => {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    const size =
      (between(FOUNTAIN_SIZE_MIN_PX, FOUNTAIN_SIZE_MAX_PX) * sizeScale) / texture.width;
    sprite.scale.set(size);
    sprite.position.set(
      origin.x + between(-FOUNTAIN_ORIGIN_JITTER, FOUNTAIN_ORIGIN_JITTER),
      origin.y + between(-FOUNTAIN_ORIGIN_JITTER, FOUNTAIN_ORIGIN_JITTER) * 0.5,
    );
    sprite.rotation = between(-Math.PI, Math.PI);
    layer.addChild(sprite);
    // straight up, fanned out; the spread is weighted to the middle
    const angle =
      -Math.PI / 2 + ((between(-1, 1) + between(-1, 1)) / 2) * FOUNTAIN_SPREAD * 2;
    const speed = between(FOUNTAIN_SPEED_MIN, FOUNTAIN_SPEED_MAX);
    coins.push({
      sprite,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: between(-7, 7),
      flip: between(9, 18),
      phase: between(0, Math.PI * 2),
      size,
    });
  };

  const step = () => {
    const dt = Math.min(0.05, gsap.ticker.deltaRatio() / 60);
    if (!stopped) {
      elapsed += dt;
      const ramp = Math.min(1, elapsed / FOUNTAIN_RAMP_SECONDS);
      owed +=
        (FOUNTAIN_RATE_START + (FOUNTAIN_RATE_END - FOUNTAIN_RATE_START) * ramp) * dt;
      const origin = owed >= 1 ? getOrigin() : null;
      for (; owed >= 1; owed--) if (origin) launch(origin);
    }
    const hat = getCatch();
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      // falling onto the hat: in it goes
      if (
        hat &&
        c.vy > 0 &&
        c.sprite.y >= hat.y &&
        c.sprite.y <= hat.y + CATCH_DEPTH_PX &&
        Math.abs(c.sprite.x - hat.x) <= CATCH_HALF_WIDTH_PX
      ) {
        c.sprite.destroy();
        coins.splice(i, 1);
        continue;
      }
      c.vy += FOUNTAIN_GRAVITY * dt;
      c.sprite.x += c.vx * dt;
      c.sprite.y += c.vy * dt;
      c.sprite.rotation += c.spin * dt;
      c.phase += c.flip * dt;
      c.sprite.scale.x = c.size * Math.cos(c.phase); // turning over
      if (c.sprite.y > floor() + 120) {
        c.sprite.destroy();
        coins.splice(i, 1);
      }
    }
    if (stopped && coins.length === 0) onEmpty?.();
  };
  gsap.ticker.add(step);

  return {
    stop() {
      if (stopped) return Promise.resolve();
      stopped = true;
      return new Promise((resolve) => {
        onEmpty = () => {
          onEmpty = null;
          gsap.ticker.remove(step);
          layer.destroy({ children: true });
          resolve();
        };
        if (coins.length === 0) onEmpty();
      });
    },
  };
}

const STREAM_COINS_PER_SECOND = 16;
const STREAM_SPREAD_PX = 70; // how far either side of the target a coin starts
const STREAM_FALL_MIN = 0.7; // seconds from the top to the target
const STREAM_FALL_MAX = 1.0;

/**
 * startCoinStream — coins pour from above `getTarget()` (a point in
 * `parent`, read every frame so a moving target is followed — Gonzo's hat)
 * in one narrow column, and vanish into it. The layer sits at `zIndex`.
 * Returns { stop() } — stop() ends the spawning and resolves once every
 * coin in the air has landed.
 */
export async function startCoinStream(parent, getTarget, zIndex = 0) {
  const texture = await loadCoin();
  const layer = new Container();
  layer.label = "coin-stream";
  layer.eventMode = "none";
  layer.zIndex = zIndex;
  parent.addChild(layer);

  if (!texture) {
    return { stop: () => (layer.destroy({ children: true }), Promise.resolve()) };
  }

  let falling = 0;
  let stopped = false;
  let onEmpty = null;

  const drop = () => {
    const target = getTarget();
    if (!target) return;
    const coin = new Sprite(texture);
    coin.anchor.set(0.5);
    const size = between(SIZE_MIN_PX, SIZE_MAX_PX) / texture.width;
    coin.scale.set(size);
    const startX = target.x + between(-STREAM_SPREAD_PX, STREAM_SPREAD_PX);
    const startY = -texture.height * size;
    coin.position.set(startX, startY);
    coin.rotation = between(-0.6, 0.6);
    layer.addChild(coin);
    falling++;

    // falls along a curve that ends on wherever the target is by then
    const p = { t: 0 };
    gsap.to(p, {
      t: 1,
      duration: between(STREAM_FALL_MIN, STREAM_FALL_MAX),
      ease: "power2.in",
      onUpdate: () => {
        const now = getTarget() ?? target;
        coin.x = startX + (now.x - startX) * p.t;
        coin.y = startY + (now.y - startY) * p.t;
        // shrinks a little as it drops into the hat
        const s = size * (1 - 0.45 * Math.max(0, (p.t - 0.75) / 0.25));
        coin.scale.y = s;
        coin.scale.x = Math.sign(coin.scale.x || 1) * s;
      },
      onComplete: () => {
        gsap.killTweensOf(coin); // its spin
        coin.destroy();
        if (--falling === 0 && stopped) onEmpty?.();
      },
    });
    gsap.to(coin, {
      rotation: coin.rotation + between(-4, 4),
      duration: 1,
      ease: "none",
    });
  };

  const spawner = gsap.to(
    {},
    { duration: 1 / STREAM_COINS_PER_SECOND, repeat: -1, onRepeat: drop },
  );
  drop();

  return {
    stop() {
      if (stopped) return Promise.resolve();
      stopped = true;
      spawner.kill();
      return new Promise((resolve) => {
        const finish = () => {
          layer.destroy({ children: true });
          resolve();
        };
        if (falling === 0) finish();
        else onEmpty = finish;
      });
    },
  };
}

/**
 * startCoinShower — starts dropping coins into a new layer in `parent`,
 * at `zIndex` (parent sorts by zIndex). Returns { stop() } — stop() ends the
 * spawning and resolves when every coin has left the screen.
 */
export async function startCoinShower(parent, width, height, zIndex = 0) {
  const texture = await loadCoin();
  const layer = new Container();
  layer.label = "coin-shower";
  layer.eventMode = "none";
  layer.zIndex = zIndex;
  parent.addChild(layer);

  if (!texture) {
    return { stop: () => (layer.destroy({ children: true }), Promise.resolve()) };
  }

  let falling = 0;
  let stopped = false;
  let onEmpty = null;

  const drop = () => {
    const coin = new Sprite(texture);
    coin.anchor.set(0.5);
    const size = between(SIZE_MIN_PX, SIZE_MAX_PX) / texture.width;
    coin.scale.set(size);
    coin.x = between(0, width);
    coin.y = -texture.height * size;
    coin.rotation = between(-0.6, 0.6);
    layer.addChild(coin);
    falling++;

    const seconds = between(FALL_SECONDS_MIN, FALL_SECONDS_MAX);
    gsap.to(coin, {
      y: height + texture.height * size,
      x: coin.x + between(-120, 120),
      rotation: coin.rotation + between(-3, 3),
      duration: seconds,
      ease: "power1.in",
      onComplete: () => {
        gsap.killTweensOf(coin.scale);
        coin.destroy();
        if (--falling === 0 && stopped) onEmpty?.();
      },
    });
    // the "spin": width flips back and forth
    gsap.to(coin.scale, {
      x: -size,
      duration: between(0.18, 0.35),
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });
  };

  const spawner = gsap.to(
    {},
    {
      duration: 1 / COINS_PER_SECOND,
      repeat: -1,
      onRepeat: drop,
    },
  );
  drop();

  return {
    stop() {
      if (stopped) return Promise.resolve();
      stopped = true;
      spawner.kill();
      return new Promise((resolve) => {
        const finish = () => {
          layer.destroy({ children: true });
          resolve();
        };
        if (falling === 0) finish();
        else onEmpty = finish;
      });
    },
  };
}

// ── collect: coins fly from a win into the balance ─────────────────────
const COLLECT_COINS = 26;
const COLLECT_STAGGER_SECONDS = 0.035; // between one coin's start and the next
const COLLECT_FLIGHT_SECONDS = 0.75;
const COLLECT_SPREAD_PX = 150; // they burst out this far before heading off
const COLLECT_SIZE_MIN_PX = 44;
const COLLECT_SIZE_MAX_PX = 70;

/**
 * flyCoinsTo — COLLECT on a win popup: coins burst out of `from` and curve
 * into `to` (both points in `parent`), one after another, shrinking as they
 * land. The layer sits at `zIndex`. `onCoinLanded(i, count)` is called as
 * each one arrives (e.g. a sound, the balance counting up). Resolves once
 * the last coin is in.
 */
export async function flyCoinsTo(parent, from, to, { zIndex = 0, count = COLLECT_COINS, onCoinLanded } = {}) {
  const texture = await loadCoin();
  if (!texture || parent.destroyed) return;
  const layer = new Container();
  layer.label = "coin-collect";
  layer.eventMode = "none";
  layer.zIndex = zIndex;
  parent.addChild(layer);

  const flights = Array.from({ length: count }, (_, i) => new Promise((resolve) => {
    const coin = new Sprite(texture);
    coin.anchor.set(0.5);
    const size = between(COLLECT_SIZE_MIN_PX, COLLECT_SIZE_MAX_PX) / texture.width;
    coin.scale.set(0);
    coin.position.set(from.x, from.y);
    layer.addChild(coin);
    // out to a point round the win, then a curve (via a raised mid point)
    // into the balance
    const out = { x: from.x + between(-COLLECT_SPREAD_PX, COLLECT_SPREAD_PX), y: from.y + between(-COLLECT_SPREAD_PX, COLLECT_SPREAD_PX * 0.5) };
    const mid = { x: (out.x + to.x) / 2, y: Math.min(out.y, to.y) - between(80, 220) };
    const p = { t: 0 };
    gsap.timeline({ delay: i * COLLECT_STAGGER_SECONDS })
      .to(coin.scale, { x: size, y: size, duration: 0.12, ease: "back.out(2)" }, 0)
      .to(p, {
        t: 1,
        duration: COLLECT_FLIGHT_SECONDS,
        ease: "power2.in",
        onUpdate: () => {
          // quadratic curve out -> mid -> to, after a quick burst from `from`
          const t = p.t;
          const burst = Math.min(1, t * 5);
          const sx = from.x + (out.x - from.x) * burst;
          const sy = from.y + (out.y - from.y) * burst;
          const u = 1 - t;
          coin.x = u * u * sx + 2 * u * t * mid.x + t * t * to.x;
          coin.y = u * u * sy + 2 * u * t * mid.y + t * t * to.y;
          const s = size * (1 - 0.5 * Math.max(0, (t - 0.7) / 0.3));
          coin.scale.y = s;
          coin.scale.x = s * Math.cos(t * 9); // spins (squashes) on the way
        },
        onComplete: () => {
          coin.destroy();
          onCoinLanded?.(i, count);
          resolve();
        },
      }, 0);
  }));
  await Promise.all(flights);
  if (!layer.destroyed) layer.destroy({ children: true });
}
