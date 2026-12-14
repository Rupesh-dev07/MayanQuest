// spinAnimation.js — every reel animation in one place.
//
//   spinReels        — a full spin: old symbols fall out, the result drops in
//                      with a left/right tilt and a landing wobble
//   playTumble       — blast the winning symbols, let the rest fall down
//                      and drop new ones in from above (one cascade step)
//   playScatterShift — when a scatter lands, slide the reels apart from the
//                      centre while the reels shake
//   playCameraZoom   — push the camera in towards the screen centre
//   resetCamera      — pull it back out to normal
//   playBlackTransition — fade through black, swapping the scene while black
//   resetScatterShift — put shifted symbols back in their columns
//
// Sprites are laid out per reel as [buffer, row0, row1, row2] (see
// GameCanvas.jsx); the buffer sprite is parked above the mask and never
// animated here.

import gsap from "gsap";
import { BOARD } from "../boardLayout.js";
import { useGameStore } from "../gameStore/useGameStore.js";
import { getReelData } from "../getData/getReelData.js";
import { Database } from "../Database.js";
import { Graphics } from "pixi.js";
import { syncWildSymbol } from "./wildSymbol.js";
import { coverSprite, resetCover } from "./spriteCover.js";
import { speedTimeScale } from "../gameSpeed.js";
import { WIN_EFFECT_ANIMATIONS, playWinEffects } from "./winEffect.js";

// ── tunables ────────────────────────────────────────────────────────────
const MIN_EMPTY_DURATION = 40; // ms — short beat with an empty board between fall-out and drop-in
const MAX_WAIT_FOR_BACKEND = 15000; // ms — safety cap; past this the spin is treated as failed

// fall-out: current symbols drop off the bottom of the board
const FALL_OUT_DURATION = 0.48; // seconds per symbol
const FALL_OUT_REEL_STAGGER = 0.08; // seconds before the next reel starts falling
const FALL_OUT_ROW_STAGGER = 0.1; // seconds between symbols in a reel (bottom row goes first)

// drop-in: new symbols fall from above the board into place
const DROP_IN_DURATION = 0.22; // seconds per symbol
const DROP_IN_REEL_STAGGER = 0.12; // seconds before the next reel starts dropping in
const DROP_IN_ROW_STAGGER = 0.06; // seconds between symbols in a reel (bottom row lands first)
const LAND_BOUNCE_PX = 10; // small hop after landing
const LAND_BOUNCE_DURATION = 0.06;

// scatter anticipation: after the second scatter the remaining reels land
// one by one, slower and further apart (landingSchedule)
const DEFAULT_ANTICIPATION = 4.5; // seconds at Regular speed when the caller gives none
const SLOW_DROP_DURATION = 0.5; // seconds per symbol on a slowed reel
const SLOW_ROW_STAGGER = 0.12; // seconds between its symbols
const MIN_ANTICIPATION_GAP = 0.35; // shortest wait before a slowed reel
// Off: every reel lands at normal speed, two scatters or not (and Gonzo's
// moondance, which plays only over the slowed reels, doesn't play).
// Set to true to bring the slow landing back.
const SCATTER_ANTICIPATION = false;

// tumble: winners blast, survivors fall into the gaps, new symbols drop in
const TUMBLE_FALL_DURATION = 0.3; // seconds for a symbol to fall into its new row
const TUMBLE_REEL_STAGGER = 0.06; // seconds before the next reel starts falling
const TUMBLE_REFILL_DELAY = 0.12; // new symbols start this long after the survivors

// tilt: on landing each symbol kicks to a random side (left or right), then
// wobbles back upright; falling-out symbols also lean a random way
const TILT_MIN_DEG = 6; // smallest tilt, degrees
const TILT_MAX_DEG = 12; // largest tilt, degrees
const TILT_KICK_DURATION = 0.08; // seconds to lean over on impact
const TILT_SETTLE_DURATION = 0.35; // seconds for the wobble back to upright

// scatter: reels slide apart from the centre, shaking while they move
const SCATTER_KEY = "SC";
const SCATTER_SHIFT_PX = 400; // how far each symbol slides sideways
const SCATTER_SHIFT_DURATION = 1.0; // seconds — slow slide
const SHAKE_PX = 2; // max reel offset while shaking
const SHAKE_STEP_DURATION = 0.05; // seconds per jolt; the shake lasts as long as the slide

// camera: after the scatter opening, push in on the gate (GAME_CONFIG cameraFocus)
const CAMERA_ZOOM = 1.5; // final zoom factor
const CAMERA_ZOOM_DURATION = 3; // seconds for the push-in
const CAMERA_RESET_DURATION = 0.4; // seconds to pull back out on the next spin
const BLACK_FADE_IN_DURATION = 0.35; // seconds to fade to black after the push-in
const BLACK_HOLD_DURATION = 0.15; // seconds held fully black while the scene swaps
const BLACK_FADE_OUT_DURATION = 0.5; // seconds to fade back in on the new background
const REEL_HIDE_DURATION = 0.8; // seconds for the reels and spin button + base to fade out during the push-in

const REELS = 5;
const VISIBLE_ROWS = 3; // actual game rows (part of the result)
const BUFFER_ROWS = 1; // parked sprite above the mask, unused by the drop animation
const ROWS = VISIBLE_ROWS + BUFFER_ROWS; // total sprites per reel = 4

/**
 * getFinalBoard — pulls the landing board out of reelDataRef.current in
 * the shape the reel renderer needs: [reel][row] -> symbolKey, 5x3.
 * Accepts either [reel][row] already, or a flat reel-major 15-length array.
 */
function getFinalBoard(reelDataRef) {
  const raw = reelDataRef?.current;

  if (Array.isArray(raw) && raw.length === REELS && Array.isArray(raw[0])) {
    return raw;
  }

  if (Array.isArray(raw) && raw.length === REELS * VISIBLE_ROWS) {
    return Array.from({ length: REELS }, (_, reel) =>
      raw.slice(reel * VISIBLE_ROWS, reel * VISIBLE_ROWS + VISIBLE_ROWS),
    );
  }

  console.warn("spinReels: spin result isn't in an expected board shape.", raw);
  return null;
}

/**
 * requestSpinResult — calls /spingrid and resolves with the landing board,
 * or null if the request failed or took longer than MAX_WAIT_FOR_BACKEND.
 * getReelData swallows its own errors, so success is detected by it
 * bumping Database.spinResponses.
 */
function requestSpinResult() {
  const before = Database.spinResponses;
  const request = getReelData().then(() =>
    Database.spinResponses > before ? useGameStore.getState().reelData : null,
  );
  const timeout = new Promise((r) =>
    setTimeout(() => r(null), MAX_WAIT_FOR_BACKEND),
  );
  return Promise.race([request, timeout]);
}

/**
 * landingSchedule — when each reel drops in, from the board it lands on.
 * Normally the reels follow each other DROP_IN_REEL_STAGGER apart. Once a
 * reel brings the scatter count to two (and reels are still to come), the
 * remaining reels slow down: each waits longer than the one before and
 * falls more slowly, together filling `anticipation` seconds (at Regular
 * speed) — Gonzo's moondance plays over exactly that stretch.
 * Scatter positions come from `board` itself.
 *
 * Returns { reels: [{ start, drop, rowStagger, landsAt, slow }], anticipateAfter }
 * with anticipateAfter = the reel the anticipation starts after, or -1.
 */
function landingSchedule(board, anticipation) {
  const scattersIn = (reel) =>
    (board?.[reel] ?? []).filter((k) => k === SCATTER_KEY).length;
  const landTime = (r) => r.start + (VISIBLE_ROWS - 1) * r.rowStagger + r.drop;

  let anticipateAfter = -1;
  let count = 0;
  for (let reel = 0; SCATTER_ANTICIPATION && reel < REELS - 1; reel++) {
    count += scattersIn(reel);
    if (count >= 2) {
      anticipateAfter = reel;
      break;
    }
  }

  const reels = [];
  for (let reel = 0; reel < REELS; reel++) {
    const normal = {
      start: reel * DROP_IN_REEL_STAGGER,
      drop: DROP_IN_DURATION,
      rowStagger: DROP_IN_ROW_STAGGER,
      slow: false,
    };
    reels.push(anticipateAfter < 0 || reel <= anticipateAfter ? normal : null);
  }

  if (anticipateAfter >= 0) {
    const slowCount = REELS - 1 - anticipateAfter;
    const slowLand = (VISIBLE_ROWS - 1) * SLOW_ROW_STAGGER + SLOW_DROP_DURATION;
    // the waits grow reel by reel (1, 1.35, 1.7, ...) and share what the
    // slow drops leave of the anticipation
    const weights = Array.from({ length: slowCount }, (_, i) => 1 + 0.35 * i);
    const sum = weights.reduce((a, b) => a + b, 0);
    const spare = Math.max(
      slowCount * MIN_ANTICIPATION_GAP,
      anticipation - slowCount * slowLand,
    );
    let previous = landTime(reels[anticipateAfter]);
    weights.forEach((w, i) => {
      const r = {
        start: previous + (spare * w) / sum,
        drop: SLOW_DROP_DURATION,
        rowStagger: SLOW_ROW_STAGGER,
        slow: true,
      };
      reels[anticipateAfter + 1 + i] = r;
      previous = landTime(r);
    });
  }

  reels.forEach((r) => (r.landsAt = landTime(r)));
  return { reels, anticipateAfter };
}

function randomKey(keys) {
  return keys[Math.floor(Math.random() * keys.length)];
}

// random tilt in radians: random amount, randomly left (-) or right (+)
function randomTilt() {
  const deg = TILT_MIN_DEG + Math.random() * (TILT_MAX_DEG - TILT_MIN_DEG);
  const sign = Math.random() < 0.5 ? -1 : 1;
  return (sign * deg * Math.PI) / 180;
}

// STOP during a manual spin: the reels' fall-out / drop-in play this much
// faster, so they land at once (still with every landing hook and sound)
const QUICK_STOP_TIME_SCALE = 6;
// the reel spin timeline playing now, so STOP can hurry it
let _reelTimeline = null;

// `timeScale` > 1 plays the timeline faster (the spin speed setting);
// `quickStoppable`: a reel spin phase, which STOP can hurry
function playTimeline(build, timeScale = 1, quickStoppable = false) {
  return new Promise((resolve) => {
    const tl = gsap.timeline({
      onComplete: () => {
        if (_reelTimeline === tl) _reelTimeline = null;
        resolve();
      },
    });
    build(tl);
    const quick = quickStoppable && useGameStore.getState().quickStop;
    tl.timeScale(quick ? Math.max(timeScale, QUICK_STOP_TIME_SCALE) : timeScale);
    if (quickStoppable) _reelTimeline = tl;
  });
}

/**
 * requestQuickStop — STOP pressed while the reels spin (manual play): they
 * land straight away. The result still has to come from the server first.
 * Returns false when there is nothing to stop.
 */
export function requestQuickStop() {
  const state = useGameStore.getState();
  if (state.roundPhase !== "spinning" || state.quickStop) return false;
  useGameStore.setState({ quickStop: true });
  _reelTimeline?.timeScale(Math.max(_reelTimeline.timeScale(), QUICK_STOP_TIME_SCALE));
  return true;
}

/**
 * spinReels — "fall down" spin:
 *   1) the current symbols drop off the bottom of the board, reel by reel
 *   2) wait for the backend result
 *   3) the result symbols fall in from above, reel by reel, bottom row
 *      first, with a small landing bounce
 */
export async function spinReels(
  symbols,
  symbolTextures,
  isLandscape,
  reelDataRef,
  blackbg,
  hooks = {},
) {
  if (!symbols?.length || !symbolTextures) return;
  // a STOP from the last spin doesn't carry over
  useGameStore.setState({ quickStop: false });

  const layout = BOARD; // board space, whatever the orientation (boardLayout.js)
  const symbolKeys = Object.keys(symbolTextures);
  const topY = layout.startY;
  const rowGap = layout.rowGap;
  // far enough that a symbol fully leaves / enters the masked board area
  const dropDistance = (VISIBLE_ROWS + 1) * rowGap;

  // visible sprites only, [reel][row]; the buffer sprite stays parked
  const reels = Array.from({ length: REELS }, (_, reel) =>
    symbols.slice(reel * ROWS + BUFFER_ROWS, reel * ROWS + ROWS),
  );
  const restY = (row) => topY + row * rowGap;

  reels.flat().forEach((sprite) => {
    gsap.killTweensOf(sprite);
    sprite.rotation = 0;
  });

  // ── kick off the backend request while the old symbols fall out ──────
  const resultPromise = requestSpinResult();
  // what is on the board now, so a failed spin can drop it back in
  const previousBoard = reels.map((sprites) =>
    sprites.map((sprite) => sprite.symbolKey),
  );

  // the spin speed setting, read once for the whole spin
  const speed = speedTimeScale();

  // ── Phase 1: fall out ────────────────────────────────────────────────
  await playTimeline((tl) => {
    reels.forEach((sprites, reel) => {
      sprites.forEach((sprite, row) => {
        const delay =
          reel * FALL_OUT_REEL_STAGGER +
          (VISIBLE_ROWS - 1 - row) * FALL_OUT_ROW_STAGGER;
        tl.to(
          sprite,
          {
            y: restY(row) + dropDistance,
            rotation: randomTilt(),
            duration: FALL_OUT_DURATION,
            ease: "power2.in",
          },
          delay,
        );
      });
    });
  }, speed, true);

  // ── wait for the backend result (board stays empty until it arrives) ──
  const [result] = await Promise.all([
    resultPromise,
    new Promise((r) => setTimeout(r, MIN_EMPTY_DURATION)),
  ]);

  // reelDataRef is synced in a React effect and can still hold the previous
  // grid here, so the board comes straight from the response
  let finalBoard = result ? getFinalBoard({ current: result }) : null;
  if (!finalBoard) {
    console.error(
      "spinReels: no spin result from backend — dropping the previous board back in",
    );
    finalBoard = previousBoard;
  }

  // when each reel drops in: normally one after another, but once two
  // scatters are down the rest slow right down (anticipation)
  const schedule = landingSchedule(
    finalBoard,
    hooks.anticipationSeconds ?? DEFAULT_ANTICIPATION,
  );
  let scattersDown = 0;

  // ── Phase 2: drop in ─────────────────────────────────────────────────
  await playTimeline((tl) => {
    schedule.reels.forEach(({ landsAt }, reel) => {
      // fired as the reel's last symbol touches down, in order
      tl.call(
        () => {
          scattersDown += finalBoard[reel].filter((k) => k === SCATTER_KEY).length;
          hooks.onReelLanded?.(reel, scattersDown);
          if (reel === schedule.anticipateAfter) {
            hooks.onAnticipation?.({
              reels: schedule.reels
                .map((r, i) => (r.slow ? i : -1))
                .filter((i) => i >= 0),
              timeScale: speed,
            });
          }
        },
        null,
        landsAt,
      );
    });
    reels.forEach((sprites, reel) => {
      const { start: reelStart, drop, rowStagger } = schedule.reels[reel];
      sprites.forEach((sprite, row) => {
        const key = finalBoard?.[reel]?.[row] ?? randomKey(symbolKeys);
        sprite.texture = symbolTextures[key];
        sprite.symbolKey = key;
        syncWildSymbol(sprite); // Question on for a WD (it falls in showing it), off otherwise
        resetCover(sprite); // a fresh symbol: visible, whatever covered the last one
        sprite.x = layout.startX + reel * layout.reelGap; // undo any scatter shift
        sprite.y = restY(row) - dropDistance;
        sprite.rotation = 0;

        const start = reelStart + (VISIBLE_ROWS - 1 - row) * rowStagger;
        tl.to(
          sprite,
          { y: restY(row), duration: drop, ease: "power2.in" },
          start,
        )
          // on impact, lean over to a random side...
          .to(
            sprite,
            {
              rotation: randomTilt(),
              duration: TILT_KICK_DURATION,
              ease: "power2.out",
            },
            start + drop,
          )
          // ...then wobble back upright
          .to(
            sprite,
            {
              rotation: 0,
              duration: TILT_SETTLE_DURATION,
              ease: "elastic.out(1.2, 0.35)",
            },
            start + drop + TILT_KICK_DURATION,
          )
          .to(
            sprite,
            {
              y: restY(row) - LAND_BOUNCE_PX,
              duration: LAND_BOUNCE_DURATION,
              ease: "power1.out",
            },
            start + drop,
          )
          .to(
            sprite,
            {
              y: restY(row),
              duration: LAND_BOUNCE_DURATION,
              ease: "power1.in",
            },
            start + drop + LAND_BOUNCE_DURATION,
          );
      });
    });
  }, speed, true);
}

// visible sprites of every reel, [reel][row] (buffer sprite skipped)
function visibleReels(symbols) {
  return Array.from({ length: REELS }, (_, reel) =>
    symbols.slice(reel * ROWS + BUFFER_ROWS, reel * ROWS + ROWS),
  );
}

/**
 * playTumble — one tumble (cascade) step, after a win has been shown:
 *   1) blast    — the Effect Spine's "disappear" plays on every winning
 *                 cell while its symbol fades out
 *   2) collapse — in each reel the surviving symbols fall down into the gaps
 *   3) refill   — the blasted sprites are reused: they take the new
 *                 symbols from `nextGrid` and fall in from above
 *
 * `cells` are the winning [reel, row] pairs (duplicates are fine);
 * `nextGrid` is the board after the tumble, [reel][row]. Afterwards slot
 * reel * ROWS + BUFFER_ROWS + row of `symbols` is again the sprite drawn at
 * [reel, row], so win lines keep finding the right sprite.
 */
export async function playTumble(
  symbols,
  symbolTextures,
  isLandscape,
  cells,
  nextGrid,
) {
  const layout = BOARD; // board space, whatever the orientation (boardLayout.js)
  const restY = (row) => layout.startY + row * layout.rowGap;
  const reels = visibleReels(symbols);
  const blasted = new Set(
    (cells ?? [])
      .map(([reel, row]) => reels[reel]?.[row])
      .filter(Boolean),
  );
  if (!blasted.size) return;

  // ── 1) blast ──────────────────────────────────────────────────────────
  // the symbols go as the smoke Spine starts (it draws the breaking tile),
  // and stay hidden until they are reused in the refill below
  const uncovers = new Map(
    [...blasted].map((sprite) => [sprite, coverSprite(sprite)]),
  );
  await playWinEffects([...blasted], WIN_EFFECT_ANIMATIONS.disappear);

  // ── 2 + 3) collapse and refill ────────────────────────────────────────
  await playTimeline((tl) => {
    reels.forEach((sprites, reel) => {
      const survivors = sprites.filter((sprite) => !blasted.has(sprite));
      const reused = sprites.filter((sprite) => blasted.has(sprite));
      // new top-to-bottom order: refilled sprites on top, survivors below
      const column = [...reused, ...survivors];

      column.forEach((sprite, row) => {
        symbols[reel * ROWS + BUFFER_ROWS + row] = sprite;
        const key = nextGrid?.[reel]?.[row];
        const isNew = row < reused.length;

        if (isNew || (key && key !== sprite.symbolKey)) {
          if (!isNew) {
            console.warn(
              `playTumble: [${reel},${row}] survivor ${sprite.symbolKey} != grid ${key}`,
            );
          }
          const nextKey = key ?? randomKey(Object.keys(symbolTextures));
          sprite.texture = symbolTextures[nextKey];
          sprite.symbolKey = nextKey;
          syncWildSymbol(sprite); // a blasted wild loses its Question; a new WD gets one
        }

        if (isNew) {
          // start stacked above the board, as far up as the gap is tall
          sprite.y = restY(row) - reused.length * layout.rowGap;
          sprite.alpha = 1;
          sprite.rotation = 0;
          uncovers.get(sprite)?.(); // shown again as the new symbol
        }
        if (sprite.y === restY(row)) return; // a survivor that doesn't move

        const start =
          reel * TUMBLE_REEL_STAGGER + (isNew ? TUMBLE_REFILL_DELAY : 0);
        tl.to(
          sprite,
          { y: restY(row), duration: TUMBLE_FALL_DURATION, ease: "power2.in" },
          start,
        )
          .to(
            sprite,
            { rotation: randomTilt(), duration: TILT_KICK_DURATION, ease: "power2.out" },
            start + TUMBLE_FALL_DURATION,
          )
          .to(
            sprite,
            { rotation: 0, duration: TILT_SETTLE_DURATION, ease: "elastic.out(1.2, 0.35)" },
            start + TUMBLE_FALL_DURATION + TILT_KICK_DURATION,
          );
      });
    });
  }, speedTimeScale());
}

/**
 * hasScatter — true when a scatter landed anywhere on the visible board.
 */
export function hasScatter(symbols) {
  return visibleReels(symbols).some((sprites) =>
    sprites.some((sprite) => sprite.symbolKey === SCATTER_KEY),
  );
}

// sideways offset per [reel][row]: the two left reels go left, the two right
// reels go right, and the centre reel splits — top and bottom left, middle right
function scatterShift(reel, row) {
  if (reel < 2) return -SCATTER_SHIFT_PX;
  if (reel > 2) return SCATTER_SHIFT_PX;
  return row === 1 ? SCATTER_SHIFT_PX : -SCATTER_SHIFT_PX;
}

/**
 * playScatterShift — slowly slides the board's symbols apart from the
 * centre while `shakeTarget` (the reels' container) shakes; the shake starts
 * with the slide and stops when it completes. The symbols stay shifted
 * until the next spin drops new ones in.
 */
export async function playScatterShift(symbols, isLandscape, shakeTarget) {
  const layout = BOARD; // board space, whatever the orientation (boardLayout.js)

  await playTimeline((tl) => {
    visibleReels(symbols).forEach((sprites, reel) => {
      sprites.forEach((sprite, row) => {
        tl.to(
          sprite,
          {
            x: layout.startX + reel * layout.reelGap + scatterShift(reel, row),
            duration: SCATTER_SHIFT_DURATION,
            ease: "power1.inOut",
          },
          0,
        );
      });
    });

    // shake from the first frame of the slide until it ends, then settle
    if (!shakeTarget) return;
    const { x, y } = shakeTarget;
    const steps = Math.max(
      1,
      Math.round(SCATTER_SHIFT_DURATION / SHAKE_STEP_DURATION) - 1,
    );
    for (let i = 0; i < steps; i++) {
      tl.to(
        shakeTarget,
        {
          x: x + (Math.random() * 2 - 1) * SHAKE_PX,
          y: y + (Math.random() * 2 - 1) * SHAKE_PX,
          duration: SHAKE_STEP_DURATION,
          ease: "none",
        },
        i * SHAKE_STEP_DURATION,
      );
    }
    tl.to(
      shakeTarget,
      { x, y, duration: SHAKE_STEP_DURATION, ease: "power1.out" },
      steps * SHAKE_STEP_DURATION,
    );
  });
}

// display object -> its position/scale before the camera moved
const cameraHome = new Map();

// display objects playCameraZoom faded out, restored by resetCamera
const hidden = new Set();

// the push-in playing now, if any
let cameraTimeline = null;

/**
 * snapCameraHome — the camera straight back to normal, now: a push-in still
 * playing jumps to its end (whoever awaits it carries on), then everything
 * it moved is put back and everything it hid shown again, with no tween.
 * For an orientation flip, which lays the scene out again right after.
 */
export function snapCameraHome() {
  cameraTimeline?.progress(1);
  cameraTimeline = null;
  hidden.forEach((target) => {
    if (target.destroyed) return;
    gsap.killTweensOf(target, "alpha");
    target.alpha = 1;
    target.visible = true;
  });
  hidden.clear();
  cameraHome.forEach((home, target) => {
    if (target.destroyed) return;
    gsap.killTweensOf([target, target.scale]);
    target.position.set(home.x, home.y);
    target.scale.set(home.scaleX, home.scaleY);
  });
  cameraHome.clear();
}

/**
 * playCameraZoom — pushes the camera in: every object in `targets`
 * (background, board, mask, ...) is zoomed together so the `focus` point
 * ends up at `screenCenter`, and they stay lined up. Anything left out (the
 * UI) keeps its normal size.
 * Everything in `hide` (the reels, the spin button and its base) fades out
 * while the camera moves in. `duration` (seconds) is how long the push-in
 * takes (CAMERA_ZOOM_DURATION by default).
 */
export function playCameraZoom(
  targets,
  focus,
  screenCenter,
  hide = [],
  duration = CAMERA_ZOOM_DURATION,
) {
  return playTimeline((tl) => {
    cameraTimeline = tl;
    hide.forEach((target) => {
      if (!target || target.destroyed) return;
      hidden.add(target);
      tl.to(
        target,
        {
          alpha: 0,
          duration: REEL_HIDE_DURATION,
          ease: "power1.in",
          // fully hidden also stops it taking clicks (alpha 0 alone doesn't)
          onComplete: () => (target.visible = false),
        },
        0,
      );
    });
    targets.forEach((target) => {
      if (!target || target.destroyed) return;
      if (!cameraHome.has(target)) {
        cameraHome.set(target, {
          x: target.x,
          y: target.y,
          scaleX: target.scale.x,
          scaleY: target.scale.y,
        });
      }
      const home = cameraHome.get(target);
      tl.to(
        target,
        {
          x: screenCenter.x + (home.x - focus.x) * CAMERA_ZOOM,
          y: screenCenter.y + (home.y - focus.y) * CAMERA_ZOOM,
          duration,
          ease: "power2.inOut",
        },
        0,
      ).to(
        target.scale,
        {
          x: home.scaleX * CAMERA_ZOOM,
          y: home.scaleY * CAMERA_ZOOM,
          duration,
          ease: "power2.inOut",
        },
        0,
      );
    });
  });
}

/**
 * resetCamera — pulls everything playCameraZoom moved back to where it was
 * and shows everything it hid again.
 * Resolves right away when the camera isn't zoomed.
 */
export function resetCamera(duration = CAMERA_RESET_DURATION) {
  hidden.forEach((target) => {
    if (target.destroyed) return;
    gsap.killTweensOf(target, "alpha");
    target.alpha = 1;
    target.visible = true;
  });
  hidden.clear();
  if (!cameraHome.size) return Promise.resolve();
  const entries = [...cameraHome];
  cameraHome.clear();
  return playTimeline((tl) => {
    entries.forEach(([target, home]) => {
      if (target.destroyed) return;
      gsap.killTweensOf([target, target.scale]);
      tl.to(
        target,
        {
          x: home.x,
          y: home.y,
          duration,
          ease: "power2.out",
        },
        0,
      ).to(
        target.scale,
        {
          x: home.scaleX,
          y: home.scaleY,
          duration,
          ease: "power2.out",
        },
        0,
      );
    });
  });
}

/**
 * playBlackTransition — fades a full-screen black overlay in on top of
 * `stage`, runs `onBlack` (swap backgrounds, reset the camera, ...) while
 * the screen is fully black, then fades back out.
 */
export async function playBlackTransition(stage, width, height, onBlack) {
  const overlay = new Graphics().rect(0, 0, width, height).fill(0x000000);
  overlay.alpha = 0;
  overlay.eventMode = "static"; // swallow clicks during the transition
  stage.addChild(overlay);

  await playTimeline((tl) =>
    tl.to(overlay, {
      alpha: 1,
      duration: BLACK_FADE_IN_DURATION,
      ease: "power1.in",
    }),
  );
  await onBlack?.();
  await playTimeline((tl) =>
    tl.to(overlay, {
      alpha: 0,
      duration: BLACK_FADE_OUT_DURATION,
      delay: BLACK_HOLD_DURATION,
      ease: "power1.out",
    }),
  );
  overlay.destroy();
}

/**
 * resetScatterShift — moves the board's symbols back to their normal
 * columns (undoes playScatterShift) without animating.
 */
export function resetScatterShift(symbols, isLandscape) {
  const layout = BOARD; // board space, whatever the orientation (boardLayout.js)
  visibleReels(symbols).forEach((sprites, reel) => {
    sprites.forEach((sprite) => {
      gsap.killTweensOf(sprite, "x");
      sprite.x = layout.startX + reel * layout.reelGap;
    });
  });
}
