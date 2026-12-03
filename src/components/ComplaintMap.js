import { useEffect, Fragment } from "react";
import { MapContainer, TileLayer, CircleMarker, Circle, Popup, useMap } from "react-leaflet";
import { PRIORITY, STATUS_LABEL, CATEGORIES, parseLatLng } from "@/lib/constants";

// Zooms the map so all shown complaints are visible.
function FitBounds({ points }) {
  const map = useMap();
  const key = points.map((p) => p.join(",")).join("|");
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) {
      map.setView(points[0], 15);s
      return;
    }
    map.fitBounds(points, { padding: [40, 40], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

// Map of complaints. Dot colour = priority, dot size = number of votes.
// High and critical complaints get a larger glowing area (hotspot).
// Optional: onVote(id), votedIds (Set), currentUserId add a Vote button for citizens.
// Load this component with next/dynamic and { ssr: false }.
export default function ComplaintMap({ complaints, height = "60vh", onOpen, onVote, votedIds, currentUserId }) {
  const items = complaints
    .map((c) => ({ c, pos: parseLatLng(c) }))
    .filter((x) => x.pos);
  const points = items.map((x) => x.pos);

  return (
    <div
      style={{
        borderRadius: "16px",
        overflow: "hidden",
        border: "1px solid var(--border)",
        boxShadow: "var(--shadow)",
        height,
        minHeight: "300px",
      }}
    >
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <MapContainer center={[31.5204, 74.3587]} zoom={12} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors"
        />
        <FitBounds points={points} />
        {items.map(({ c, pos }) => {
          const resolved = c.status_id === "resolved";
          const pr = PRIORITY[c.priority] || PRIORITY.low;
          const color = resolved ? "#9ca3af" : pr.color;
          const votes = c.vote_count || 1;
          const hot = !resolved && (c.priority === "high" || c.priority === "critical");
          const cat = CATEGORIES.find((x) => x.id === c.category_id);
          return (
            <Fragment key={c.complaint_id}>
              {hot && (
                <Circle
                  center={pos}
                  radius={c.priority === "critical" ? 250 : 150}
                  pathOptions={{ color, fillColor: color, fillOpacity: 0.18, weight: 1 }}
                />
              )}
              <CircleMarker
                center={pos}
                radius={8 + Math.min(votes, 10)}
                pathOptions={{ color: "#ffffff", weight: 2, fillColor: color, fillOpacity: resolved ? 0.6 : 0.92 }}
              >
                <Popup>
                  <div style={{ minWidth: "170px", fontSize: "13px" }}>
                    <strong>{c.title}</strong>
                    <br />
                    <span>{cat ? cat.short : c.category_id}</span>
                    <br />
                    <span style={{ fontWeight: 600 }}>
                      <span style={{ color }}>●</span> {pr.label} priority · {STATUS_LABEL[c.status_id] || c.status_id}
                    </span>
                    <br />
                    <span>👥 {votes} citizen{votes === 1 ? "" : "s"} affected</span>
                    {onVote && !resolved && (
                      c.user_id === currentUserId ? (
                        <div style={{ marginTop: "6px", fontSize: "12px" }}>📌 Your report</div>
                      ) : votedIds && votedIds.has(c.complaint_id) ? (
                        <div style={{ marginTop: "6px", fontSize: "12px", fontWeight: 600 }}>✔ You voted on this</div>
                      ) : (
                        <button
                          onClick={() => onVote(c.complaint_id)}
                          style={{
                            marginTop: "6px",
                            width: "100%",
                            padding: "6px",
                            background: "#16a34a",
                            color: "#ffffff",
                            border: "none",
                            borderRadius: "6px",
                            cursor: "pointer",
                            fontSize: "12px",
                            fontWeight: 600,
                          }}
                        >
                          👍 Same issue? Vote
                        </button>
                      )
                    )}
                    {onOpen && (
                      <button
                        onClick={() => onOpen(c.complaint_id)}
                        style={{
                          marginTop: "6px",
                          width: "100%",
                          padding: "6px",
                          background: "#eff6ff",
                          color: "#1d4ed8",
                          border: "1px solid #bfdbfe",
                          borderRadius: "6px",
                          cursor: "pointer",
                          fontSize: "12px",
                          fontWeight: 600,
                        }}
                      >
                        View Details
                      </button>
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            </Fragment>
          );
        })}
      </MapContainer>
    </div>
  );
}
