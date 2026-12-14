// sessionExpired.js — the "Session Expired" screen.
//
// Shown when the server no longer accepts the session token (HTTP 401 / 403
// / 409, or a reply whose message says the session or token has expired or
// is invalid), and when the game was opened without a token at all. It
// covers the whole page, so nothing behind it can be tapped, and stops a
// running autoplay. There is nothing to retry: the player has to open the
// game again from the lobby, which gives it a fresh token.
//
//   showSessionExpired()               // the expired message
//   showSessionExpired({ missing: true }) // opened without a token
//   isSessionExpiredReply(status, body)   // does a server reply mean that?

import { useGameStore } from "./gameStore/useGameStore";

const AUTH_STATUSES = new Set([401, 403, 409]);
const EXPIRED_TEXT = /(session|token).*(expired|invalid|not found|missing)|(expired|invalid).*(session|token)|unauthori[sz]ed/i;

let _shown = false;

/** isSessionExpiredReply — true when an HTTP status / reply body means the session is gone. */
export function isSessionExpiredReply(status, body) {
  if (AUTH_STATUSES.has(Number(status))) return true;
  const code = Number(body?.statusCode ?? body?.status_code ?? body?.code);
  if (AUTH_STATUSES.has(code)) return true;
  const message = String(body?.message ?? body?.error ?? "");
  return EXPIRED_TEXT.test(message);
}

/** showSessionExpired — puts up the Session Expired screen (once). */
export function showSessionExpired({ missing = false } = {}) {
  if (_shown || typeof document === "undefined") return;
  _shown = true;

  // nothing keeps playing behind it
  const store = useGameStore.getState();
  if (store.autoplay?.active) store.setAutoplay({ stopping: true });

  const overlay = document.createElement("div");
  overlay.id = "session-expired";
  overlay.setAttribute("role", "alertdialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.style.cssText = [
    "position:fixed",
    "inset:0",
    "z-index:100000",
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "background:rgba(0,0,0,0.78)",
    "padding:16px",
    "box-sizing:border-box",
  ].join(";");

  // Sized from the window (vmin), like the game canvas, so it stays the same
  // size on screen whatever the browser zoom is; a compact box in the middle.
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
  title.textContent = missing ? "SESSION NOT FOUND" : "SESSION EXPIRED";
  title.style.cssText =
    "font-size:max(16px,3vmin);font-weight:bold;color:#f6d77a;letter-spacing:0.05em;margin-bottom:1vmin;text-shadow:0 2px 0 #2a1606";

  const text = document.createElement("div");
  text.textContent = missing
    ? "This game was opened without a session. Please open it again from the lobby."
    : "Your session has expired. Please open the game again from the lobby to continue playing.";
  text.style.cssText = "font-size:max(12px,1.7vmin);line-height:1.4";

  box.append(title, text);
  overlay.append(box);
  // swallow every tap and key so the game can't be played behind it
  ["pointerdown", "pointerup", "click", "touchstart", "wheel"].forEach((type) =>
    overlay.addEventListener(type, (e) => e.stopPropagation(), { passive: true }),
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (_shown) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true,
  );
  document.body.append(overlay);
}
