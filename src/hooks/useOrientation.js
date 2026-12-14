import { useState, useEffect } from "react";
import { viewportSize } from "../utils/viewport.js";

/**
 * useOrientation
 * Reactive hook — returns { width, height, isLandscape, isPortrait } of the
 * VISIBLE screen (utils/viewport.js: phone toolbars excluded).
 * Updates on resize, orientationchange and the phone toolbars showing /
 * hiding (visualViewport resize).
 *
 * FIX: Uses functional setState with equality guard so React only re-renders
 * when values actually change (prevents infinite HMR reload loop in dev).
 */
const read = () => {
  const { width: w, height: h } = viewportSize();
  return { width: w, height: h, isLandscape: w > h, isPortrait: h >= w };
};

export function useOrientation() {
  const [state, setState] = useState(read);

  useEffect(() => {
    let rafId = null;

    const handler = () => {
      // Cancel any pending frame so rapid resize events are coalesced
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const next = read();
        // Only update state when something actually changed
        setState((prev) =>
          prev.width === next.width && prev.height === next.height ? prev : next,
        );
      });
    };
    // phones settle their toolbars a moment after a turn: look again then
    const late = () => setTimeout(handler, 350);

    window.addEventListener("resize", handler);
    window.addEventListener("orientationchange", handler);
    window.addEventListener("orientationchange", late);
    window.visualViewport?.addEventListener("resize", handler);
    document.addEventListener("ORIENTATION_CHANGED", handler);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handler);
      window.removeEventListener("orientationchange", handler);
      window.removeEventListener("orientationchange", late);
      window.visualViewport?.removeEventListener("resize", handler);
      document.removeEventListener("ORIENTATION_CHANGED", handler);
    };
  }, []);

  return state;
}
