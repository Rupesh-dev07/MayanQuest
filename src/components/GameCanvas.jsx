import { useEffect, useRef, useState } from "react";
import { Application, Container, Assets, Sprite, Graphics, Text, Ticker } from "pixi.js";
import { useOrientation } from "../hooks/useOrientation.js";
import { DESIGN, getScaleInfo } from "../utils/scaleManager.js";
import { viewportIsLandscape, viewportSize } from "../utils/viewport.js";
import {
  BACKGROUNDS,
  FONTS,
  backgroundLoadRest,
  getGameTexture,
  getTexture,
  loadFonts,
  registerAssetBundles,
} from "../assets.js";
import { loadTexture } from "../uiTexture.js";
import { loadAutoPlay } from "../popup/autoplay/autoplay.jsx";
import { loadSetting } from "../popup/Setting.jsx";
import { loadInfo } from "../popup/info.jsx";
import { BIG_WIN_X, GAME_CONFIG } from "../config/gameConfig.js";
import { loadPaytable } from "../popup/Paytable.jsx";
import { loadPaytable2 } from "../popup/Paytable2.jsx";
import {
  loadMasaalPool,
  loadSpine,
  updateSpines,
} from "../spineAnimation/spineManager.js";
import { useSocketConnection } from "../connnection.js";
import { useGameStore } from "../gameStore/useGameStore.js";
import { makeEncryptedArgs } from "../utils/encriptHelper.js";
import { socket } from "../socket.js";
import { handleSpinData } from "../utils/sendRequest.js";
import { getTumbleData } from "../getData/getTumbleData.js";
import { getSpinBet } from "../getData/getReelData.js";
import {
  canAffordSpin,
  canAffordRounds,
  startAutoplay,
  stopAutoplay,
} from "../autoplayController.js";
import {
  spinReels,
  requestQuickStop,
  playTumble,
  playScatterShift,
  playCameraZoom,
  resetCamera,
  snapCameraHome,
  playBlackTransition,
  resetScatterShift,
} from "../animations/spinAnimation.js";
import {
  loadSymbolSpines,
  playBoardIntro,
  playWinningSymbols,
  stopSymbolAnimations,
  symbolAnimationDuration,
} from "../animations/symbolAnimation.js";
import { loadWinEffect, playWinEffects } from "../animations/winEffect.js";
import { playScatters } from "../animations/scatterSymbol.js";
import {
  isWildRevealed,
  loadWildSymbol,
  wildStillTexture,
  revealWildSymbols,
  turnWildsBack,
  turnWildsTo,
} from "../animations/wildSymbol.js";
import {
  destroyGonzo,
  gonzoAnimationSeconds,
  gonzoCentreStage,
  gonzoFreeSpinIntro,
  gonzoFreeSpinStep,
  gonzoFreeSpinEntry,
  gonzoWhenProgress,
  gonzoMoonDance,
  gonzoRoundResult,
  gonzoSetLayout,
  gonzoSpinStarted,
  initGonzo,
} from "../animations/gonzo.js";
import {
  GONZO_ANIM,
  MOONDANCE_FALLBACK_SECONDS,
} from "../config/gonzoConfig.js";
// import { startCoinFountain } from "../animations/coinShower.js"; // BIG WIN coins removed
import { flyCoinsTo } from "../animations/coinShower.js";
import { formatMoney, setHudWin } from "../betPanel.js";
import { createWaterfalls } from "../animations/waterfall.js";
import { createFlames } from "../animations/flame.js";
import { showTotalWin, showWinAmount } from "../animations/winAmountPopup.js";
import {
  FS,
  enterFreeModeDirectly,
  fsPhase,
  isFreeMode,
  onFsChange,
  resetFsPhase,
  setFsPhase,
} from "../freeSpinFlow.js";
import {
  hideFreeSpinCounter,
  setFreeSpinCounterLayout,
  showFreeSpinCounter,
  updateFreeSpinCounter,
} from "../freeSpinCounter.js";
import {
  clearPaylineHighlights,
  hidePaylinePreview,
  highlightPaylines,
  showWinPaylines,
  clearWinPaylines,
} from "../paylineBadges.js";
import {
  resetMultiplier,
  setMultiplier,
  setMultiplierMode,
} from "../multiplierPanel.js";
import {
  initSound,
  loadSoundEffects,
  playSound,
  playWinSound,
  startLoop,
  stopLoop,
} from "../sound/soundManager.js";
// win lines are off until the line art is ready
// import { playWinLines, stopWinLine } from "../spineAnimation/winLineAnimation.js";
import {
  OPENING_SYMBOL_ANIMATION,
  SPINE_FIT_DEBUG,
  WIN_SYMBOL_ANIMATION,
  getSymbolTextures,
} from "../config/symbolConfig.js";
import { startSpineFit } from "../debug/spineFit.js";
import { Database } from "../Database.js";
import { BOARD, boardTransform, cellX, cellY } from "../boardLayout.js";
import gsap from "gsap";
import { initAlphaHitTest } from "../utils/alphaHitTest.js";
import { watchContextRestore } from "../utils/contextRestore.js";

let _app = null;
let _mainScene = null;
let _bgSprite = null;
let _waterfalls = null; // flowing water over the background's waterfalls
let _flames = null; // flames in the cups beside the waterfalls
let _prevLandscape = null;
// updateBackground's run in progress, and the orientation it should end on
let _bgUpdate = null;
let _bgTarget = null;
// true once the boot loader has gone; before that a flip leaves the loader alone
let _gameOpened = false;
// the orientation the HUD was last built for
let _hudLandscape = null;
// true while a scatter / bonus round runs: the background is BG2 instead of BG
let _bonusBackground = false;
let _initPromise = null;
let _autoPlayContainer = null;
let _settingPopup = null;
let _infoPopup = null;
let _paytablePopup = null;
let _paytable2Popup = null;

let _boardContainer = null;
let _boardMask = null;
// Guards against overlapping orientation-flip pipelines: without this, an
// animated desktop->mobile toggle (which fires several intermediate resize
// events) can start a second loadTexture() UI rebuild before the first one
// finishes, and the two race to destroy/rebuild the same UI container —
// causing the freeze/hang seen when toggling.
let _orientationFlipInProgress = false;
let _pendingFlipTarget = null;
//autoplay
// Track whether the initial loadTexture call has completed
let _uiReady = false;
// Keep a reference to placed symbol sprites so we can reposition them
let _symbolSprites = [];
// Clip the board's symbols to the reel area. Off for now: symbols (and
// their Spines) draw unclipped, so they are also visible as they fall in
// from above and drop out below the reels.
const BOARD_MASK_ENABLED = true;
// stops the spine-fit debug overlay (SPINE_FIT_DEBUG), when it is on
let _stopSpineFit = null;
// safety cap on tumbles in one round, in case the server never says stop
const MAX_TUMBLES = 50;
// what the free spins have won so far (shown at the outro)
let _freeSpinWin = 0;
// free spin outro layers sit from here up (the board is at 5)
// BIG WIN coins removed: these timed / layered them
// const COIN_LAND_SECONDS = 2;
// const COIN_TOP_Z = 9.8; // outro coins: above the HUD (9.5)
// how far through FreeSpinIntro (0..1) the camera starts pushing in
const INTRO_ZOOM_AT = 0.75;
// BIG WIN popup timing (no coins any more): the amount counts up for
// BIG_WIN_COUNT_SECONDS, then stays up BIG_WIN_HOLD_SECONDS before it goes
const BIG_WIN_COUNT_SECONDS = 2;
const BIG_WIN_HOLD_SECONDS = 1;
const OUTRO_Z = 6.2; // dim +0, Gonzo +1, coins +2, total +3: all under the HUD (9.5)
const FIXED_BOARD = [
  ["H2", "H2", "L1"],
  ["L1", "L1", "L1"],
  ["H2", "L1", "L1"],
  ["SC", "L1", "L2"],
  ["L3", "L4", "L1"],
];
let _loaderHideTimer = null;

const showLoader = () => {
  const el = document.getElementById("loader-overlay");
  if (!el) return;
  clearTimeout(_loaderHideTimer);
  el.style.display = "flex";
  requestAnimationFrame(() => el.classList.remove("hidden"));
};

const hideLoader = () => {
  const el = document.getElementById("loader-overlay");
  if (!el) return;
  el.classList.add("hidden");
  clearTimeout(_loaderHideTimer);
  _loaderHideTimer = setTimeout(() => {
    el.style.display = "none";
  }, 450);
};

// the background alias for an orientation, in the current mode
const backgroundAlias = (landscape) =>
  _bonusBackground
    ? landscape
      ? BACKGROUNDS.bonusLandscape
      : BACKGROUNDS.bonusPortrait
    : landscape
      ? BACKGROUNDS.landscape
      : BACKGROUNDS.portrait;

// the orientation the scene is currently laid out for
const rendererIsLandscape = () => _app.renderer.width === DESIGN.LANDSCAPE.width;

// What rounds and popups lay themselves out for: the scene's own
// orientation, not React's (a round or autoplay keeps the handleSpin it
// started with, so React's value in it can be from before a flip).
const layoutLandscape = () =>
  _app?.renderer ? rendererIsLandscape() : viewportIsLandscape();

// resolves once no orientation flip is running; rounds wait on it, so a
// round never starts while the layout is being switched
let _flipDone = Promise.resolve();

const applyScale = (winW, winH, landscape) => {
  if (!_app?.renderer) return;
  const { designW, designH, scale, offsetX, offsetY } = getScaleInfo(
    winW,
    winH,
    landscape,
  );
  // Only touch the renderer's backbuffer when the design resolution actually
  // changed (i.e. real orientation flip). renderer.resize() reallocates the
  // whole WebGL backbuffer + all render textures — one of the most expensive
  // calls in PixiJS. Calling it on every resize tick (which fires many times
  // during an animated desktop->mobile / devtools toggle) causes visible
  // freezes. CSS transform/scale below handles all other resize cases.
  if (_app.renderer.width !== designW || _app.renderer.height !== designH) {
    _app.renderer.resize(designW, designH);
  }
  const canvas = _app.canvas;
  if (!canvas) return;
  canvas.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
  canvas.style.width = `${designW}px`;
  canvas.style.height = `${designH}px`;
};

/**
 * setBonusBackground — switches between the normal background (BG) and the
 * scatter / bonus background (BG2). Call with false when the bonus round ends.
 */
const setBonusBackground = async (on) => {
  _bonusBackground = on;
  await updateBackground(
    _prevLandscape ?? viewportIsLandscape(),
  );
};

/**
 * enterResumedFreeSpins — /init reported a free spin round still running
 * (gameData.featureRound): the game opens straight into it, with no intro
 * — bonus background, the counter with the server's spins left, Gonzo off
 * stage — and each free spin is played with SPIN. Runs once.
 */
const enterResumedFreeSpins = async () => {
  if (!_mainScene || isFreeMode() || !Database.resumeFreeSpins) return;
  Database.resumeFreeSpins = false;
  enterFreeModeDirectly();
  // what the round has won so far, for the outro total
  _freeSpinWin = Number(Database.featureAccumulatedWin) || 0;
  // Gonzo stays on stage through free spins (he drops in as usual when he
  // loads); FreeSpinOutro plays when they end
  await setBonusBackground(true);
  showFreeSpinCounter(
    _mainScene,
    _prevLandscape ?? viewportIsLandscape(),
  );
  console.log(
    `free spins resumed from /init: ${Database.featureSpinsLeft} left, round ${Database.roundId}`,
  );
};

// ── free spins play themselves ──────────────────────────────────────────
const FREE_SPIN_GAP_MS = 700; // pause between one free spin and the next
const FREE_SPIN_RETRY_MS = 2000; // wait before retrying a spin that failed
const FREE_SPIN_MAX_FAILURES = 3; // in a row; then SPIN is handed back
let _freeSpinRunner = null;

const pauseMs = (ms) => new Promise((r) => setTimeout(r, ms));

// resolves once no round is running (the one that started free spins may
// still be finishing its intro)
const waitForIdleRound = () =>
  new Promise((resolve) => {
    if (useGameStore.getState().roundPhase === "idle") return resolve();
    const unsubscribe = useGameStore.subscribe((state) => {
      if (state.roundPhase !== "idle") return;
      unsubscribe();
      resolve();
    });
  });

/**
 * runFreeSpinsAuto — plays free spins one after another through
 * `playRound` (handleSpin) while free spin mode is on, with no input: each
 * starts once the last has fully resolved. The last one's outro ends free
 * spin mode, and with it the loop. Only one runs at a time. If the server
 * fails FREE_SPIN_MAX_FAILURES times in a row it stops and SPIN works again,
 * so the player can retry.
 */
function runFreeSpinsAuto(playRound) {
  if (_freeSpinRunner) return _freeSpinRunner;
  const store = useGameStore.getState;
  store().setFreeSpinAuto(true);
  console.log("free spins: playing automatically");
  _freeSpinRunner = (async () => {
    let failures = 0;
    try {
      while (isFreeMode()) {
        await waitForIdleRound();
        await pauseMs(failures ? FREE_SPIN_RETRY_MS : FREE_SPIN_GAP_MS);
        if (!isFreeMode()) break;
        if (store().roundPhase !== "idle") continue;
        const result = await playRound();
        if (result?.completed) {
          failures = 0;
        } else if (++failures >= FREE_SPIN_MAX_FAILURES) {
          console.error(
            `free spins: ${failures} spins failed in a row — stopped; press SPIN to retry`,
          );
          break;
        }
      }
    } finally {
      _freeSpinRunner = null;
      store().setFreeSpinAuto(false);
      console.log("free spins: automatic play ended");
    }
  })();
  return _freeSpinRunner;
}

// Only one run at a time. A call during a run joins it, and the run keeps
// going until the background on screen is the latest one asked for.
const updateBackground = (landscape) => {
  _bgTarget = landscape;
  _bgUpdate ??= (async () => {
    try {
      let shown;
      do {
        shown = { landscape: _bgTarget, bonus: _bonusBackground };
        await showBackground(shown.landscape);
      } while (shown.landscape !== _bgTarget || shown.bonus !== _bonusBackground);
    } finally {
      _bgUpdate = null;
    }
  })();
  return _bgUpdate;
};

const showBackground = async (landscape) => {
  if (!_app) return;
  const bgAlias = backgroundAlias(landscape);
  const texture = await Assets.load(bgAlias);
  if (!_app) return;

  if (_bgSprite) {
    if (_app.stage.children.includes(_bgSprite))
      _app.stage.removeChild(_bgSprite);
    _bgSprite.destroy();
    _bgSprite = null;
  }

  const { designW, designH } = getScaleInfo(0, 0, landscape);
  const sprite = new Sprite(texture);
  sprite.x = 0;
  sprite.y = 0;
  sprite.width = designW;
  sprite.height = designH;
  _app.stage.addChildAt(sprite, 0);
  _bgSprite = sprite;
  // the painted waterfalls flow (only the landscape base background has them)
  _waterfalls?.destroy({ children: true });
  _waterfalls = null;
  const falls = landscape && !_bonusBackground ? GAME_CONFIG.landscape.waterfalls : null;
  if (falls?.length) _waterfalls = createWaterfalls(_app.stage, falls, 1);
  // flames in the cups beside the falls (landscape base background only)
  _flames?.destroy({ children: true });
  _flames = null;
  const flames = landscape && !_bonusBackground ? GAME_CONFIG.landscape.flames : null;
  if (flames?.length) _flames = createFlames(_app.stage, flames, 2);
  _prevLandscape = landscape;
  // the canvas keeps its design aspect (FIT), so on any other window shape
  // the rest of the screen is bars: fill them with the same background,
  // blurred and dimmed (the #game-bg-fill layer behind the canvas)
  const fill = document.getElementById("game-bg-fill");
  const url = Assets.resolver.resolveUrl(bgAlias);
  if (fill && typeof url === "string") {
    fill.style.backgroundImage = `url("${url}")`;
  }
};

/**
 * repositionSymbols — puts the symbol sprites on their grid cells, in
 * board space (boardLayout.js). Only at init: an orientation flip moves the
 * board container instead (setBoardLayout), so sprites mid-animation are
 * left alone.
 */
const repositionSymbols = () => {
  if (_symbolSprites.length === 0) return;
  const layout = BOARD; // board space; the orientation is setBoardLayout's
  const TOTAL_ROWS = 4;
  let idx = 0;
  for (let reel = 0; reel < 5; reel++) {
    for (let row = 0; row < TOTAL_ROWS; row++) {
      const sprite = _symbolSprites[idx];
      if (!sprite) {
        idx++;
        continue;
      }
      sprite.x = layout.startX + reel * layout.reelGap;
      sprite.y = layout.startY + (row - 1) * layout.rowGap; // row 0 = buffer, sits above startY
      sprite.scale.set(layout.scale);
      idx++;
    }
  }
};
// Lays the board out for an orientation: the container's transform maps
// board space onto that orientation's grid. Anything shown over the board
// (win amounts) follows via _relayouts.
const setBoardLayout = (landscape) => {
  if (!_boardContainer) return;
  const { x, y, scale } = boardTransform(landscape);
  _boardContainer.position.set(x, y);
  _boardContainer.scale.set(scale);
};

// Run after an orientation flip has laid the scene out again: things that
// are on screen for a while (win amounts, the BIG WIN popup) move with it.
const _relayouts = new Set();

// a board cell's centre in main scene space, as the board is laid out now
const boardCellInScene = (reel, row) => {
  const b = _boardContainer;
  return {
    x: b.x + (cellX(reel) - b.pivot.x) * b.scale.x,
    y: b.y + (cellY(row) - b.pivot.y) * b.scale.y,
  };
};

// A container in the main scene that stays on the middle cell of the
// board (reel 3, row 2) through orientation flips, for the win amounts:
// the board is masked, so they sit above it. release() removes it.
const boardCentreAnchor = () => {
  const anchor = new Container();
  anchor.label = "board-centre";
  anchor.eventMode = "none";
  anchor.zIndex = 8; // above the board (5), payline preview (6), counter (7)
  const place = () => anchor.position.copyFrom(boardCellInScene(2, 1));
  place();
  _mainScene.addChild(anchor);
  _relayouts.add(place);
  return {
    anchor,
    release: () => {
      _relayouts.delete(place);
      anchor.destroy({ children: true });
    },
  };
};

// covers the whole design canvas in either orientation (dims, blockers)
const COVER = 3000;

const updateBoardMask = (isLandscape) => {
  if (!_boardContainer) return;

  // Create only once
  if (!_boardMask) {
    _boardMask = new Graphics();
    _boardMask.alpha = 0.3; // red transparent for testing
    if (BOARD_MASK_ENABLED) {
      _boardContainer.mask = _boardMask;
    } else {
      // kept (the scatter camera move still lists it) but never drawn
      _boardMask.visible = false;
    }
    _mainScene.addChild(_boardMask);
  }

  _boardMask.clear();

  if (isLandscape) {
    _boardMask
      .rect(
        310, // x
        113, // y — 13 px above the top row, room for a win animation's pop
        1320, // width — ends at the right pillar (x 1630), mirroring the left edge
        806, // height — bottom edge unchanged (y 919)
      )
      .fill(0xff0000); // RED so you can see it
  } else {
    // the reels are centred (cells x ~86..1156); 39 px clear either side
    // bottom edge 12 px below the bottom row, room for a win animation's pop
    _boardMask.rect(47, 715, 1148, 672).fill(0xff0000);
  }
};
// While the game is in another window's shadow (behind it, minimised, an
// unfocused tab), the browser gives it only about one frame a second. By
// default GSAP then counts each of those frames as 33 ms and Pixi as 100 ms,
// so the round's animations crawl at a few % of their speed while timers and
// the server carry on, and the player comes back to a round barely moved.
// Frames up to this far apart count in full, so the round keeps real time;
// a longer gap (the page fully suspended) still counts as a pause.
const MAX_FRAME_GAP_MS = 2000;
gsap.ticker.lagSmoothing(MAX_FRAME_GAP_MS, 33);
Ticker.shared.maxElapsedMS = MAX_FRAME_GAP_MS; // Spine animations (symbols, Gonzo)

// Every button's press effect (QA: all buttons react when tapped). Anything
// with a pointer cursor counts. Centred buttons shrink while held and spring
// back; one laid out from its corner (menu text) would slide, so it dims
// instead. `pressEffect = false` opts out (e.g. the payline badges, which
// scale themselves); `pressFollowers` move with it (the STOP face on SPIN).
const PRESS_SCALE = 0.9;
const PRESS_DIM = 0.6;
function pressButton(target) {
  if (!target || target.destroyed || target.pressEffect === false) return null;
  const parts = [target, ...(target.pressFollowers ?? [])].filter((p) => !p.destroyed);
  const centred = target.anchor ? target.anchor.x === 0.5 && target.anchor.y === 0.5 : true;
  if (centred) {
    parts.forEach((p) => {
      p.pressBaseScale ??= { x: p.scale.x, y: p.scale.y };
      gsap.killTweensOf(p.scale);
      p.scale.set(p.pressBaseScale.x * PRESS_SCALE, p.pressBaseScale.y * PRESS_SCALE);
    });
  } else {
    parts.forEach((p) => {
      p.pressBaseAlpha ??= p.alpha;
      gsap.killTweensOf(p, "alpha");
      p.alpha = p.pressBaseAlpha * PRESS_DIM;
    });
  }
  return () =>
    parts.forEach((p) => {
      if (p.destroyed) return;
      if (centred) {
        gsap.to(p.scale, { ...p.pressBaseScale, duration: 0.25, ease: "back.out(3)" });
      } else {
        gsap.to(p, { alpha: p.pressBaseAlpha, duration: 0.2 });
      }
    });
}

const initPixi = (canvas) => {
  if (_initPromise) return _initPromise;

  // the visible screen (phone toolbars excluded; utils/viewport.js)
  const { width: winW, height: winH } = viewportSize();
  const landscape = winW > winH;
  const { designW, designH } = getScaleInfo(winW, winH, landscape);

  _app = new Application();

  _initPromise = _app
    .init({
      canvas,
      width: designW,
      height: designH,
      backgroundColor: 0x000000,
      antialias: true,
      resolution: 1,
      autoDensity: false,
    })
    .then(async () => {
      _app.ticker.maxElapsedMS = MAX_FRAME_GAP_MS; // see MAX_FRAME_GAP_MS
      // buttons take taps only on their painted pixels (QA #45)
      initAlphaHitTest(_app.renderer);
      // texts come back blank after the GPU context is lost (QA #54, #13)
      watchContextRestore(_app);
      const mainScene = new Container();
      mainScene.label = "main-scene";
      _app.stage.addChild(mainScene);
      _mainScene = mainScene;

      // sounds: loading starts now, the music on the first tap
      initSound();
      // every button tap clicks. Heard from Pixi's root dispatcher, which
      // sees every event whatever its handlers do (a listener on mainScene
      // would never fire: Pixi skips non-interactive containers, and making
      // mainScene interactive lets plain sprites block taps on buttons).
      // A display object can pick its own sound with `sfx` (a soundConfig
      // name), or null for none (SPIN plays its own); only things with a
      // pointer cursor count as buttons. Read on press, because a tap can
      // disable the button it landed on (+ reaching the highest bet).
      const pointerEvents = _app.renderer.events.rootBoundary.dispatch;
      let pressedButton = null;
      let releasePress = null;
      pointerEvents.on("pointerdown", (e) => {
        pressedButton = e.target?.cursor === "pointer" ? e.target : null;
        releasePress?.();
        releasePress = pressedButton ? pressButton(pressedButton) : null;
      });
      // the press effect lets go however the press ends
      const letGo = () => {
        releasePress?.();
        releasePress = null;
      };
      ["pointerup", "pointerupoutside", "pointercancel"].forEach((type) =>
        pointerEvents.on(type, letGo),
      );
      pointerEvents.on("pointertap", (e) => {
        if (!pressedButton || e.target !== pressedButton) return;
        if (pressedButton.sfx !== null) playSound(pressedButton.sfx ?? "click");
        pressedButton = null;
      });

      await registerAssetBundles();
      // only the background for this orientation; the others arrive via
      // backgroundLoadRest() once the game is on screen
      await updateBackground(landscape);
      applyScale(winW, winH, landscape);
    })
    .catch((err) => {
      console.error("PixiJS init failed:", err);
      _initPromise = null;
    });

  return _initPromise;
};

export default function GameCanvas({ pixiContainerRef }) {
  const canvasRef = useRef(null);
  const autoPlayRef = useRef(null);
  // the latest handleSpin, for the free spin runner (started from a listener)
  const handleSpinRef = useRef(null);
  const settingRef = useRef(null);
  const infoRef = useRef(null);
  const paytableRef = useRef(null);
  const paytable2Ref = useRef(null);
  const symbolTexturesRef = useRef(null);
  const tumbleDataRef = useRef([]);
  const { width, height, isLandscape } = useOrientation();
  const [showAutoplay, setShowAutoplay] = useState(false);
  const [selectedAutoSpin, setSelectedAutoSpin] = useState(null);

  // useSocketConnection();

  const reelData = useGameStore((state) => state.reelData);
  const { credit_point } = useGameStore();
  const winsymbol = useGameStore((state) => state.winsymbol);
  const tumbled_data = useGameStore((state) => state.tumbled_data);
  const reelDataRef = useRef(reelData);

  useEffect(() => {
    if (!reelData.length) return;
  }, [reelData, winsymbol]);
  useEffect(() => {
    reelDataRef.current = reelData;
    tumbleDataRef.current = tumbled_data;
  }, [reelData, tumbled_data]);

  // the latest SPIN handler, for the space bar
  const onSpinPressedRef = useRef(null);
  // Space works as SPIN / STOP (Settings > General "Spacebar to spin / stop
  // spin"): exactly what a tap on SPIN does now, and nothing while a popup
  // is open or SPIN itself can't be pressed
  useEffect(() => {
    const popupOpen = () =>
      [settingRef, infoRef, paytableRef, paytable2Ref].some(
        (ref) => ref.current && !ref.current.destroyed && ref.current.visible,
      ) ||
      Boolean(_autoPlayContainer && !_autoPlayContainer.destroyed && _autoPlayContainer.visible);
    const onKeyDown = (e) => {
      if (e.code !== "Space" && e.key !== " ") return;
      if (!useGameStore.getState().settings.spacebarSpin) return;
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
      e.preventDefault(); // no page scroll
      if (e.repeat || popupOpen()) return;
      const spin = _mainScene?.getChildByLabel("spin-button", true);
      if (!spin || !spin.visible || spin.eventMode === "none") return;
      onSpinPressedRef.current?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // ── One-time init ───────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    async function init() {
      await registerAssetBundles();
      // start the sheet and fonts now so they download alongside the
      // background instead of after it
      const sheetPromise = getGameTexture();
      const fontsPromise = loadFonts();
      await initPixi(canvas);

      // fonts too, so the HUD text is built in its real font
      const [sheet] = await Promise.all([sheetPromise, fontsPromise]);
      // const sprite = new Sprite(sheet.textures["A.png"]);
      _boardContainer = new Container();
      _boardContainer.label = "board-container";
      _boardContainer.sortableChildren = true;

      // Above background, below popups/UI
      _boardContainer.zIndex = 5;

      _mainScene.addChild(_boardContainer);
      // await loadMasaalPool(_mainScene, isLandscape);
      // win lines draw over the symbols, clipped by the same board mask
      // (off until the line art is ready)
      // try {
      //   await loadSpine("winLine", _boardContainer, isLandscape);
      //   stopWinLine(); // loadSpine starts it playing; keep it hidden until a win
      // } catch (err) {
      //   console.error("Failed to load win lines", err);
      // }

      // try {
      //   await loadSpine("masaal", _mainScene, isLandscape);
      // } catch (err) {
      //   console.error("Failed to load Masaal Spine", err);
      // }
      // sprite.anchor.set(0.5);
      // sprite.x = 960;
      // sprite.y = 550;

      // _mainScene.addChild(sprite);

      symbolTexturesRef.current = getSymbolTextures(sheet);

      const symbols = Object.values(symbolTexturesRef.current);
      _symbolSprites = [];
      let symbolIndex = 0;
      // for (let reel = 0; reel < 5; reel++) {
      //   for (let row = 0; row < 3; row++) {
      //     const texture = symbols[symbolIndex % symbols.length];
      //     const sprite = new Sprite(texture);
      //     sprite.anchor.set(0.5);
      //     sprite.zIndex = 1;
      //     _boardContainer.addChild(sprite);
      //     _symbolSprites.push(sprite);
      //     _mainScene.symbols = _symbolSprites;
      //     symbolIndex++;
      //   }
      // }
      const TOTAL_ROWS = 4; // 3 visible + 1 buffer row for seamless scroll-in

      // same order as `symbols`, so each starting sprite knows its symbol
      // (its Spine animations need it)
      const symbolKeys = Object.keys(symbolTexturesRef.current);
      for (let reel = 0; reel < 5; reel++) {
        for (let row = 0; row < TOTAL_ROWS; row++) {
          const texture = symbols[symbolIndex % symbols.length];
          const sprite = new Sprite(texture);
          sprite.symbolKey = symbolKeys[symbolIndex % symbolKeys.length];
          sprite.anchor.set(0.5);
          sprite.zIndex = 1;
          // the buffer row is parked just above the board and never used;
          // hidden so the mask can leave room for win animations up there
          if (row === 0) sprite.visible = false;
          _boardContainer.addChild(sprite);
          _symbolSprites.push(sprite);
          symbolIndex++;
        }
        _mainScene.symbols = _symbolSprites;
      }
      // the device may have turned while the game was loading: a flip that
      // ran meanwhile had no symbols, mask or HUD to move yet
      const builtFor = _prevLandscape ?? isLandscape;
      // Position sprites for the current orientation
      repositionSymbols();
      setBoardLayout(builtFor);
      loadSymbolSpines().then(() => {
        // debug: every symbol's Spine drawn over the board to check the fit
        if (!SPINE_FIT_DEBUG.enabled) return;
        const keyByTexture = new Map(
          Object.entries(symbolTexturesRef.current).map(([k, t]) => [t, k]),
        );
        _stopSpineFit = startSpineFit(
          _symbolSprites,
          _boardContainer,
          keyByTexture,
          SPINE_FIT_DEBUG,
        );
      });
      loadWinEffect();
      // the opening board's wilds show the Question tile, like after a spin
      // (not its plain WD picture); a spin already running does this itself
      loadWildSymbol().then(() => {
        // QA #12: from now on a WD is drawn as the Question tile everywhere
        // (the spinning reels too), never as its own picture (8.png)
        const wdPicture = symbolTexturesRef.current?.WD;
        const still = wdPicture && wildStillTexture(_app.renderer, wdPicture.orig);
        if (still) {
          symbolTexturesRef.current.WD = still;
          _symbolSprites.forEach((s) => {
            if (s.symbolKey === "WD") s.texture = still;
          });
        }
        if (useGameStore.getState().roundPhase === "idle") {
          revealWildSymbols(_symbolSprites);
        }
      });
      // createBoardMask(isLandscape);
      updateBoardMask(builtFor);
      updateSpines(builtFor);
      // symbolKeysRef.current = Object.keys(symbolTexturesRef.current);
      if (pixiContainerRef) {
        pixiContainerRef.current = _mainScene;
        // Initial UI load with the orientation at mount time
        await loadTexture(
          pixiContainerRef.current,
          builtFor,
          openAutoPlay,
          openSetting,
          openInfo,
          onSpinPressed,
          openPaytable,
          openAutoPlay,
        );
        _hudLandscape = builtFor;
        _uiReady = true;
        const landscapeNow = viewportIsLandscape();
        if (landscapeNow !== builtFor) {
          runOrientationFlip(landscapeNow, viewportSize().width, viewportSize().height);
        }
      }
    }

    init()
      .catch((err) => console.error("Game init failed:", err))
      .finally(async () => {
        // The screen opens only once /init has succeeded. No promise: no
        // token, so no /init was sent (App reports that).
        if (Database.gameStartPromise) {
          await Database.gameStartPromise;
          if (!Database.initSucceeded) {
            console.error("/init failed: staying on the loader");
            return;
          }
        }
        _gameOpened = true;
        hideLoader();
        // /init answered before the scene was up: open its free spins now
        enterResumedFreeSpins();
        // ...or play out a base round it left running
        resumeOpenRound();
        // The other orientation's background comes before the big downloads,
        // so turning the device doesn't have to wait for them
        const portraitNow = !viewportIsLandscape();
        await Assets.load(backgroundAlias(portraitNow)).catch((err) =>
          console.warn("other orientation's background failed to load", err),
        );
        loadSoundEffects();
        backgroundLoadRest();
        // the board greets the player: every symbol loops its opening
        // animation (OPENING_SYMBOL_ANIMATION in symbolConfig.js)
        // until the first spin (handleSpin stops it)
        loadSymbolSpines().then(() => {
          if (useGameStore.getState().roundPhase === "idle") {
            // playBoardIntro(_symbolSprites, OPENING_SYMBOL_ANIMATION);
          }
        });
        if (_mainScene) initGonzo(_mainScene, _prevLandscape ?? isLandscape);
      });

    // Free spins lock autoplay and the spin speed (spinControls, speedDial),
    // and play themselves one after another (runFreeSpinsAuto)
    const unsubscribeFs = onFsChange((_, flags) => {
      if (useGameStore.getState().freeSpinMode !== flags.freeSpinActive) {
        useGameStore.getState().setFreeSpinMode(flags.freeSpinActive);
      }
      // the MULTIPLIER bar turns over to X3 X6 X9 X15 as free spins open,
      // and back to X1 X2 X3 X5 once they are over
      setMultiplierMode(flags.freeSpinActive);
      if (flags.freeSpinActive) {
        runFreeSpinsAuto(() => handleSpinRef.current?.());
      }
    });

    // A free spin round still running at /init opens straight into free
    // spins: now if /init has already answered, or when it does
    // A base round still running at /init (e.g. mid-tumble) plays itself
    // out once the game is up: no request, no charge (getReelData)
    const resumeOpenRound = () => {
      if (!Database.openRound || !_uiReady || !_mainScene) return;
      if (useGameStore.getState().roundPhase !== "idle") return;
      setTimeout(() => {
        if (Database.openRound) handleSpinRef.current?.();
      }, 600);
    };
    Database.resumeHandler = () => {
      enterResumedFreeSpins();
      resumeOpenRound();
    };

    return () => {
      unsubscribeFs();
      Database.resumeHandler = null;
      destroyGonzo();
      _stopSpineFit?.();
      _stopSpineFit = null;
      if (pixiContainerRef) pixiContainerRef.current = null;
    };
  }, []); // run once on mount

  // Runs the background-swap + UI-rebuild pipeline for an orientation flip.
  // Serialized via _orientationFlipInProgress so that rapid/animated toggles
  // (which fire several intermediate resize events) never run two of these
  // at once. If a newer target arrives mid-flight, it's queued and applied
  // right after — so we always end up settled on the *latest* orientation
  // instead of racing on an intermediate one.
  //
  // The renderer, background and HUD switch together: until the new background
  // has loaded, the old scene stays in its own shape, fitted to the new window
  // (and covered by the loader if the background has to be fetched).
  const runOrientationFlip = async (landscape, w, h) => {
    _prevLandscape = landscape; // mark immediately so re-fires of this effect don't re-trigger a duplicate flip

    if (_orientationFlipInProgress) {
      _pendingFlipTarget = { landscape, w, h };
      // the canvas follows the window right away (in the layout on screen
      // now); the flip picks the new orientation up when it gets there
      applyScale(w, h, rendererIsLandscape());
      return;
    }

    _orientationFlipInProgress = true;
    let flipFinished;
    _flipDone = new Promise((resolve) => (flipFinished = resolve));
    let loaderShown = false;
    try {
      applyScale(w, h, rendererIsLandscape());
      // Nothing waits for the round: reels, tumbles and wins run in board
      // space (boardLayout.js), so moving the board container below puts
      // them in the new layout mid-animation.
      let target = _pendingFlipTarget ?? { landscape, w, h };
      _pendingFlipTarget = null;
      while (target) {
        // the window only changed size: no rebuild needed
        if (
          target.landscape === rendererIsLandscape() &&
          (!_uiReady || target.landscape === _hudLandscape)
        ) {
          applyScale(target.w, target.h, target.landscape);
          target = _pendingFlipTarget;
          _pendingFlipTarget = null;
          continue;
        }

        // stopWinLine(); // line positions are per orientation
        const alias = backgroundAlias(target.landscape);
        if (_gameOpened && !loaderShown && !Assets.cache.has(alias)) {
          loaderShown = true;
          showLoader();
        }
        try {
          await updateBackground(target.landscape);
        } catch (err) {
          // no background is still better than a half-switched layout
          console.error("orientation flip: background failed to load", err);
        }
        // the window may have changed again while the background loaded
        const newer = _pendingFlipTarget;
        if (newer?.landscape === target.landscape) {
          target = newer;
          _pendingFlipTarget = null;
        }
        applyScale(target.w, target.h, target.landscape);

        // the new layout starts unzoomed (a push-in playing jumps to its end)
        snapCameraHome();
        setBoardLayout(target.landscape);
        updateBoardMask(target.landscape);
        updateSpines(target.landscape);
        gonzoSetLayout(target.landscape);
        setFreeSpinCounterLayout(target.landscape);
        _relayouts.forEach((relayout) => relayout());

        if (_uiReady && _mainScene) {
          await loadTexture(
            _mainScene,
            target.landscape,
            openAutoPlay,
            openSetting,
            openInfo,
            onSpinPressed,
            openPaytable,
            openAutoPlay,
          );
          _hudLandscape = target.landscape;
          if (autoPlayRef.current?.visible) {
            autoPlayRef.current = await loadAutoPlay(
              _mainScene,
              target.landscape,
              startAutoPlay,
            );
          }
          if (settingRef.current?.visible) {
            settingRef.current = await loadSetting(
              _mainScene,
              target.landscape,
            );
          }
          if (infoRef.current?.visible) {
            infoRef.current = await loadInfo(_mainScene, target.landscape);
          }
          if (paytableRef.current?.visible) {
            paytableRef.current = await loadPaytable(
              _mainScene,
              target.landscape,
              openPaytable2,
            );
          }
        }

        // Pick up a newer target if one arrived while we were rebuilding.
        target = _pendingFlipTarget;
        _pendingFlipTarget = null;
      }
    } finally {
      _orientationFlipInProgress = false;
      flipFinished();
      if (loaderShown) hideLoader();
    }
  };

  // ── Orientation / resize changes ────────────────────────────────────────
  // This effect fires whenever isLandscape, width, or height changes.
  // It always re-applies the CSS scale, and when the orientation *flips*
  // it also swaps the background AND rebuilds the UI sprites so their
  // positions match the new design resolution — no page reload needed.
  useEffect(() => {
    if (!_app?.renderer) return;

    // A flip in progress is told about every change. Applying this size to
    // the renderer here would resize it before the scene has switched.
    if (_orientationFlipInProgress || _prevLandscape !== isLandscape) {
      runOrientationFlip(isLandscape, width, height);
    } else {
      applyScale(width, height, isLandscape);
    }
  }, [width, height, isLandscape]);

  //===================
  // functions
  //=====================

  // Autoplay: plays rounds through handleSpin until the count runs out or
  // something stops it (autoplayController.js).
  const startAutoPlay = (count) => {
    playSound(canAffordSpin() && canAffordRounds(count) ? "autoplayStart" : "clickFail");
    return startAutoplay(count, handleSpin);
  };

  // SPIN button: a manual spin, or Stop while autoplay runs. Anything else
  // (a round in progress, too little balance) is ignored.
  const onSpinPressed = () => {
    if (useGameStore.getState().autoplay.active) {
      stopAutoplay();
      return;
    }
    // STOP while the reels spin (manual play): they land straight away
    if (
      useGameStore.getState().roundPhase === "spinning" &&
      !useGameStore.getState().freeSpinAuto
    ) {
      requestQuickStop();
      return;
    }
    // free spins play themselves
    if (useGameStore.getState().freeSpinAuto) return;
    if (!canAffordSpin()) {
      console.warn("spin: balance too low for the current bet");
      playSound("clickFail");
      return;
    }
    if (useGameStore.getState().roundPhase !== "idle") return;
    playSound("click");
    handleSpin();
  };
  onSpinPressedRef.current = onSpinPressed;
  // The board cells of every win line. Each line in the spin response is
  // { line_index, symbol, position: [[reel, row], ...] }; each reel's sprites
  // are [buffer, row0, row1, row2], so cell [reel, row] is sprite
  // reel * 4 + 1 + row. A cell on two lines is only animated once.
  const getWinLineSprites = (winLines) => {
    const cells = new Set();
    (winLines ?? []).forEach((line) =>
      (line.position ?? []).forEach(([reel, row]) => {
        const sprite = _symbolSprites[reel * 4 + 1 + row];
        if (sprite) cells.add(sprite);
      }),
    );
    return [...cells];
  };

  // How long each winning cell's frame effect should last: as long as that
  // cell's symbol animation, so the two start and end together. Wild cells
  // (the Question has no symbol animation) match the longest one around them.
  const effectLengths = (sprites) => {
    const own = (s) =>
      isWildRevealed(s)
        ? 0
        : symbolAnimationDuration(s.symbolKey, WIN_SYMBOL_ANIMATION);
    const longest = Math.max(0, ...sprites.map(own));
    return (sprite) => own(sprite) || longest;
  };

  // A line's own win, else NaN. The server sends it as `line_win` (QA #38:
  // each line shows its own amount as it plays)
  const lineWin = (line) =>
    Number(line?.line_win ?? line?.payout ?? line?.win ?? line?.amount ?? line?.line_payout);

  // The win amount rising into the middle of the board for as long as
  // `sprites` animate. The centre is the middle cell (reel 3, row 2), in
  // main scene space: the board is masked, so the amount sits above it.
  const showBoardWin = (amount, sprites) => {
    if (!_boardContainer || !_mainScene) return Promise.resolve();
    const lengthOf = effectLengths(sprites);
    const hold = Math.max(0, ...sprites.map(lengthOf));
    const { anchor, release } = boardCentreAnchor();
    return showWinAmount(anchor, amount, { x: 0, y: 0 }, hold).finally(release);
  };

  // the round's total win over the middle of the board, once every line
  // win (and tumble) has played
  const showRoundTotal = (amount) => {
    if (!_boardContainer || !_mainScene) return Promise.resolve();
    const { anchor, release } = boardCentreAnchor();
    return showTotalWin(anchor, amount, { x: 0, y: 0 }, 1.6).finally(release);
  };

  const removeWinner = async (winLines, amount = Database.boardWin) => {
    const winners = getWinLineSprites(winLines);
    if (!winners.length) return;
    // lines keep showing (one after another) until the next spin
    // playWinLines(
    //   winLines.map((line) => line.line_index),
    //   isLandscape,
    // );
    await Promise.all([
      playWinEffects(winners, undefined, effectLengths(winners)),
      playWinningSymbols(winners),
      showBoardWin(amount, winners),
    ]);
  };

  // Win presentation. On Regular speed, when there is more than one winning
  // line (QA #38) or a line runs through a revealed wild, the lines play one
  // after another, in the server's order, each with only its own path, its
  // cells and its own amount: the line's wilds turn into its symbol
  // ([D, D, WD] -> [D, D, D]), the line plays, the wilds turn back to the
  // Question, then the next line. A single plain line plays as is.
  // On Quick / Super quick every winning cell still plays at once, and the
  // wilds turn too: all together (each into the symbol of the first winning
  // line through it), then back. The turn itself always plays at normal
  // speed, so the symbol a wild becomes can be seen at every spin speed.
  const presentWins = async (winLines) => {
    const lines = winLines ?? [];
    // this board's win against the total bet picks the win sound
    if (lines.length) playWinSound(Number(Database.boardWin) / getSpinBet());
    const regularSpeed =
      useGameStore.getState().settings.spinSpeed === "regular";
    const usesWild = (line) => getWinLineSprites([line]).some(isWildRevealed);
    // every line has its own amount: show those; otherwise the board's total
    const perLine = lines.length > 0 && lines.every((l) => lineWin(l) > 0);
    const oneByOne = lines.length > 1 || lines.some(usesWild);
    if (!regularSpeed || !oneByOne) {
      const total = perLine
        ? lines.reduce((sum, l) => sum + lineWin(l), 0)
        : Database.boardWin;
      // every winning payline drawn complete while the win plays
      showWinPaylines(lines.map((l) => l.line_index));
      // fast speeds: the winning wilds turn into their line's symbol, all at once
      const wildSymbol = new Map(); // wild sprite -> the symbol it shows
      lines.forEach((line) =>
        getWinLineSprites([line])
          .filter(isWildRevealed)
          .forEach((sprite) => {
            if (!wildSymbol.has(sprite)) wildSymbol.set(sprite, line.symbol);
          }),
      );
      const bySymbol = new Map();
      wildSymbol.forEach((symbol, sprite) =>
        bySymbol.set(symbol, [...(bySymbol.get(symbol) ?? []), sprite]),
      );
      // at normal speed, whatever the spin speed: otherwise it's too quick to
      // see which symbol the wild became
      await Promise.all(
        [...bySymbol].map(([symbol, sprites]) => turnWildsTo(sprites, symbol)),
      );
      await removeWinner(lines, total);
      if (wildSymbol.size) await turnWildsBack([...wildSymbol.keys()]);
      clearWinPaylines();
      return;
    }
    for (const [i, line] of lines.entries()) {
      const sprites = getWinLineSprites([line]);
      const wilds = sprites.filter(isWildRevealed);
      // one line at a time here: just its path
      showWinPaylines([line.line_index]);
      if (wilds.length) await turnWildsTo(wilds, line.symbol);
      // per line when known, else the board's total once, with the first line
      const amount = perLine ? lineWin(line) : i === 0 ? Database.boardWin : 0;
      await Promise.all([
        playWinEffects(sprites, undefined, effectLengths(sprites)),
        playWinningSymbols(sprites), // the wilds' Question shows the symbol itself
        showBoardWin(amount, sprites),
      ]);
      if (wilds.length) await turnWildsBack(wilds);
    }
    clearWinPaylines();
  };

  /**
   * handleSpin — one full round: request, reels, wins, tumbles. Resolves
   * { completed } once everything has finished: true only when the server
   * answered and the round fully resolved. useGameStore.roundPhase follows
   * it (spinning -> resolving -> idle), and only one round can run at once.
   */
  // The MULTIPLIER bar shows what the board on screen is paid at: the
  // server's `multiplier` for that board, lit only when the board has wins.
  // The server steps its multiplier on every tumble, even when the new board
  // then has no win; lighting that step showed a multiplier nothing was paid
  // at (QA #47: up with no payline; #42: X3 after one paid match; #40: the
  // bar a step off the paid multiplier). A board without wins keeps the
  // last paid cell (X1 / X3 in free spins at the start of a round).
  const showPaidMultiplier = () => {
    if (Database.winLines?.length) setMultiplier(Database.tumbleMultiplier);
  };

  const handleSpin = async (blackbg) => {
    // a flip switching the layout: the round starts in the new one
    await _flipDone;
    const { roundPhase, setRoundPhase } = useGameStore.getState();
    if (roundPhase !== "idle") return { completed: false };
    setRoundPhase("spinning");
    let completed = false;

    // Database keeps the last response if this spin's request fails, so
    // this count tells whether the server actually answered this spin
    const responsesBefore = Database.spinResponses;
    gonzoSpinStarted();
    clearPaylineHighlights();
    hidePaylinePreview(); // the reels are about to move under it
    clearWinPaylines();
    stopSymbolAnimations(); // e.g. the opening idle, if SPIN came early
    resetMultiplier(); // a new round starts at the lowest: X1, or X3 in free spins

    // a free spin round resumed from /init (no intro played): straight into
    // free spin mode
    // Only a round /init reported as running counts: a spin response with
    // free_game_status but no free_game_trigger never switches modes.
    // (Normally already done when the game opened; this catches an /init
    // that answered after the first SPIN.)
    await enterResumedFreeSpins();
    // the mode this round is played in decides what follows it: the intro
    // (first award), a retrigger, or the outro (last free spin)
    const freeModeAtStart = isFreeMode();
    // the WIN box: this round's win so far (free spins: their total so far)
    const showRoundWinSoFar = () =>
      setHudWin((freeModeAtStart ? _freeSpinWin : 0) + (Number(Database.roundWin) || 0));
    setHudWin(freeModeAtStart ? _freeSpinWin : 0);

    // Landing callbacks from spinReels, fired once per reel in order. Two
    // scatters down with reels still to come: Gonzo moondances while the
    // rest slow down; his dance and the slowed reels last equally long.
    let scatterSteps = 0;
    let scattersHeard = 0;
    let moondance = Promise.resolve();
    const landingHooks = {
      anticipationSeconds: gonzoAnimationSeconds(GONZO_ANIM.moonDance, MOONDANCE_FALLBACK_SECONDS),
      onReelLanded: (reel, scatters) => {
        const speed = useGameStore.getState().settings.spinSpeed;
        playSound(
          speed === "superQuick"
            ? "reelLandSuperQuick"
            : speed === "quick"
              ? "reelLandQuick"
              : "reelLand",
        );
        if (scatters > scattersHeard) playSound("scatterLand");
        scattersHeard = scatters;
        for (; scatterSteps < Math.min(scatters, 2); scatterSteps++) {
          setFsPhase(scatterSteps === 0 ? FS.SCATTER_1_LANDED : FS.SCATTER_2_LANDED);
        }
      },
      onAnticipation: ({ timeScale }) => {
        if (!setFsPhase(FS.GONZO_MOONDANCE)) return;
        moondance = gonzoMoonDance(timeScale);
        setFsPhase(FS.SLOW_REEL_LANDING);
      },
    };

    try {
      // stopWinLine(); // clear the last spin's win lines
      await resetCamera(); // pull back out if a scatter zoomed in last spin
      playSound("reelsStart");
      await spinReels(
        _symbolSprites,
        symbolTexturesRef.current,
        layoutLandscape(),
        reelDataRef,
        blackbg,
        landingHooks,
      );
      setFsPhase(FS.ALL_REELS_LANDED);
      // WD symbols landed as their image; now they flip to the Question
      await revealWildSymbols(_symbolSprites);

      const answered = Database.spinResponses !== responsesBefore;
      if (!answered) return { completed: false }; // request failed / rejected
      setRoundPhase("resolving");
      setFsPhase(FS.PAYOUT_AND_TUMBLING);
      showPaidMultiplier();
      if (freeModeAtStart) {
        updateFreeSpinCounter();
        playSound("freeSpinTick");
      }

      // this spin's response awards free spins (free_game_trigger) — not
      // just a scatter landing. Everything about it waits for the round
      // (wins and every tumble) to finish first.
      // A tumble can award them too (scatters dropping in, QA #53): any
      // response of the round that triggers counts (see the tumble loop).
      let triggered = Database.freeGameTrigger;

      // winning lines' badges stay lit until the next spin
      highlightPaylines((Database.winLines ?? []).map((l) => l.line_index));
      const winLinesInRound = Database.winLines?.length ?? 0;
      await presentWins(Database.winLines);
      showRoundWinSoFar();

      // Tumbles: while the board has wins and the server says the round
      // tumbles on, blast the winners, fetch the next board from /spintumble
      // and drop it in; repeat while the new board wins again
      let tumbles = 0;
      while (
        Database.tumblingStatus &&
        Database.winLines?.length &&
        tumbles < MAX_TUMBLES
      ) {
        // getTumbleData replaces winLines, so take this board's cells first
        const cells = Database.winLines.flatMap((line) => line.position ?? []);
        const nextGrid = await getTumbleData();
        if (!nextGrid) break; // leave the board as it is rather than invent one
        tumbles++;
        // this tumble's board won free spins (a later tumble saying false
        // doesn't take them back)
        if (Database.freeGameTrigger) triggered = true;
        // the server lists the symbols that dropped into each reel: there
        // should be one per blasted cell there
        Database.newGridSymbols?.forEach((dropped, reel) => {
          const blasted = new Set(
            cells.filter(([r]) => r === reel).map(([, row]) => row),
          ).size;
          if (dropped.length !== blasted) {
            console.warn(
              `tumble: reel ${reel} blasted ${blasted} but the server dropped ${dropped.length}`,
            );
          }
        });
        clearPaylineHighlights();
        playSound("tumbleBlast");
        await playTumble(
          _symbolSprites,
          symbolTexturesRef.current,
          layoutLandscape(),
          cells,
          nextGrid,
        );
        await revealWildSymbols(_symbolSprites);
        // steps up only now, and only if this new board wins (see
        // showPaidMultiplier)
        showPaidMultiplier();
        highlightPaylines(Database.winLines.map((line) => line.line_index));
        await presentWins(Database.winLines);
        showRoundWinSoFar();
      }

      // the round has fully played out
      setFsPhase(FS.ROUND_COMPLETED);
      // the balance the server sent for this round, now that it has played out
      Database.commitCreditPoints();
      if (freeModeAtStart) _freeSpinWin += Database.roundWin;
      // never cut Gonzo's moondance short
      await moondance;

      // a base round that won at least BIG_WIN_X times the bet: the BIG WIN
      // popup with coins and Gonzo collecting (smaller wins have already
      // shown their amount over the board). Free spins show theirs once,
      // as the total at the outro.
      const bigWin = !freeModeAtStart && isBigWin(Database.roundWin);
      if (bigWin) {
        await playBigWinPopup(Database.roundWin);
      } else if (Database.roundWin > 0) {
        // every line win has shown its amount: now the round's total
        await showRoundTotal(Database.roundWin);
      }

      if (triggered && !freeModeAtStart) {
        await runFreeSpinActivation();
      } else if (triggered) {
        await runFreeSpinRetrigger();
      } else if (freeModeAtStart && !Database.freeRoundActive) {
        await runFreeSpinOutro();
      } else {
        setFsPhase(freeModeAtStart ? FS.FREE_SPIN_ACTIVE : FS.BASE_GAME);
      }

      // Gonzo hears how a base round went and decides for himself whether
      // to react; it never holds the game up
      // (not after a big win: he has just celebrated it)
      if (!freeModeAtStart && !triggered && !bigWin) {
        gonzoRoundResult({
          win: Database.roundWin,
          bet: getSpinBet(),
          winLines: winLinesInRound,
          tumbles,
        });
      }
      completed = true;
    } catch (err) {
      console.error("spin: round failed", err);
    } finally {
      // a failed round goes back to where this mode rests
      const rest = isFreeMode() ? FS.FREE_SPIN_ACTIVE : FS.BASE_GAME;
      if (fsPhase() !== rest) resetFsPhase();
      useGameStore.getState().setRoundPhase("idle");
    }
    return { completed };
  };

  handleSpinRef.current = handleSpin;

  // ── free spin sequences (after the round that leads into them) ─────────

  // The scatter celebration: the scatters' Spine on their cells while Gonzo
  // does his moondance. Resolves once both have completed, so the dance is
  // never cut short by what follows (the intro outranks it).
  const celebrateScatters = () =>
    Promise.all([playScatters(_symbolSprites), gonzoMoonDance()]);

  // First award: scatter celebration -> the reels slide apart and shake ->
  // with the board open, Gonzo's FreeSpinIntro -> once it has completed,
  // through black: everything reset, free spin mode on.
  const runFreeSpinActivation = async () => {
    if (!setFsPhase(FS.SCATTER_CELEBRATION)) return; // already running
    await celebrateScatters();

    setFsPhase(FS.REEL_DISTORTION_AND_CAMERA_ZOOM);
    playSound("scatterShake");
    // shaken through its pivot: its position is the layout's (and the camera's)
    await playScatterShift(_symbolSprites, layoutLandscape(), _boardContainer.pivot);
    // Gonzo's intro on the opened board. When it is INTRO_ZOOM_AT of the
    // way through, the camera pushes in on the gate (GAME_CONFIG
    // cameraFocus): background, board and mask zoom together while the
    // reels, badges, spin button and its base fade out, timed to end with
    // the intro. Nothing moves on until both have completed; resetCamera,
    // while the screen is black below, puts everything back.
    setFsPhase(FS.GONZO_FREESPININTRO);
    // Gonzo's intro with the push-in timed to it
    const intro = gonzoFreeSpinIntro(); // resolves on its complete event
    const introSeconds = gonzoAnimationSeconds(GONZO_ANIM.freeSpinIntro, 5.2);
    const zoom = gonzoWhenProgress(GONZO_ANIM.freeSpinIntro, INTRO_ZOOM_AT).then(
      () =>
        playCameraZoom(
          [_bgSprite, _waterfalls, _flames, _boardContainer, _boardMask].filter(Boolean),
          (layoutLandscape() ? GAME_CONFIG.landscape : GAME_CONFIG.portrait)
            .cameraFocus,
          { x: _app.renderer.width / 2, y: _app.renderer.height / 2 },
          [
            _boardContainer,
            _mainScene.getChildByLabel("payline-badges"), // they frame the reels
            _mainScene.getChildByLabel("spin-button", true),
            ..._mainScene.getChildrenByLabel("spin-base", true),
            !layoutLandscape() && _mainScene.getChildByLabel("board-frame"),
          ].filter(Boolean),
          Math.max(1, introSeconds * (1 - INTRO_ZOOM_AT)),
        ),
    );
    await Promise.all([intro, zoom]);

    // while the screen is black: reels back in their columns (camera too,
    // if it was zoomed), the bonus background (BG2) in, the counter up
    await playBlackTransition(
      _app.stage,
      COVER, // the screen may turn while it is black
      COVER,
      async () => {
        await resetCamera(0);
        resetScatterShift(_symbolSprites, layoutLandscape());
        await setBonusBackground(true);
        _freeSpinWin = 0;
        showFreeSpinCounter(_mainScene, layoutLandscape());
      },
    );
    // back on screen: Gonzo drops in at his usual spot (where the game
    // opens with him) and stays through the free spins; the first free
    // spin waits for his entry to finish
    await gonzoFreeSpinEntry();
    setFsPhase(FS.FREE_SPIN_ACTIVE);
  };

  // More free spins during free spins: the scatters celebrate and the
  // counter takes the server's new count. No second intro.
  const runFreeSpinRetrigger = async () => {
    if (!setFsPhase(FS.SCATTER_CELEBRATION)) return;
    await celebrateScatters();
    updateFreeSpinCounter({ pop: true });
    playSound("freeSpinRetrigger");
    setFsPhase(FS.FREE_SPIN_ACTIVE);
  };

  // A win of at least BIG_WIN_X times the bet gets the BIG WIN popup;
  // anything less just shows its amount over the board as usual.
  const isBigWin = (amount) =>
    Number(amount) > 0 && Number(amount) >= getSpinBet() * BIG_WIN_X;

  /**
   * playBigWinPopup — the BIG WIN celebration for `total`: the board dims,
   * the winner popup comes in with the amount counting up in its middle,
   * coins spray out of it while Gonzo comes over (bigWin_In) and collects
   * them in his hat (bigWin_middle, looped while coins are in the air),
   * bigWin_Out, then the popup closes. Resolves once it is gone.
   * `fsPhases`: also step the free spin outro phases (COIN_ANIMATION,
   * GONZO_EXIT); `keepDim`: leave the dim up and hand it back (the free
   * spin outro fades through black from it).
   */
  // COLLECT: coins from `fromObject` (the popup's amount) into the BALANCE
  // box (betPanel's "balance-panel"), with a coin sound as they land.
  // Resolves once the last one is in (at once if either isn't there).
  const collectCoinsToBalance = (fromObject) => {
    const balancePanel = _mainScene?.getChildByLabel?.("balance-panel", true);
    if (!balancePanel || !fromObject || fromObject.destroyed) return Promise.resolve();
    const b = balancePanel.getBounds();
    const from = _mainScene.toLocal(fromObject.getGlobalPosition());
    const to = _mainScene.toLocal({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
    playSound("goldRainStart");
    return flyCoinsTo(_mainScene, from, to, { zIndex: OUTRO_Z + 5 });
  };

  // dev only: open the BIG WIN popup from the console to try it,
  // e.g. showBigWin(1250)
  if (import.meta.env.DEV) {
    window.showBigWin = (amount = 500) => playBigWinPopup(Number(amount) || 500);
  }

  const playBigWinPopup = async (total, { fsPhases = false, keepDim = false } = {}) => {
    if (fsPhases) setFsPhase(FS.COIN_ANIMATION);

    // dims the board and takes every tap while the popup is up
    const dim = new Graphics().rect(0, 0, COVER, COVER).fill(0x000000);
    dim.alpha = 0;
    dim.eventMode = "static";
    dim.zIndex = OUTRO_Z;
    _mainScene.addChild(dim);
    gsap.to(dim, { alpha: 0.7, duration: 0.35 });

    // bigWin In / middle / Out are authored from his usual spot (they
    // travel to the centre themselves): there, drawn over the dim and the
    // popup so he is seen collecting the coins
    gonzoCentreStage(false, OUTRO_Z + 2);

    // where the popup goes in the orientation the scene is in now
    const placement = () => {
      const { width, height } = _app.renderer;
      const layout = layoutLandscape() ? GAME_CONFIG.landscape : GAME_CONFIG.portrait;
      return { layout, popupCfg: { x: width / 2, y: height / 2, scale: 0.7, ...layout.winPopup } };
    };
    let { popupCfg } = placement();
    const popup = new Container();
    popup.label = "big-win-popup";
    popup.eventMode = "passive"; // only COLLECT takes taps
    popup.zIndex = OUTRO_Z + 1;
    popup.position.set(popupCfg.x, popupCfg.y);
    _mainScene.addChild(popup);

    const frame = new Sprite(getTexture("winner-popup.png"));
    frame.anchor.set(0.5);
    popup.addChild(frame);
    const frameW = frame.texture?.orig?.width || 1175;
    let fit = popupCfg.scale;

    // under "BIG WIN", as in the design: "CONGRATULATIONS!" and "YOU WON
    // <amount>!" in cream serif capitals, then COLLECT on the frame's bottom
    // edge (popup pixels, from its centre). Spaced so none of them touch.
    const CONGRATS_Y = 75;
    const AMOUNT_Y = 185;
    const COLLECT_Y = 352;
    const AMOUNT_MAX_W = frameW * 0.72; // clear of the corner ornaments
    const popupText = (size) => ({
      fontFamily: [FONTS.palatino, "Georgia", "serif"],
      fontWeight: "bold",
      fontSize: size,
      fill: 0xfff1cf,
      stroke: { color: 0x3a1b00, width: 10 },
      dropShadow: { color: 0x000000, alpha: 0.45, blur: 5, distance: 5, angle: Math.PI / 2 },
      align: "center",
    });
    const congrats = new Text({ text: "CONGRATULATIONS!", style: popupText(84) });
    congrats.anchor.set(0.5);
    congrats.y = CONGRATS_Y;
    if (congrats.width > AMOUNT_MAX_W) congrats.scale.set(AMOUNT_MAX_W / congrats.width);
    popup.addChild(congrats);
    const amount = new Text({ text: "", style: popupText(92) });
    amount.anchor.set(0.5);
    amount.y = AMOUNT_Y;
    popup.addChild(amount);
    const drawAmount = (v) => {
      if (amount.destroyed) return;
      amount.text = `YOU WON ${formatMoney(v)}!`;
      amount.scale.set(1);
      if (amount.width > AMOUNT_MAX_W) amount.scale.set(AMOUNT_MAX_W / amount.width);
    };
    drawAmount(0);

    // COLLECT: the whole amount at once, then the popup closes straight
    // away. Left alone, it closes by itself once the amount has counted up.
    let collectNow = null;
    const tapped = new Promise((resolve) => (collectNow = resolve));
    let collectedEarly = false;
    const collect = new Container();
    collect.label = "big-win-collect";
    collect.y = COLLECT_Y;
    collect.addChild(
      new Graphics()
        .roundRect(-170, -48, 340, 96, 48)
        .fill(0x17766f)
        .stroke({ color: 0xe7b54a, width: 7 }),
      new Graphics().roundRect(-156, -40, 312, 36, 18).fill({ color: 0xffffff, alpha: 0.12 }),
    );
    const collectLabel = new Text({
      text: "COLLECT",
      style: { ...popupText(52), fill: 0xf6d77a, stroke: { color: 0x0b3b37, width: 6 } },
    });
    collectLabel.anchor.set(0.5);
    collect.addChild(collectLabel);
    collect.eventMode = "static";
    collect.cursor = "pointer";
    const collectIt = () => {
      if (collectedEarly) return;
      collectedEarly = true;
      collect.eventMode = "none";
      collect.cursor = "default";
      dim.cursor = "default";
      collectNow();
    };
    collect.on("pointertap", collectIt);
    // a tap anywhere on the dark overlay collects too
    dim.cursor = "pointer";
    dim.on("pointertap", collectIt);
    popup.addChild(collect);

    popup.scale.set(fit * 0.3);
    popup.alpha = 0;
    playSound("freeSpinTotal");
    gsap.to(popup, { alpha: 1, duration: 0.25 });

    // the screen turned while it is up: the popup moves to the new layout's spot
    const relayout = () => {
      ({ popupCfg } = placement());
      fit = popupCfg.scale;
      popup.position.set(popupCfg.x, popupCfg.y);
      if (!gsap.isTweening(popup.scale)) popup.scale.set(fit);
    };
    _relayouts.add(relayout);
    await new Promise((resolve) =>
      gsap.to(popup.scale, {
        x: fit,
        y: fit,
        duration: 0.6,
        ease: "back.out(1.6)",
        onComplete: () => {
          popup.scale.set(fit); // the layout's, if the screen turned meanwhile
          resolve();
        },
      }),
    );

    // No coins (removed): the amount counts up, holds a moment so it can be
    // read, then the popup goes. COLLECT shows the total at once and closes.
    // (was: startCoinFountain spraying coins out of the amount, with the
    // goldRainStart / goldRainLoop / goldRainEnd sounds, for
    // BIG_WIN_COIN_SECONDS)
    const counter = { v: 0 };
    gsap.to(counter, {
      v: total,
      duration: BIG_WIN_COUNT_SECONDS,
      ease: "power1.out",
      onUpdate: () => drawAmount(counter.v),
      onComplete: () => drawAmount(total),
    });
    tapped.then(() => {
      gsap.killTweensOf(counter);
      drawAmount(total);
    });
    await Promise.race([
      new Promise((r) => gsap.delayedCall(BIG_WIN_COUNT_SECONDS + BIG_WIN_HOLD_SECONDS, r)),
      tapped,
    ]);
    gsap.killTweensOf(counter);
    drawAmount(total);

    // all coins in: his exit, then the popup goes
    if (fsPhases) setFsPhase(FS.GONZO_EXIT);
    await gonzoFreeSpinStep(GONZO_ANIM.outroExit, { hold: false });
    gonzoCentreStage(false);
    // after COLLECT: closes at once (the full amount was just drawn)
    await new Promise((r) => gsap.delayedCall(collectedEarly ? 0.15 : 0.5, r));
    // the win's coins fly out of the amount into the BALANCE box while the
    // popup goes (above the dim and the popup)
    const coinsIn = collectCoinsToBalance(amount);
    gsap.to(popup.scale, { x: fit * 0.6, y: fit * 0.6, duration: 0.3, ease: "back.in(1.6)" });
    await new Promise((resolve) =>
      gsap.to(popup, { alpha: 0, duration: 0.3, onComplete: resolve }),
    );
    await coinsIn;
    gsap.killTweensOf(popup);
    gsap.killTweensOf(popup.scale);
    _relayouts.delete(relayout);
    popup.destroy({ children: true });

    if (keepDim) return dim;
    await new Promise((resolve) =>
      gsap.to(dim, { alpha: 0, duration: 0.3, onComplete: resolve }),
    );
    dim.destroy();
    return null;
  };

  // The last free spin has played out:
  //   FreeSpinOutro plays on its own (no dim, no coins) -> on its complete,
  //   a total of at least BIG_WIN_X times the bet gets the BIG WIN popup
  //   (playBigWinPopup); a smaller one just shows its amount over the board
  //   -> through black back to the base game.
  const runFreeSpinOutro = async () => {
    if (!setFsPhase(FS.FREE_SPIN_OUTRO)) return;
    hideFreeSpinCounter();

    // takes every tap while FreeSpinOutro plays (invisible)
    const blocker = new Graphics().rect(0, 0, COVER, COVER).fill(0x000000);
    blocker.alpha = 0;
    blocker.eventMode = "static";
    blocker.zIndex = OUTRO_Z;
    _mainScene.addChild(blocker);

    gonzoCentreStage(true, OUTRO_Z + 1);
    await gonzoFreeSpinStep(GONZO_ANIM.freeSpinOutro);

    let dim = null;
    if (isBigWin(_freeSpinWin)) {
      dim = await playBigWinPopup(_freeSpinWin, { fsPhases: true, keepDim: true });
    } else {
      // an ordinary total: its amount over the board, Gonzo back to breathing
      setFsPhase(FS.COIN_ANIMATION);
      gonzoCentreStage(false);
      gonzoFreeSpinStep(GONZO_ANIM.idle, { hold: false });
      playSound("freeSpinTotal");
      const { anchor, release } = boardCentreAnchor();
      await showWinAmount(anchor, _freeSpinWin, { x: 0, y: 0 }, 2.5).finally(release);
      setFsPhase(FS.GONZO_EXIT);
    }

    await playBlackTransition(_app.stage, COVER, COVER, async () => {
      blocker.destroy();
      if (dim) {
        gsap.killTweensOf(dim);
        dim.destroy();
      }
      gonzoCentreStage(false);
      await setBonusBackground(false);
    });
    setFsPhase(FS.BASE_GAME);
  };
  const openAutoPlay = async () => {
    if (!_mainScene) return;
    // while a session runs only the STOP button (SPIN) stops it
    if (useGameStore.getState().autoplay.active) return;
    if (useGameStore.getState().roundPhase !== "idle") return;
    if (useGameStore.getState().freeSpinMode) return; // no autoplay in free spins
    if (!canAffordSpin()) return; // not even the lowest bet can be paid

    playSound("openPopup");
    _autoPlayContainer = await loadAutoPlay(
      _mainScene,
      layoutLandscape(),
      startAutoPlay,
    );

    autoPlayRef.current = _autoPlayContainer;
  };

  const openSetting = async () => {
    if (!_mainScene) return;
    playSound("openPopup");

    _settingPopup = await loadSetting(_mainScene, layoutLandscape());
    settingRef.current = _settingPopup;
  };

  const openInfo = async () => {
    if (!_mainScene) return;
    playSound("openPopup");

    _infoPopup = await loadInfo(_mainScene, layoutLandscape());
    infoRef.current = _infoPopup;
  };

  const openPaytable = async () => {
    if (!_mainScene) return;
    playSound("openPopup");

    _paytablePopup = await loadPaytable(_mainScene, layoutLandscape(), openPaytable2);
    paytableRef.current = _paytablePopup;
  };

  const openPaytable2 = async () => {
    if (!_mainScene) return;
    playSound("openPopup");

    _paytable2Popup = await loadPaytable2(_mainScene, layoutLandscape());
    paytable2Ref.current = _paytable2Popup;
  };
  // const openAutoPlay = async () => {
  //   if (!_mainScene) return;

  //   if (showAutoplay) {
  //     // Hide popup
  //     _autoPlayContainer.visible = false;
  //     setShowAutoplay(false);
  //   } else {
  //     // Show popup
  //     if (!_autoPlayContainer) {
  //       _autoPlayContainer = await loadAutoPlay(_mainScene, isLandscape);
  //     } else {
  //       _autoPlayContainer.visible = true;
  //     }

  //     setShowAutoplay(true);
  //   }
  // };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: "#000",
      }}
    >
      {/* fills the letterbox / pillarbox bars around the canvas (updateBackground) */}
      <div
        id="game-bg-fill"
        style={{
          position: "absolute",
          inset: "-40px",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          filter: "blur(18px) brightness(0.55)",
          pointerEvents: "none",
        }}
      />
      <canvas
        ref={canvasRef}
        style={{
          position: "absolute",
          transformOrigin: "top left",
          top: 0,
          left: 0,
          touchAction: "none",
          display: "block",
        }}
      />
    </div>
  );
}
