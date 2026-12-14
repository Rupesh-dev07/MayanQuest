// soundManager.js — plays the game's sounds (config/soundConfig.js) through
// the Web Audio API.
//
//   initSound()          once, at start: loads the music, unlocks audio on the
//                        first tap / key and follows the settings toggles
//                        (Music, Game Effects)
//   loadSoundEffects()   once the game is on screen: loads all the other files
//   playSound(name)      one-shot effect; returns a stop function
//   startLoop(name)      looping sound (one instance per name)
//   stopLoop(name, fade) fades a loop out
//   playWinSound(ratio)  the win sound for win / bet (WIN_TIERS)
//   playVoice(name)      Gonzo's sound: replaces the one he was making
//   stopVoice()          silences him
//
// Browsers keep audio locked until the player interacts, so the music
// starts on the first tap. Every call is safe before the files have loaded
// (it is skipped) and when the channel is switched off.

import { SOUNDS, WIN_TIERS, WIN_TIER_TOP } from "../config/soundConfig.js";
import { useGameStore } from "../gameStore/useGameStore.js";

let _ctx = null;
let _channels = null; // { music: GainNode, effects: GainNode }
const _buffers = new Map(); // file -> AudioBuffer
const _loading = new Map(); // file -> Promise
const _loops = new Map(); // name -> { source, gain }
let _initialised = false;

const settings = () => useGameStore.getState().settings;
const channelOn = (channel) =>
  channel === "music" ? settings().music : settings().gameEffects;
// everything off (All Sounds): the audio engine itself is suspended, so
// nothing at all can be heard, not even a sound already playing
const anyOn = () => settings().music || settings().gameEffects;

function context() {
  if (_ctx) return _ctx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  _ctx = new Ctx();
  _channels = {};
  for (const channel of ["music", "effects"]) {
    const gain = _ctx.createGain();
    gain.gain.value = channelOn(channel) ? 1 : 0;
    gain.connect(_ctx.destination);
    _channels[channel] = gain;
  }
  return _ctx;
}

function load(file) {
  if (_buffers.has(file)) return Promise.resolve(_buffers.get(file));
  if (_loading.has(file)) return _loading.get(file);
  const ctx = context();
  if (!ctx) return Promise.resolve(null);
  const promise = fetch(file)
    .then((res) => {
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      return res.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      _buffers.set(file, buffer);
      return buffer;
    })
    .catch((err) => {
      console.warn(`sound: could not load ${file}`, err);
      return null;
    })
    .finally(() => _loading.delete(file));
  _loading.set(file, promise);
  return promise;
}

// a source for sound `name` wired to its channel, or null (not loaded,
// channel off, unknown name)
function makeSource(name, { loop } = {}) {
  const def = SOUNDS[name];
  if (!def?.file || !_ctx) return null;
  const channel = def.channel ?? "effects";
  if (!channelOn(channel) || _ctx.state !== "running") return null;
  const buffer = _buffers.get(def.file);
  if (!buffer) {
    load(def.file); // next time
    return null;
  }
  const source = _ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = loop ?? def.loop ?? false;
  const gain = _ctx.createGain();
  gain.gain.value = def.volume ?? 1;
  source.connect(gain).connect(_channels[channel]);
  return { source, gain };
}

/**
 * playSound — plays effect `name` once. Returns a function that stops it,
 * fading out over `fade` seconds if given.
 */
export function playSound(name) {
  const node = makeSource(name, { loop: false });
  if (!node) return () => {};
  node.source.start();
  return (fade = 0) => {
    const now = _ctx.currentTime;
    try {
      if (fade > 0) {
        node.gain.gain.setValueAtTime(node.gain.gain.value, now);
        node.gain.gain.linearRampToValueAtTime(0, now + fade);
      }
      node.source.stop(now + fade);
    } catch {
      /* already ended */
    }
  };
}

/** startLoop — starts looping `name` (does nothing if it is already looping). */
export function startLoop(name) {
  if (_loops.has(name)) return;
  const node = makeSource(name, { loop: true });
  if (!node) {
    // not playable yet (still loading / audio locked): remember it, so the
    // music can start once it is
    _loops.set(name, null);
    return;
  }
  node.source.start();
  _loops.set(name, node);
}

/** stopLoop — fades loop `name` out over `fade` seconds and stops it. */
export function stopLoop(name, fade = 0.3) {
  const node = _loops.get(name);
  _loops.delete(name);
  if (!node || !_ctx) return;
  const now = _ctx.currentTime;
  node.gain.gain.cancelScheduledValues(now);
  node.gain.gain.setValueAtTime(node.gain.gain.value, now);
  node.gain.gain.linearRampToValueAtTime(0, now + fade);
  try {
    node.source.stop(now + fade + 0.02);
  } catch {
    /* already stopped */
  }
}

/** playWinSound — the win sound for a win of `ratio` x the total bet. */
export function playWinSound(ratio) {
  if (!(ratio > 0)) return;
  const tier = WIN_TIERS.find((t) => ratio < t.below);
  playSound(tier ? tier.sound : WIN_TIER_TOP);
}

// Gonzo makes one sound at a time, so a new animation cuts off the last one.
const VOICE_FADE = 0.12;
let _voiceStop = null; // stops the one-shot he is making
let _voiceLoop = null; // name of the loop he is making

function stopVoiceLoop() {
  if (_voiceLoop) stopLoop(_voiceLoop, VOICE_FADE);
  _voiceLoop = null;
}

/**
 * playVoice — Gonzo's sound for the animation starting now. A loop (his
 * breathing) keeps going if it is already on, and lets a one-shot ring out
 * over it; a one-shot replaces whatever he was making.
 */
export function playVoice(name) {
  if (SOUNDS[name]?.loop) {
    if (_voiceLoop === name) return;
    stopVoiceLoop();
    _voiceLoop = name;
    startLoop(name);
    return;
  }
  stopVoice();
  _voiceStop = playSound(name);
}

/** stopVoice — silences Gonzo (quick fade). */
export function stopVoice() {
  stopVoiceLoop();
  _voiceStop?.(VOICE_FADE);
  _voiceStop = null;
}

// loops that were asked for before they could play (audio locked, file
// still loading) start now
function startPendingLoops() {
  for (const [name, node] of [..._loops]) {
    if (node) continue;
    _loops.delete(name);
    startLoop(name);
  }
}

const SOUND_DOWNLOADS_AT_ONCE = 4;

/** loadSoundEffects — fetches every other sound, a few at a time. Call once the game is on screen. */
export function loadSoundEffects() {
  const queue = [...new Set(Object.values(SOUNDS).map((s) => s.file).filter(Boolean))];
  const next = async () => {
    while (queue.length) {
      await load(queue.shift());
      startPendingLoops();
    }
  };
  for (let i = 0; i < SOUND_DOWNLOADS_AT_ONCE; i++) next();
}

/** initSound — call once when the game starts. */
export function initSound() {
  if (_initialised) return;
  _initialised = true;
  const ctx = context();
  if (!ctx) {
    console.warn("sound: Web Audio is not supported here");
    return;
  }

  // only the music now: the effects wait for loadSoundEffects, so they don't
  // compete with what the first screen needs
  const musicFile = SOUNDS.music?.file;
  if (musicFile) load(musicFile).then(startPendingLoops);

  // sound switched off last visit: the engine starts out suspended
  if (!anyOn()) ctx.suspend().catch(() => {});

  // audio stays locked until the player interacts
  const unlock = () => {
    if (ctx.state !== "running" && anyOn()) {
      ctx.resume().then(startPendingLoops).catch(() => {});
    }
  };
  ["pointerdown", "keydown", "touchend"].forEach((type) =>
    window.addEventListener(type, unlock, { passive: true }),
  );

  // the game going to the background pauses everything
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (anyOn()) ctx.resume().then(startPendingLoops).catch(() => {});
  });

  // Music / Game Effects toggles (All Sounds drives both)
  let last = { music: settings().music, effects: settings().gameEffects };
  useGameStore.subscribe((state) => {
    const now = { music: state.settings.music, effects: state.settings.gameEffects };
    for (const channel of ["music", "effects"]) {
      if (now[channel] === last[channel]) continue;
      // at once: a switched-off channel is silent straight away
      const gain = _channels[channel].gain;
      gain.cancelScheduledValues(ctx.currentTime);
      gain.setValueAtTime(now[channel] ? 1 : 0, ctx.currentTime);
    }
    if (!now.music && !now.effects) {
      ctx.suspend().catch(() => {});
    } else if (ctx.state === "suspended" && !document.hidden) {
      ctx.resume().then(startPendingLoops).catch(() => {});
    }
    // music switched on after being off from the start: begin it now
    if (now.music && !last.music && !_loops.get("music")) {
      _loops.delete("music");
      startLoop("music");
    }
    // effect loops asked for while Game Effects was off (his breathing)
    if (now.effects && !last.effects) startPendingLoops();
    last = now;
  });

  startLoop("music");
}
