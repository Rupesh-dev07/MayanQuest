import { Text, TextStyle } from "pixi.js";

export function addText(parent, text, x = 0, y = 0, z = 5, options = {}) {
  const txt = new Text({
    text,
    style: new TextStyle({
      fontFamily: options.fontFamily || "Arial",
      fontSize: options.fontSize || 24,
      fill: options.fill || "#ffffff",
      fontWeight: options.fontWeight || "bold",
      align: options.align || "center",
      stroke: options.stroke || "#000000",
      strokeThickness: options.strokeThickness || 0,
      wordWrap: true,
      wordWrapWidth: options.wordWrapWidth ?? 1290,
      ...(options.lineHeight ? { lineHeight: options.lineHeight } : {}),
    }),
  });

  txt.anchor.set(options.anchor ?? 0);
  txt.position.set(x, y);
  txt.zIndex = z;
  parent.addChild(txt);

  return txt;
}
