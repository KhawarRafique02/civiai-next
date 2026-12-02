// Shared constants and helpers used by citizen and admin pages.

export const CATEGORIES = [
  { id: "road_damage", label: "🛣️ Road Damage / Pothole", short: "🛣️ Road Damage" },
  { id: "garbage", label: "🗑️ Garbage Overflow", short: "🗑️ Garbage" },
  { id: "streetlight", label: "💡 Broken Streetlight", short: "💡 Streetlight" },
  { id: "water_leakage", label: "💧 Water Leakage", short: "💧 Water Leakage" },
  { id: "sewer_blockage", label: "🚧 Sewer Blockage", short: "🚧 Sewer" },
  { id: "illegal_dumping", label: "⚠️ Illegal Dumping", short: "⚠️ Dumping" },
  { id: "other", label: "📋 Other Issue", short: "📋 Other" },
];

export const STATUSES = ["submitted", "under_review", "in_progress", "resolved"];

export const STATUS_LABEL = {
  submitted: "Submitted",
  under_review: "Under Review",
  in_progress: "In Progress",
  resolved: "Resolved",
};

export const STATUS_STYLE = {
  submitted: { bg: "var(--gray-soft)", text: "var(--gray)" },
  under_review: { bg: "var(--yellow-soft)", text: "var(--yellow)" },
  in_progress: { bg: "var(--blue-soft)", text: "var(--blue)" },
  resolved: { bg: "var(--primary-soft)", text: "var(--primary)" },
};

// Priority is calculated in the database from the number of votes.
export const PRIORITY = {
  low: { label: "Low", color: "#16a34a" },
  medium: { label: "Medium", color: "#eab308" },
  high: { label: "High", color: "#f97316" },
  critical: { label: "Critical", color: "#dc2626" },
};

export const PRIORITY_ORDER = { low: 0, medium: 1, high: 2, critical: 3 };

// Returns [lat, lng] from a complaint (uses latitude/longitude columns,
// falls back to the old "lat, lng" text in the location column).
export function parseLatLng(c) {
  if (!c) return null;
  if (c.latitude != null && c.longitude != null) {
    const lat = Number(c.latitude);
    const lng = Number(c.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return [lat, lng];
  }
  if (typeof c.location === "string") {
    const m = c.location.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (m) return [parseFloat(m[1]), parseFloat(m[2])];
  }
  return null;
}

// Toast look that follows the theme.
export const toastOptions = {
  style: {
    background: "var(--card)",
    color: "var(--text)",
    border: "1px solid var(--border)",
  },
};

// Distance in metres between two lat/lng points.
export function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
