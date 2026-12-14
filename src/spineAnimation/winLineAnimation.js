import { Spine } from "@esotericsoftware/spine-pixi-v8";
import { getSpine } from "./spineManager";
import { GAME_CONFIG } from "../config/gameConfig";

import {
  LINE_HOLD_MS,
  RAPID_LINE_STAGGER_MS,
  WIN_LINES,
} from "../config/winLineConfig";

let _winLineTimer = null;
let _winLineToken = 0;

// extra line spines for playAllWinLines (the base one comes from spineManager)
const _extraLines = [];
let _rapidTimers = [];

const getExtraLine = (i, base, isLandscape) => {
  let spine = _extraLines[i];

  if (spine && (spine.destroyed || spine.parent !== base.parent)) {
    if (!spine.destroyed) spine.destroy();
    spine = null;
  }

  if (!spine) {
    const cfg =
      GAME_CONFIG[isLandscape ? "landscape" : "portrait"].spineAnimations
        .winLine;
    spine = Spine.from({ skeleton: cfg.skeleton, atlas: cfg.atlas });
    spine.visible = false;
    base.parent?.addChild(spine);
    _extraLines[i] = spine;
  }

  return spine;
};

const showLine = (winLine, lineIndex, isLandscape) => {
  const orientation = isLandscape ? "landscape" : "portrait";

  const cfg = WIN_LINES[orientation][lineIndex];

  if (!cfg || !winLine.skeleton.data.findAnimation(cfg.name)) {
    return false;
  }

  winLine.state.clearTracks();
  winLine.skeleton.setupPose();

  winLine.position.set(cfg.x, cfg.y);
  winLine.scale.set(cfg.scaleX, cfg.scaleY);

  winLine.zIndex = 100;
  winLine.visible = true;
  winLine.state.setAnimation(0, cfg.name, true);

  return true;
};

const validLines = (lineIndexes) =>
  [...new Set(lineIndexes)].filter(
    (i) => WIN_LINES.landscape[i] && WIN_LINES.portrait[i],
  );

/**
 * playWinLines(lineIndexes, isLandscape)
 *
 * One winning line:
 *   Keeps looping until stopWinLine() is called.
 *
 * Multiple winning lines:
 *   Shows each winning line in sequence and repeats.
 *
 * isLandscape:
 *   true  -> landscape configuration
 *   false -> portrait configuration
 */
export function playWinLines(lineIndexes = [], isLandscape = true) {
  const winLine = getSpine("winLine");

  if (!winLine) return;

  stopWinLine();

  const token = ++_winLineToken;

  const valid = validLines(lineIndexes);

  if (valid.length === 0) return;

  let n = 0;

  const next = () => {
    if (token !== _winLineToken) return;

    showLine(winLine, valid[n], isLandscape);

    n = (n + 1) % valid.length;

    if (valid.length > 1) {
      _winLineTimer = setTimeout(next, LINE_HOLD_MS);
    }
  };

  next();
}

/**
 * playAllWinLines(lineIndexes, isLandscape)
 *
 * Every winning line at once: they pop in RAPID_LINE_STAGGER_MS apart and
 * all stay up (looping) until stopWinLine().
 */
export function playAllWinLines(lineIndexes = [], isLandscape = true) {
  const base = getSpine("winLine");

  if (!base) return;

  stopWinLine();

  const token = ++_winLineToken;

  validLines(lineIndexes).forEach((lineIndex, n) => {
    const spine = n === 0 ? base : getExtraLine(n - 1, base, isLandscape);
    if (!spine) return;

    const show = () => {
      if (token !== _winLineToken) return;
      showLine(spine, lineIndex, isLandscape);
    };

    if (n === 0) {
      show();
    } else {
      _rapidTimers.push(setTimeout(show, n * RAPID_LINE_STAGGER_MS));
    }
  });
}

/** stopWinLine — hides every win line. Called on each spin and orientation flip. */
export function stopWinLine() {
  _winLineToken++;

  if (_winLineTimer) {
    clearTimeout(_winLineTimer);
    _winLineTimer = null;
  }

  _rapidTimers.forEach(clearTimeout);
  _rapidTimers = [];

  _extraLines.forEach((spine) => {
    if (!spine || spine.destroyed) return;
    spine.state.clearTracks();
    spine.visible = false;
  });

  const winLine = getSpine("winLine");

  if (!winLine) return;

  winLine.state.clearTracks();
  winLine.visible = false;
}
