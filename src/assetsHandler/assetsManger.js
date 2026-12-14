import { getGameTexture } from "../assets.js";

// Kept for the popups/pages that already import it: the GameTexture sheet,
// loaded through the bundle registered in src/assets.js (Pixi caches it).
export const getAutoSheet = getGameTexture;
