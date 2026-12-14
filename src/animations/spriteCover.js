// spriteCover.js — hides a board symbol while a Spine plays over it.
//
// coverSprite(sprite) hides the sprite and returns uncover(); the sprite
// comes back once every Spine covering it has called its uncover (they
// may overlap, e.g. a win animation and a blast on the same cell).
// uncover() is safe to call more than once.

export function coverSprite(sprite) {
  sprite.coverCount = (sprite.coverCount ?? 0) + 1;
  sprite.visible = false;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    sprite.coverCount = Math.max(0, sprite.coverCount - 1);
    if (sprite.coverCount === 0 && !sprite.destroyed) sprite.visible = true;
  };
}

/** resetCover — forgets any covers on `sprite` and shows it (a new symbol landed there). */
export function resetCover(sprite) {
  sprite.coverCount = 0;
  sprite.visible = true;
}
