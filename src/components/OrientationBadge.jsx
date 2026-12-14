export default function OrientationBadge({ isLandscape }) {
  return (
    <div
      style={{
        position: "absolute",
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
    </div>
  );
}
