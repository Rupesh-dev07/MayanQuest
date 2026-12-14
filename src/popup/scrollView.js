// scrollView.js — clips `content` to a window and scrolls it by mouse wheel,
// by dragging the content (mouse or finger), and by dragging the scrollbar.
//
// The grab area is a separate empty layer over the window, not the content
// itself, so nothing inside the content can be tapped by a drag.

import { Container, Graphics, Rectangle } from "pixi.js";
import gsap from "gsap";

const WHEEL_LINE_PX = 30; // a wheel "line" (deltaMode 1), in pixels
const JUMP_SECONDS = 0.35;

/**
 * createScrollView
 *   parent        the popup; takes the layers, and the wheel anywhere over it
 *   content       what scrolls, already added to parent at its top position
 *   contentHeight its height in parent's units
 *   view          { x, y, width, height } the window, in parent's units
 *   bar           { x, width, minThumb, trackColor, thumbColor }
 *   zIndex        the layers go here and just above
 *   wheelSpeed    multiplier for the wheel, per orientation
 *   onUserScroll  called when the player wheels or drags
 *   onScroll      (scrollY, atEnd) on every change
 * Returns { scrollTo(y, animate), maxScroll }.
 */
export function createScrollView({
  parent,
  content,
  contentHeight,
  view,
  bar,
  zIndex,
  wheelSpeed = 1,
  onUserScroll,
  onScroll,
}) {
  const topY = content.y;
  const maxScroll = Math.max(0, topY - view.y + contentHeight - view.height);
  const scroller = { y: 0 };
  const clampY = (y) => Math.min(maxScroll, Math.max(0, y));

  // ── clipping ──────────────────────────────────────────────────────────
  const mask = new Graphics()
    .rect(view.x, view.y, view.width, view.height)
    .fill(0xffffff);
  parent.addChild(mask);
  content.mask = mask;
  content.interactiveChildren = false;

  // ── grab area ─────────────────────────────────────────────────────────
  const grab = new Container();
  grab.zIndex = zIndex;
  grab.hitArea = new Rectangle(view.x, view.y, view.width, view.height);
  grab.eventMode = "static";
  parent.addChild(grab);

  // ── scrollbar: shown only when there is something to scroll ───────────
  const scrollable = maxScroll > 0;
  const thumbHeight = Math.max(
    bar.minThumb,
    (view.height * view.height) / (view.height + maxScroll),
  );
  const thumbRange = view.height - thumbHeight;

  const track = new Graphics()
    .roundRect(bar.x, view.y, bar.width, view.height, bar.width / 2)
    .fill({ color: bar.trackColor, alpha: 0.5 });
  const thumb = new Graphics()
    .roundRect(bar.x, 0, bar.width, thumbHeight, bar.width / 2)
    .fill(bar.thumbColor);
  track.zIndex = zIndex + 1;
  thumb.zIndex = zIndex + 2;
  track.visible = thumb.visible = scrollable;
  // easier to catch than the thin bar itself
  const barHit = (top, height) =>
    new Rectangle(bar.x - bar.width * 2, top, bar.width * 5, height);
  track.hitArea = barHit(view.y, view.height);
  thumb.hitArea = barHit(0, thumbHeight);
  thumb.eventMode = "static";
  thumb.cursor = "grab";
  track.eventMode = "static";
  parent.addChild(track, thumb);

  function apply(y) {
    scroller.y = clampY(y);
    content.y = topY - scroller.y;
    thumb.y = view.y + (maxScroll ? scroller.y / maxScroll : 0) * thumbRange;
    onScroll?.(scroller.y, scrollable && scroller.y >= maxScroll - 1);
  }

  function scrollTo(y, animate = false) {
    gsap.killTweensOf(scroller);
    if (!animate) return apply(y);
    gsap.to(scroller, {
      y: clampY(y),
      duration: JUMP_SECONDS,
      ease: "power2.out",
      onUpdate: () => apply(scroller.y),
    });
  }

  function userScrollTo(y) {
    gsap.killTweensOf(scroller);
    apply(y);
    onUserScroll?.();
  }

  // ── dragging ──────────────────────────────────────────────────────────
  let drag = null; // { startPointer, startScroll, perPixel }
  const pointerY = (e) => parent.toLocal(e.global).y;
  const beginDrag = (e, perPixel) => {
    if (!scrollable) return;
    drag = { startPointer: pointerY(e), startScroll: scroller.y, perPixel };
    grab.cursor = "grabbing";
  };
  const endDrag = () => {
    drag = null;
    grab.cursor = scrollable ? "grab" : "default";
  };
  grab.cursor = scrollable ? "grab" : "default";

  // content follows the pointer; the thumb runs the other way, scaled up
  grab.on("pointerdown", (e) => beginDrag(e, -1));
  const barPerPixel = thumbRange > 0 ? maxScroll / thumbRange : 0;
  thumb.on("pointerdown", (e) => beginDrag(e, barPerPixel));
  // pressing the track jumps the thumb there, and the drag carries on from it
  track.on("pointerdown", (e) => {
    const ratio = (pointerY(e) - thumbHeight / 2 - view.y) / (thumbRange || 1);
    userScrollTo(ratio * maxScroll);
    beginDrag(e, barPerPixel);
  });

  // on the grab layer whichever part was pressed: it fires wherever the
  // pointer goes, even off the popup
  grab.on("globalpointermove", (e) => {
    if (!drag) return;
    if (e.pointerType === "mouse" && e.buttons === 0) return endDrag(); // released off-screen
    userScrollTo(
      drag.startScroll + (pointerY(e) - drag.startPointer) * drag.perPixel,
    );
  });
  for (const target of [grab, thumb, track]) {
    target.on("pointerup", endDrag);
    target.on("pointerupoutside", endDrag);
  }

  // ── wheel: anywhere over the popup ────────────────────────────────────
  // (Pixi only tells interactive containers about their children's events)
  parent.eventMode = "static";
  parent.on("wheel", (e) => {
    if (!scrollable) return;
    const lines = e.deltaMode === 1 ? WHEEL_LINE_PX : 1;
    userScrollTo(scroller.y + e.deltaY * lines * wheelSpeed);
  });

  parent.on("destroyed", () => gsap.killTweensOf(scroller));

  apply(0);
  return { scrollTo, maxScroll };
}
