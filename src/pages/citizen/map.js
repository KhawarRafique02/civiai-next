import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";
import { CATEGORIES, PRIORITY, parseLatLng, toastOptions } from "@/lib/constants";
import { castVote } from "@/lib/votes";

const ComplaintMap = dynamic(() => import("@/components/ComplaintMap"), {
  ssr: false,
  loading: () => <p className="muted" style={{ textAlign: "center", padding: "2rem" }}>Loading map...</p>,
});

export default function CitizenMapPage() {
  const router = useRouter();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("all");
  const [userId, setUserId] = useState(null);
  const [votedIds, setVotedIds] = useState(new Set());

  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      setUserId(session.user.id);
      const { data: mine } = await supabase
        .from("complaint_votes")
        .select("complaint_id")
        .eq("user_id", session.user.id);
      setVotedIds(new Set((mine || []).map(m => m.complaint_id)));
    }
    fetchComplaints();
  };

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

  const handleVote = async (complaintId) => {
    const { error } = await castVote(complaintId);
    if (error) {
      toast.error(error.code === "23505" ? "You have already voted on this issue" : "Vote failed: " + error.message);
      return;
    }
    toast.success("Vote added! Thanks for confirming this issue.");
    setVotedIds(prev => new Set(prev).add(complaintId));
    fetchComplaints();
  };

  const counts = useMemo(() => {
    const m = {};
    complaints.forEach(c => { m[c.category_id] = (m[c.category_id] || 0) + 1; });
    return m;
  }, [complaints]);

  const filtered = complaints.filter(c => category === "all" || c.category_id === category);

  return (
    <div className="page">
      <Toaster position="top-right" toastOptions={toastOptions} />

      <div className="container">
        {/* Navbar */}
        <div className="nav">
          <h1 className="brand">🏙️ CiviAI</h1>
          <div className="nav-actions">
            <button className="btn" onClick={() => router.push("/citizen/dashboard")}>← Back</button>
          </div>
        </div>

        {/* Header */}
        <div style={{ marginBottom: "1rem" }}>
          <h2 className="section-title">🗺️ Complaints Map</h2>
          <p className="muted" style={{ margin: 0, fontSize: "14px" }}>
            {filtered.length} complaints shown. Tap a dot and vote if you see the same problem.
          </p>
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

        {/* Map */}
        {loading ? (
          <p className="muted" style={{ textAlign: "center" }}>Loading map...</p>
        ) : (
          <ComplaintMap
            complaints={filtered}
            height="65vh"
            currentUserId={userId}
            votedIds={votedIds}
            onVote={handleVote}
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
            Bigger dot = more citizens voted. More votes means higher priority for the authorities.
          </p>
        </div>
      </div>
    </div>
  );
}
