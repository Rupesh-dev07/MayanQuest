// gonzoController.js — Gonzo's animation state machine.
//
// Gonzo's animations are full-body image sequences on one track, so at most
// one plays at a time. Every request carries a priority (gonzoConfig.js):
//
//   IDLE      breathing loop, plus an idle variation when idlePicker
//             (gonzoDirector) asks for one
//   ACTION    one request playing a list of steps (e.g. bigWin In/middle/Out)
//   AWAY      off stage after FreeSpinIntro, until FreeSpinOutro
//
// play() refuses anything below the action that is playing, replaces it
// otherwise, and resolves true when its last step finishes (false if it was
// refused, cut off or destroyed). When an action ends Gonzo goes back to
// breathing, or off stage if the action asked for that.
//
// One AnimationState listener is registered for the controller's lifetime;
// it tells steps apart by their TrackEntry, so nothing is added per play.

import { GONZO_ANIM, GONZO_PRIORITY } from "../config/gonzoConfig.js";
import { GONZO_SOUNDS } from "../config/soundConfig.js";
import { playVoice, stopVoice } from "../sound/soundManager.js";

export class GonzoController {
  constructor(spine) {
    this.spine = spine;
    this.isLandscape = true;
    this.away = false;
    this._action = null; // { priority, key, steps, index, entry, away, resolve }
    this._idleEntry = null;
    this._idleLoops = 0;
    // (loops) => animation name or null; asked after each breathing loop
    // whether to play an idle variation (gonzoDirector sets it)
    this.idlePicker = null;
    this._destroyed = false;
    this._listener = { complete: (entry) => this._onComplete(entry) };
    spine.state.addListener(this._listener);
  }

  get busyPriority() {
    return this._action ? this._action.priority : null;
  }

  /** has — true if the export contains this animation. */
  has(name) {
    return Boolean(this.spine.skeleton.data.findAnimation(name));
  }

  /** resolve — the portrait version in portrait when the export has one. */
  resolve(name) {
    const portrait = `${name}_portrait`;
    return !this.isLandscape && this.has(portrait) ? portrait : name;
  }

  /**
   * play — runs `steps` (animation names, in order) at `priority`.
   *   key  — a request with the same key as the one playing joins it
   *          instead of restarting it
   *   away — leave the stage when done (FreeSpinIntro)
   *   timeScale — playback speed of every step (the spin speed setting)
   *   onStep — (index, name) as each step starts
   *   hold — when done, stay on the last frame instead of breathing (the
   *          caller plays the next animation straight after)
   */
  play(
    priority,
    steps,
    {
      key = steps.join(">"),
      away = false,
      timeScale = 1,
      onStep = null,
      hold = false,
    } = {},
  ) {
    if (this._destroyed) return Promise.resolve(false);
    // off stage only a free spin transition (the outro) may bring him back
    if (this.away && priority < GONZO_PRIORITY.FREE_SPIN) {
      return Promise.resolve(false);
    }
    const current = this._action;
    if (current && current.priority > priority) return Promise.resolve(false);
    if (current && current.key === key) return current.promise;

    const playable = steps.filter((name) => {
      if (this.has(name)) return true;
      console.warn(`gonzo: no animation "${name}", skipped`);
      return false;
    });
    if (!playable.length) return Promise.resolve(false);

    if (current) this._end(current, false);
    let resolve;
    const promise = new Promise((r) => (resolve = r));
    this._action = {
      priority,
      key,
      steps: playable,
      index: 0,
      entry: null,
      away,
      timeScale,
      onStep,
      hold,
      resolve,
      promise,
    };
    this._idleEntry = null;
    this.away = false;
    this.spine.visible = true;
    this._startStep();
    return promise;
  }

  /** goAway — straight off stage, nothing played (free spins already running). */
  goAway() {
    if (this._destroyed) return;
    if (this._action) this._end(this._action, false);
    this._idleEntry = null;
    this.away = true;
    this.spine.visible = false;
    this.spine.state.clearTracks();
    stopVoice();
  }

  /** idle — breathing loop; left alone if it is already playing. */
  idle() {
    if (this._destroyed || this.away || this._action || this._idleEntry) return;
    const name = this.resolve(GONZO_ANIM.idle);
    if (!this.has(name)) return;
    this._idleEntry = this.spine.state.setAnimation(0, name, true);
    this._idleLoops = 0;
    playVoice(GONZO_SOUNDS[GONZO_ANIM.idle]);
  }

  /** setLayout — moves him and swaps the playing animation to this orientation's version. */
  setLayout(layout, isLandscape) {
    this.isLandscape = isLandscape;
    this.spine.position.set(layout.x, layout.y);
    this.spine.scale.set(layout.scale);

    const entry = this._action?.entry ?? this._idleEntry;
    if (!entry) return;
    const base = entry.animation.name.replace(/_portrait$/, "");
    const wanted = this.resolve(base);
    if (wanted === entry.animation.name) return;
    // same moment of the other orientation's version
    const swapped = this.spine.state.setAnimation(0, wanted, entry.loop);
    swapped.trackTime = entry.trackTime;
    swapped.timeScale = entry.timeScale;
    if (this._action?.entry === entry) this._action.entry = swapped;
    else this._idleEntry = swapped;
  }

  destroy() {
    this._destroyed = true;
    this.spine.state.removeListener(this._listener);
    if (this._action) this._end(this._action, false);
    this._idleEntry = null;
    this.spine.state.clearTracks();
    stopVoice();
  }

  _startStep() {
    const action = this._action;
    const name = this.resolve(action.steps[action.index]);
    action.entry = this.spine.state.setAnimation(0, name, false);
    action.entry.timeScale = action.timeScale;
    playVoice(GONZO_SOUNDS[action.steps[action.index]]);
    action.onStep?.(action.index, action.steps[action.index]);
  }

  _end(action, ok) {
    if (this._action === action) this._action = null;
    action.resolve(ok);
  }

  _onComplete(entry) {
    const action = this._action;
    if (action && entry === action.entry) {
      if (++action.index < action.steps.length) {
        this._startStep();
        return;
      }
      this._end(action, true);
      if (action.away) {
        this.away = true;
        this.spine.visible = false;
        this.spine.state.clearTracks();
        stopVoice();
      } else if (!this._action && !action.hold) {
        this.idle();
      }
      return;
    }

    // a breathing loop finished: the director may swap in an idle variation
    if (entry === this._idleEntry) {
      const variant = this.idlePicker?.(++this._idleLoops);
      if (variant) this.play(GONZO_PRIORITY.IDLE, [variant]);
    }
  }
}
