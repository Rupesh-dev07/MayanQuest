import { getFreeMasaal } from "./spineManager";

export function playBlast(sprite) {
  return new Promise((resolve) => {
    const masaal = getFreeMasaal();

    if (!masaal) {
      resolve();
      return;
    }

    masaal.position.set(sprite.x, sprite.y);
    masaal.visible = true;
    masaal.scale.set(1.1);
    masaal.state.clearTracks();

    let animationFinished = false;
    let minimumTimePassed = false;

    const finish = () => {
      if (!animationFinished || !minimumTimePassed) return;

      masaal.visible = false;
      masaal.state.clearTracks();
      resolve();
    };

    const entry = masaal.state.setAnimation(0, "Win", false);

    entry.listener = {
      complete: () => {
        animationFinished = true;
        finish();
      },
    };

    setTimeout(() => {
      minimumTimePassed = true;
      finish();
    }, 2000);
  });
}
