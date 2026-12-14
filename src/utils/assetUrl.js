// Every file under public/ is requested through assetUrl(), so the game can
// be served from a CDN or a subfolder. Set VITE_ASSET_BASE in .env to the URL
// public/ was uploaded to; leave it empty to load from the same origin.
const ASSET_BASE = (import.meta.env.VITE_ASSET_BASE ?? "").replace(/\/+$/, "");

// ImageKit picks an image's format from the request's Accept header. Pixi
// fetches images in a worker, which sends "*/*", so a .webp comes back as a
// PNG about 10x the size (Gonzo: ~13 MB becomes ~130 MB). This asks for the
// file exactly as uploaded. Pixi copies the query from a sheet's or atlas's
// URL onto its image pages.
const QUERY = ASSET_BASE.includes("ik.imagekit.io") ? "?tr=orig-true" : "";

/** assetUrl("/assets/fonts/Roboto-Bold.ttf") -> "<base>/assets/fonts/Roboto-Bold.ttf" */
export const assetUrl = (path) =>
  `${ASSET_BASE}/${path.replace(/^\/+/, "")}${QUERY}`;
