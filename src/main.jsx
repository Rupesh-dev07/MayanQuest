import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";

// NOTE: React.StrictMode is intentionally removed.
// StrictMode double-invokes effects in development to detect side-effects,
// but PixiJS creates a WebGL context tied to the canvas DOM node.
// The forced unmount+remount destroys and tries to recreate the GL context
// on the same canvas element, which throws "Cannot re-initialize PixiJS on
// a canvas that already has a WebGL context."  This broke the game on every
// hot-reload (Ctrl+S in VS Code) and on every page refresh in dev mode.
ReactDOM.createRoot(document.getElementById("root")).render(<App />);
