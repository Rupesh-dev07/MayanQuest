import { Sprite, Text, TextStyle } from "pixi.js";

export const addSprite = (
  container,
  texture,
  x,
  y,
  z,
  anchor = 0.5,
  scale = 1,
  width,
  height,
) => {
  const sprite = new Sprite(texture);

  sprite.anchor.set(anchor);
  sprite.position.set(x, y);
  sprite.zIndex = z;

  if (width != null) sprite.width = width;
  if (height != null) sprite.height = height;

  if (width == null && height == null) {
    if (typeof scale === "number") {
      sprite.scale.set(scale);
    } else {
      sprite.scale.set(scale.x, scale.y);
    }
  }

  container.addChild(sprite);

  return sprite;
};
