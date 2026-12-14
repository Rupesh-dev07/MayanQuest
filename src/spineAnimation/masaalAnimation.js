import { Spine } from "@esotericsoftware/spine-pixi";
import { Assets } from "pixi.js";

export async function loadMasaalSpine({ scale = 1 }) {
  await Assets.loadBundle("A");

  const masaal = Spine.from({
    skeleton: "masaalAnim",
    atlas: "masaalAtlas",
    scale,
  });

  const animations = masaal.skeleton.data.animations.map((a) => a.name);

  const idleAnim = animations.includes("idle") ? "idle" : animations[0];

  masaal.state.setAnimation(0, idleAnim, true);

  masaal.playIdle = () => {
    masaal.state.setAnimation(0, idleAnim, true);
  };

  return masaal;
}
