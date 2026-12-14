import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Forces a full browser refresh every time a source file is saved,
// instead of Vite's default hot module replacement (HMR).
function fullReloadOnSave() {
  return {
    name: "full-reload-on-save",
    handleHotUpdate({ file, server }) {
      // Ignore heavy assets (they are also excluded in server.watch below)
      if (file.includes("/public/assets/")) return [];

      server.ws.send({ type: "full-reload", path: "*" });
      return []; // stop Vite from doing its normal HMR update
    },
  };
}


export default defineConfig(({ command }) => ({
  base: command === "build" ? "/S0005/" : "/",
  plugins: [react(), fullReloadOnSave()],
  server: {
    host: true,
    port: 5171,
    hmr: {
      overlay: false, // errors go to console only
    },
    watch: {
      // Don't watch the public/assets folder — large binary assets
      // triggering a rebuild causes unnecessary reloads
      ignored: ["**/public/assets/**"],
    },
  },
  build: {
    outDir: "S0005",
  },
}));
