/**
 * ScaleManager
 *
 * Mirrors Phaser's Scale.FIT behaviour:
 *   - Fixed DESIGN resolution per orientation (matches actual image sizes)
 *   - Scale to FIT inside window maintaining aspect ratio (no crop)
 *   - Centre the canvas with CSS when letterboxed / pillarboxed
 */

export const DESIGN = {
  LANDSCAPE: { width: 1920, height: 1080 },
  PORTRAIT: { width: 1242, height: 2688 },
};

/**
 * getScaleInfo(windowW, windowH, isLandscape)
 *
 * Returns:
 *   designW, designH  — fixed design resolution
 *   scale             — uniform scale factor (fit)
 *   scaledW, scaledH  — actual rendered pixel size
 *   offsetX, offsetY  — centering offset (for CSS translate / stage position)
 */
export function getScaleInfo(windowW, windowH, isLandscape) {
  const design = isLandscape ? DESIGN.LANDSCAPE : DESIGN.PORTRAIT;
  const scaleX = windowW / design.width;
  const scaleY = windowH / design.height;
  const scale = Math.min(scaleX, scaleY); // FIT — never crop

  const scaledW = Math.round(design.width * scale);
  const scaledH = Math.round(design.height * scale);
  const offsetX = Math.round((windowW - scaledW) / 2);
  const offsetY = Math.round((windowH - scaledH) / 2);

  return {
    designW: design.width,
    designH: design.height,
    scale,
    scaledW,
    scaledH,
    offsetX,
    offsetY,
  };
}
