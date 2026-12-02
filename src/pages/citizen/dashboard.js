import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";
import {
  CATEGORIES, STATUS_LABEL, STATUS_STYLE, PRIORITY, toastOptions, distanceMeters,
} from "@/lib/constants";
import { castVote } from "@/lib/votes";

const NEARBY_RADIUS_M = 1000;

export default function CitizenDashboard() {
  const router = useRouter();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [nearby, setNearby] = useState([]);
  const [nearbyShown, setNearbyShown] = useState(false);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [votedIds, setVotedIds] = useState(new Set());

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.push("/auth/login"); return; }
    setUser(session.user);
    fetchComplaints(session.user.id);
  };

  const fetchComplaints = async (userId) => {
    try {
      const { data, error } = await supabase
        .from("complaints")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setComplaints(data || []);
    } catch (error) {
      toast.error("Error loading complaints");
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Logged out!");
    router.push("/auth/login");
  };

  // Finds unresolved complaints within 1 km of the citizen so they can vote
  // instead of reporting the same problem again.
  const loadNearby = () => {
    if (!navigator.geolocation) { toast.error("Geolocation not supported"); return; }
    setNearbyLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const { data, error } = await supabase
          .from("complaints")
          .select("complaint_id, title, category_id, status_id, vote_count, priority, latitude, longitude, user_id, image_url")
          .neq("status_id", "resolved")
          .not("latitude", "is", null);
        if (error) { toast.error("Could not load nearby issues"); setNearbyLoading(false); return; }

        const list = (data || [])
          .map(c => ({ ...c, distance: distanceMeters(latitude, longitude, c.latitude, c.longitude) }))
          .filter(c => c.distance <= NEARBY_RADIUS_M)
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 10);

        const ids = list.map(c => c.complaint_id);
        if (user && ids.length) {
          const { data: mine } = await supabase
            .from("complaint_votes")
            .select("complaint_id")
            .eq("user_id", user.id)
            .in("complaint_id", ids);
          setVotedIds(new Set((mine || []).map(m => m.complaint_id)));
        }
        setNearby(list);
        setNearbyShown(true);
        setNearbyLoading(false);
      },
      () => { toast.error("Could not get your location"); setNearbyLoading(false); }
    );
  };

  const handleVote = async (complaintId) => {
    const { error } = await castVote(complaintId);
    if (error) {
      toast.error(error.code === "23505" ? "You have already voted on this issue" : "Vote failed: " + error.message);
      return;
    }
    toast.success("Vote added! Thanks for confirming this issue.");
    setVotedIds(prev => new Set(prev).add(complaintId));
    setNearby(list => list.map(n =>
      n.complaint_id === complaintId ? { ...n, vote_count: (n.vote_count || 1) + 1 } : n
    ));
  };

  const total = complaints.length;
  const resolved = complaints.filter(c => c.status_id === "resolved").length;
  const pending = complaints.filter(c => c.status_id !== "resolved").length;

  const stats = [
    { label: "Total", value: total, bg: "var(--blue-soft)", text: "var(--blue)" },
    { label: "Resolved", value: resolved, bg: "var(--primary-soft)", text: "var(--primary)" },
    { label: "Pending", value: pending, bg: "var(--yellow-soft)", text: "var(--yellow)" },
  ];

  return (
    <div className="page">
      <Toaster position="top-right" toastOptions={toastOptions} />

      <div className="container-sm" style={{ maxWidth: "760px" }}>
        {/* Navbar */}
        <div className="nav">
          <h1 className="brand">🏙️ CiviAI</h1>
          <div className="nav-actions">
            <button className="btn btn-blue" onClick={() => router.push("/citizen/map")}>🗺️ Map</button>
            <button className="btn btn-red" onClick={handleLogout}>Logout</button>
          </div>
        </div>

        {/* Welcome */}
        <div className="card" style={{ marginBottom: "1rem" }}>
          <h2 style={{ margin: 0, color: "var(--text)", fontSize: "18px" }}>Welcome! 👋</h2>
          <p className="muted" style={{ marginTop: "4px", marginBottom: 0, fontSize: "14px" }}>Track your reported civic issues</p>
        </div>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px", marginBottom: "1rem" }}>
          {stats.map(s => (
            <div key={s.label} className="stat" style={{ background: s.bg, padding: "1rem 0.5rem" }}>
              <div className="stat-value" style={{ color: s.text }}>{s.value}</div>
              <div className="stat-label" style={{ color: s.text, fontSize: "12px" }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Buttons */}
        <div className="btn-row" style={{ marginBottom: "1rem", flexWrap: "wrap" }}>
          <button className="btn btn-primary" style={{ padding: "14px", fontSize: "15px", minWidth: "150px", borderRadius: "12px" }}
            onClick={() => router.push("/citizen/submit-complaint")}>
            + Report New Issue
          </button>
          <button className="btn btn-blue" style={{ padding: "14px", fontSize: "15px", minWidth: "150px", borderRadius: "12px" }}
            onClick={() => router.push("/citizen/map")}>
            🗺️ View Map
          </button>
        </div>

        {/* Issues near me (vote instead of re-reporting) */}
        <div className="card" style={{ marginBottom: "1rem" }}>
          <div className="row-between" style={{ alignItems: "center", marginBottom: nearbyShown ? "0.75rem" : 0 }}>
            <div>
              <h3 style={{ margin: 0, color: "var(--text)", fontSize: "16px" }}>📍 Issues near me</h3>
              <p className="muted" style={{ margin: "2px 0 0", fontSize: "12px" }}>
                Already reported nearby? Vote instead of reporting again.
              </p>
            </div>
            <button className="btn btn-green" onClick={loadNearby} disabled={nearbyLoading} style={{ flexShrink: 0 }}>
              {nearbyLoading ? "Finding..." : nearbyShown ? "Refresh" : "Find"}
            </button>
          </div>

          {nearbyShown && nearby.length === 0 && (
            <p className="muted" style={{ textAlign: "center", fontSize: "14px", padding: "0.5rem" }}>
              No open issues within {NEARBY_RADIUS_M / 1000} km of you.
            </p>
          )}

          {nearby.map(n => {
            const st = STATUS_STYLE[n.status_id] || STATUS_STYLE.submitted;
            const pr = PRIORITY[n.priority] || PRIORITY.low;
            const cat = CATEGORIES.find(c => c.id === n.category_id);
            return (
              <div key={n.complaint_id} style={{ border: "1px solid var(--border)", borderRadius: "12px", padding: "0.75rem", marginTop: "0.5rem", display: "flex", gap: "10px", alignItems: "center" }}>
                {n.image_url && (
                  <img src={n.image_url} alt="" style={{ width: "56px", height: "56px", objectFit: "cover", borderRadius: "8px", flexShrink: 0 }} />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: "14px", color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.title}</div>
                  <div className="muted" style={{ fontSize: "12px", margin: "2px 0 4px" }}>
                    {cat?.short} · {Math.round(n.distance)} m away · 👥 {n.vote_count || 1}
                  </div>
                  <span className="badge" style={{ background: st.bg, color: st.text, marginRight: "4px" }}>{STATUS_LABEL[n.status_id]}</span>
                  <span className="badge" style={{ background: `${pr.color}22`, color: "var(--text)" }}>
                    <span style={{ color: pr.color }}>●</span> {pr.label}
                  </span>
                </div>
                {n.user_id === user?.id ? (
                  <span className="muted" style={{ fontSize: "12px", textAlign: "center", flexShrink: 0 }}>Your<br />report</span>
                ) : (
                  <button className="btn btn-primary" disabled={votedIds.has(n.complaint_id)} onClick={() => handleVote(n.complaint_id)} style={{ flexShrink: 0 }}>
                    {votedIds.has(n.complaint_id) ? "✔ Voted" : "👍 Vote"}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Complaints List */}
        <div className="card">
          <h3 style={{ margin: "0 0 1rem", color: "var(--text)", fontSize: "16px" }}>My Complaints</h3>
          {loading ? (
            <p className="muted" style={{ textAlign: "center" }}>Loading...</p>
          ) : complaints.length === 0 ? (
            <p className="muted" style={{ textAlign: "center", padding: "1rem" }}>No complaints yet!</p>
          ) : (
            complaints.map(c => {
              const st = STATUS_STYLE[c.status_id] || STATUS_STYLE.submitted;
              const pr = PRIORITY[c.priority] || PRIORITY.low;
              return (
                <div key={c.complaint_id} style={{ border: "1px solid var(--border)", borderRadius: "12px", padding: "0.75rem", marginBottom: "0.75rem" }}>
                  <div className="row-between">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4 style={{ margin: "0 0 4px", color: "var(--text)", fontSize: "14px", fontWeight: 600 }}>{c.title}</h4>
                      <p className="muted" style={{ margin: "0 0 4px", fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.description}</p>
                      <p className="muted" style={{ margin: "0 0 6px", fontSize: "12px" }}>📍 {c.location || "No location"}</p>
                      <span className="badge" style={{ background: "var(--gray-soft)", color: "var(--gray)", marginRight: "4px" }}>
                        👥 {c.vote_count || 1} citizen{(c.vote_count || 1) === 1 ? "" : "s"}
                      </span>
                      <span className="badge" style={{ background: `${pr.color}22`, color: "var(--text)" }}>
                        <span style={{ color: pr.color }}>●</span> {pr.label} priority
                      </span>
                    </div>
                    <span className="badge" style={{ background: st.bg, color: st.text, flexShrink: 0 }}>
                      {STATUS_LABEL[c.status_id] || c.status_id}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
