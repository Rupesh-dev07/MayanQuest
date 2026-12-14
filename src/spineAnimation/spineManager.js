import { Spine } from "@esotericsoftware/spine-pixi-v8";
import { GAME_CONFIG } from "../config/gameConfig";
import { Assets } from "pixi.js";
// import { GAME_CONFIG } from "../config/gameConfig";

export const spineMap = new Map();

// spineManager.js

const masaalPool = [];
export async function loadMasaalPool(scene, isLandscape, count = 15) {
  // if (masaalPool.length) return;

  const config =
    GAME_CONFIG[isLandscape ? "landscape" : "portrait"].spineAnimations.masaal;

  if (!config) return;

  await Assets.loadBundle(config.bundle);

  // console.log("Skeleton:", Assets.get(config.skeleton));
  // console.log(Assets.get("masaalAtlas"));
  for (let i = 0; i < count; i++) {
    const masaal = Spine.from({
      skeleton: config.skeleton,
      atlas: config.atlas,
    });

    masaal.visible = false;
    masaal.zIndex = 20;

    // Use the same scale as your config
    masaal.scale.set(config.scale);

    scene.addChild(masaal);

    masaalPool.push(masaal);
  }
}

export function getFreeMasaal() {
  return masaalPool.find((spine) => !spine.visible);
}

export function resetMasaalPool() {
  masaalPool.forEach((spine) => {
    spine.visible = false;
    spine.state.clearTracks();
  });
}

export function getMasaalPool() {
  return masaalPool;
}
export async function loadSpine(name, scene, isLandscape) {
  const config =
    GAME_CONFIG[isLandscape ? "landscape" : "portrait"].spineAnimations[name];

  // const config = configs[name];

  if (!config) return;

  await Assets.loadBundle(config.bundle);

  const spine = Spine.from({
    skeleton: config.skeleton,
    atlas: config.atlas,
  });

  // console.log(spine.skeleton.data.animations);
  spine.scale.set(config.scale);
  scene.addChild(spine);
  spineMap.set(name, spine);

  updateSpines(isLandscape);

  spine.state.setAnimation(0, config.animation, true);
}

export function updateSpines(isLandscape) {
  const configs =
    GAME_CONFIG[isLandscape ? "landscape" : "portrait"].spineAnimations;

  spineMap.forEach((spine, name) => {
    const config = configs[name];

    if (!config) return;

    spine.position.set(config.x, config.y);
    spine.scale.set(config.scale);
  });
}
export function getSpine(name) {
  return spineMap.get(name);
}
