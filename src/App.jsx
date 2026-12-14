import { useEffect, useRef } from "react";
// import GameCanvas from "./components/GameCanvas.jsx";
import { useOrientation } from "./hooks/useOrientation.js";
import GameCanvas from "./components/GameCanvas.jsx";
import { TOKEN } from "./utils/session.js";
import { startGame } from "./getData/gameStart.js";
import { showSessionExpired } from "./sessionExpired.js";
import { USE_MOCK } from "./services/mockServer.js";
import { watchConnection } from "./connectionLost.js";

export default function App() {
  const pixiContainerRef = useRef(null);
  const { isLandscape } = useOrientation();
  // internet lost: the No Connection alert until it is back (QA #57)
  useEffect(() => watchConnection(), []);
  useEffect(() => {
    if (!TOKEN && !USE_MOCK) {
      console.error(
        "Session token missing: open the game with ?token=<token> in the URL.",
      );
      showSessionExpired({ missing: true });
      return;
    }
    startGame();
  }, []);
  return (
    <>
      <GameCanvas pixiContainerRef={pixiContainerRef} />

      {/* <div
        style={{
          position: "fixed",
          top: 8,
          right: 10,
          zIndex: 10,
          padding: "3px 10px",
          borderRadius: 20,
          fontSize: 11,
          fontFamily: "monospace",
          background: "rgba(0,0,0,0.55)",
          color: isLandscape ? "#ffd700" : "#f72585",
          border: `1px solid ${isLandscape ? "#ffd700" : "#f72585"}`,
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {isLandscape ? "⟺ Landscape" : "⟸⟹ Portrait"}
      </div> */}
    </>
  );
}
