import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";
import { CATEGORIES, STATUSES, STATUS_LABEL, PRIORITY, parseLatLng } from "@/lib/constants";

const ComplaintMap = dynamic(() => import("@/components/ComplaintMap"), {
  ssr: false,
  loading: () => <p className="muted" style={{ textAlign: "center", padding: "2rem" }}>Loading map...</p>,
});

export default function AdminMapPage() {
  const router = useRouter();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [category, setCategory] = useState("all");

  useEffect(() => {
    fetchComplaints();
  }, []);

  // Open directly on a category when coming from the dashboard (?category=garbage)
  useEffect(() => {
    if (router.isReady && router.query.category) {
      setCategory(String(router.query.category));
    }
  }, [router.isReady, router.query.category]);

  const fetchComplaints = async () => {
    try {
      const { data, error } = await supabase.from("complaints").select("*");
      if (error) throw error;
      setComplaints((data || []).filter(c => parseLatLng(c)));
    } catch (error) {
      toast.error("Error loading map data");
    }
    setLoading(false);
  };

  const counts = useMemo(() => {
    const m = {};
    complaints.forEach(c => { m[c.category_id] = (m[c.category_id] || 0) + 1; });
    return m;
  }, [complaints]);

  const filtered = complaints.filter(c =>
    (category === "all" || c.category_id === category) &&
    (statusFilter === "all" || c.status_id === statusFilter)
  );

  return (
    <div className="page">
      <Toaster position="top-right" toastOptions={{ style: { background: "var(--card)", color: "var(--text)", border: "1px solid var(--border)" } }} />

      <div className="container">
        {/* Navbar */}
        <div className="nav">
          <h1 className="brand">🏙️ CiviAI</h1>
          <div className="nav-actions">
            <button className="btn" onClick={() => router.push("/admin/dashboard")}>← Back</button>
          </div>
        </div>

        {/* Header */}
        <div style={{ marginBottom: "1rem" }}>
          <h2 className="section-title">🗺️ Complaints Map</h2>
          <p className="muted" style={{ margin: 0, fontSize: "14px" }}>{filtered.length} complaints shown</p>
        </div>

        {/* Category filter */}
        <div className="chips">
          <button className={`chip ${category === "all" ? "active" : ""}`} onClick={() => setCategory("all")}>
            All ({complaints.length})
          </button>
          {CATEGORIES.map(cat => (
            <button key={cat.id} className={`chip ${category === cat.id ? "active" : ""}`} onClick={() => setCategory(cat.id)}>
              {cat.short} ({counts[cat.id] || 0})
            </button>
          ))}
        </div>

        {/* Status filter */}
        <div className="chips">
          {["all", ...STATUSES].map(s => (
            <button key={s} className={`chip ${statusFilter === s ? "active" : ""}`} onClick={() => setStatusFilter(s)}>
              {s === "all" ? "All status" : STATUS_LABEL[s]}
            </button>
          ))}
        </div>

        {/* Map */}
        {loading ? (
          <p className="muted" style={{ textAlign: "center" }}>Loading map...</p>
        ) : (
          <ComplaintMap
            complaints={filtered}
            height="65vh"
            onOpen={(id) => router.push(`/admin/complaint/${id}`)}
          />
        )}

        {/* Legend */}
        <div className="card" style={{ marginTop: "1rem", padding: "0.75rem 1rem" }}>
          <p style={{ margin: "0 0 8px", fontWeight: 600, fontSize: "13px", color: "var(--text)" }}>Legend (priority from citizen votes):</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", fontSize: "13px", color: "var(--text)" }}>
            {Object.entries(PRIORITY).map(([key, p]) => (
              <span key={key}><span style={{ color: p.color, fontSize: "16px" }}>●</span> {p.label}</span>
            ))}
            <span><span style={{ color: "#9ca3af", fontSize: "16px" }}>●</span> Resolved</span>
          </div>
          <p className="muted" style={{ margin: "8px 0 0", fontSize: "12px" }}>
            Bigger dot = more citizens voted. A glowing area means a high or critical hotspot.
          </p>
        </div>
      </div>
    </div>
  );
}
