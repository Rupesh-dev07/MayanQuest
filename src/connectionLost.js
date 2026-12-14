// connectionLost.js — the "No Connection" alert (QA #57).
//
// Shown while the browser is offline, in the same look as the Session
// Expired screen (sessionExpired.js). It covers the game so nothing can be
// tapped while the server can't be reached, stops a running autoplay, and
// goes away by itself once the connection is back.
//
//   watchConnection()  // call once at start; returns the stop function

import { useGameStore } from "./gameStore/useGameStore";

let overlay = null;

function buildOverlay() {
  const root = document.createElement("div");
  root.id = "connection-lost";
  root.setAttribute("role", "alertdialog");
  root.setAttribute("aria-modal", "true");
  root.style.cssText = [
    "position:fixed",
    "inset:0",
    // under the Session Expired screen (100000): that one wins if both show
    "z-index:99990",
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "background:rgba(0,0,0,0.78)",
    "padding:16px",
    "box-sizing:border-box",
  ].join(";");

  // sized from the window (vmin) like the game canvas, a compact box
  const box = document.createElement("div");
  box.style.cssText = [
    "width:min(46vmin,92vw)",
    "min-width:240px",
    "text-align:center",
    "padding:2.6vmin 2.4vmin 2.4vmin",
    "border-radius:1.6vmin",
    "background:linear-gradient(180deg,#4a3220,#2e1d10)",
    "border:max(2px,0.35vmin) solid #c8913a",
    "box-shadow:0 1vmin 3vmin rgba(0,0,0,0.6)",
    "font-family:'Roboto-Bold',Arial,sans-serif",
    "color:#fdf3d8",
    "box-sizing:border-box",
  ].join(";");

  const title = document.createElement("div");
  title.textContent = "NO CONNECTION";
  title.style.cssText =
    "font-size:max(16px,3vmin);font-weight:bold;color:#f6d77a;letter-spacing:0.05em;margin-bottom:1vmin;text-shadow:0 2px 0 #2a1606";

  const text = document.createElement("div");
  text.textContent =
    "Your internet connection was lost. The game will continue once you are back online.";
  text.style.cssText = "font-size:max(12px,1.7vmin);line-height:1.4";

  box.append(title, text);
  root.append(box);
  // taps and keys must not reach the game behind it
  ["pointerdown", "pointerup", "click", "touchstart", "wheel"].forEach((type) =>
    root.addEventListener(type, (e) => e.stopPropagation(), { passive: true }),
  );
  return root;
}

// while it shows, Space / Enter don't spin the game behind it
function blockKeys(e) {
  if (!overlay) return;
  e.stopImmediatePropagation();
  e.preventDefault();
}

function show() {
  if (overlay || typeof document === "undefined") return;
  overlay = buildOverlay();
  document.body.append(overlay);
  // the next rounds would fail: autoplay stops (the round in play finishes)
  const store = useGameStore.getState();
  if (store.autoplay?.active) store.setAutoplay({ stopping: true });
}

function hide() {
  overlay?.remove();
  overlay = null;
}

/** watchConnection — shows the alert while offline. Returns the stop function. */
export function watchConnection() {
  window.addEventListener("offline", show);
  window.addEventListener("online", hide);
  window.addEventListener("keydown", blockKeys, true);
  if (!navigator.onLine) show();
  return () => {
    window.removeEventListener("offline", show);
    window.removeEventListener("online", hide);
    window.removeEventListener("keydown", blockKeys, true);
    hide();
  };
}
