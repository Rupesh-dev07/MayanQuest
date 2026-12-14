// viewport.js — the part of the screen the game can actually use.
//
// Phone browsers report window.innerHeight / 100vh as the height with their
// toolbars hidden, so a game fitted to it runs under the address bar / bottom
// bar and its bottom gets cut. visualViewport is what is really visible;
// innerWidth / innerHeight are the fallback where it doesn't exist.

export function viewportSize() {
  const vv = window.visualViewport;
  // pinch zoom is blocked, but never fit to a zoomed-in part of the page
  const w = vv && vv.scale <= 1.01 ? vv.width : window.innerWidth;
  const h = vv && vv.scale <= 1.01 ? vv.height : window.innerHeight;
  return {
    width: Math.round(Math.min(w, window.innerWidth) || w),
    height: Math.round(Math.min(h, window.innerHeight) || h),
  };
}

export const viewportIsLandscape = () => {
  const { width, height } = viewportSize();
  return width > height;
};
