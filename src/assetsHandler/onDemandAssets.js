// onDemandAssets.js — the "on demand" asset tier (see src/assets.js).
//
// Big, rarely used bundles (character Spines, feature intros) are never part
// of the boot or deferred loads. A feature acquires the bundle when it needs
// it and releases it when done; once nothing holds it for IDLE_UNLOAD_MS the
// bundle is unloaded so its textures leave memory again.
//
//   prefetchBundle(name)  — start loading early (e.g. when a scatter lands)
//   acquireBundle(name)   — load (or reuse) and hold it
//   releaseBundle(name)   — stop holding it; unloads after an idle delay
//   onBundleUnload(name, fn) — free objects built from it (Spines) first

import { Assets } from "pixi.js";
import { registerAssetBundles } from "../assets.js";

const IDLE_UNLOAD_MS = 30000;

// bundle name -> { refs, loading, unloading, unloadTimer, unloadHandlers }
const entries = new Map();

function entryFor(bundle) {
  if (!entries.has(bundle)) {
    entries.set(bundle, {
      refs: 0,
      loading: null,
      unloading: null,
      unloadTimer: null,
      unloadHandlers: new Set(),
    });
  }
  return entries.get(bundle);
}

function load(entry, bundle) {
  clearTimeout(entry.unloadTimer);
  entry.unloadTimer = null;
  entry.loading ??= (entry.unloading ?? Promise.resolve())
    .then(registerAssetBundles)
    .then(() => Assets.loadBundle(bundle))
    .catch((err) => {
      entry.loading = null; // let the next call retry
      throw err;
    });
  return entry.loading;
}

function scheduleUnload(entry, bundle, idleMs) {
  clearTimeout(entry.unloadTimer);
  entry.unloadTimer = setTimeout(() => {
    entry.unloadTimer = null;
    if (entry.refs > 0 || !entry.loading) return;
    entry.unloadHandlers.forEach((fn) => fn());
    entry.loading = null;
    entry.unloading = Assets.unloadBundle(bundle)
      .catch((err) => console.error(`onDemandAssets: unload ${bundle}`, err))
      .finally(() => (entry.unloading = null));
  }, idleMs);
}

/** prefetchBundle — starts loading without holding it; unloads if never used. */
export function prefetchBundle(bundle, idleMs = IDLE_UNLOAD_MS) {
  const entry = entryFor(bundle);
  const promise = load(entry, bundle);
  promise.then(
    () => entry.refs === 0 && scheduleUnload(entry, bundle, idleMs),
    () => {},
  );
  return promise;
}

/** acquireBundle — resolves once the bundle is loaded; pair with releaseBundle. */
export async function acquireBundle(bundle) {
  const entry = entryFor(bundle);
  entry.refs++;
  try {
    return await load(entry, bundle);
  } catch (err) {
    entry.refs--;
    throw err;
  }
}

/** releaseBundle — drops one hold; the last one schedules the idle unload. */
export function releaseBundle(bundle, idleMs = IDLE_UNLOAD_MS) {
  const entry = entryFor(bundle);
  entry.refs = Math.max(0, entry.refs - 1);
  if (entry.refs === 0) scheduleUnload(entry, bundle, idleMs);
}

/** onBundleUnload — `fn` runs just before the bundle's textures are destroyed. */
export function onBundleUnload(bundle, fn) {
  entryFor(bundle).unloadHandlers.add(fn);
}
