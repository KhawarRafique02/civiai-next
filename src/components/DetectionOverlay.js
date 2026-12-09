// Draws the photo with AI bounding boxes on top (one coloured box + label per detected issue).
// Boxes come from the AI server as normalised coordinates [x1, y1, x2, y2] between 0 and 1,
// so they stay aligned however the image is scaled.

export const CAT_COLORS = {
  road_damage: "#f97316",
  garbage: "#eab308",
  streetlight: "#3b82f6",
  water_leakage: "#06b6d4",
  sewer_blockage: "#a855f7",
  other: "#94a3b8",
};

export const colorFor = (cat) => CAT_COLORS[cat] || CAT_COLORS.other;

// Keep only the strongest detection per category (for chips and result lists).
export function uniqueByCategory(detections = []) {
  const best = {};
  for (const d of detections) {
    if (!best[d.category] || d.confidence > best[d.category].confidence) best[d.category] = d;
  }
  return Object.values(best).sort((a, b) => b.confidence - a.confidence);
}

export default function DetectionOverlay({ src, detections = [], activeCategory = null, maxHeight = 340, alt = "Photo", children }) {
  return (
    <div style={{ position: "relative", display: "inline-block", maxWidth: "100%", lineHeight: 0 }}>
      <img
        src={src}
        alt={alt}
        style={{ display: "block", width: "auto", height: "auto", maxWidth: "100%", maxHeight, objectFit: "fill", borderRadius: "10px" }}
      />
      {detections.map((d, i) => {
        const [x1, y1, x2, y2] = d.box;
        const color = colorFor(d.category);
        const pct = Math.round(d.confidence * 100);
        const active = !activeCategory || activeCategory === d.category;
        const labelInside = y1 < 0.08;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${x1 * 100}%`,
              top: `${y1 * 100}%`,
              width: `${(x2 - x1) * 100}%`,
              height: `${(y2 - y1) * 100}%`,
              border: `${active ? 3 : 2}px ${pct < 60 ? "dashed" : "solid"} ${color}`,
              background: active ? `${color}22` : "transparent",
              boxShadow: active ? `0 0 0 1px rgba(0,0,0,.35), 0 0 14px ${color}88` : "none",
              opacity: active ? 1 : 0.55,
              borderRadius: "4px",
              pointerEvents: "none",
              boxSizing: "border-box",
            }}
          >
            <span
              style={{
                position: "absolute",
                left: "-3px",
                top: labelInside ? "0" : "-3px",
                transform: labelInside ? "none" : "translateY(-100%)",
                background: color,
                color: "#0b1f1a",
                fontSize: "11px",
                fontWeight: 800,
                lineHeight: 1,
                padding: "4px 6px",
                borderRadius: "4px",
                whiteSpace: "nowrap",
                fontFamily: "inherit",
              }}
            >
              {d.label} {pct}%
            </span>
          </div>
        );
      })}
      {children}
    </div>
  );
}
