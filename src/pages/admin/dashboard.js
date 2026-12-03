import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";
import { deleteComplaintImage } from "@/lib/images";
import {
  CATEGORIES, STATUSES, STATUS_LABEL, STATUS_STYLE, PRIORITY, PRIORITY_ORDER,
} from "@/lib/constants";

const ComplaintMap = dynamic(() => import("@/components/ComplaintMap"), {
  ssr: false,
  loading: () => <p className="muted" style={{ textAlign: "center", padding: "2rem" }}>Loading map...</p>,
});

export default function AdminDashboard() {
  const router = useRouter();
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [category, setCategory] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [mapOpen, setMapOpen] = useState(false);

  useEffect(() => {
    checkAdmin();
  }, []);

  const checkAdmin = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.push("/auth/login"); return; }

    const { data: userData } = await supabase
      .from("users")
      .select("role")
      .eq("uid", session.user.id)
      .single();

    if (!userData || userData.role !== "admin") {
      toast.error("Access denied!");
      router.push("/auth/login");
      return;
    }
    setChecking(false);
    fetchComplaints();
    fetchDepartments();
  };

  const fetchComplaints = async () => {
    try {
      const { data, error } = await supabase
        .from("complaints")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setComplaints(data || []);
    } catch (error) {
      toast.error("Error loading complaints");
    }
    setLoading(false);
  };

  const fetchDepartments = async () => {
    const { data } = await supabase.from("departments").select("*").order("name");
    setDepartments(data || []);
  };

  const updateStatus = async (id, newStatus) => {
    const patch = { status_id: newStatus, updated_at: new Date().toISOString() };
    if (newStatus === "resolved") {
      // free storage: remove the photo once the issue is resolved
      const current = complaints.find(c => c.complaint_id === id);
      try { await deleteComplaintImage(current?.image_url); patch.image_url = null; } catch (e) {}
    }
    const { error } = await supabase
      .from("complaints")
      .update(patch)
      .eq("complaint_id", id);
    if (error) { toast.error("Failed to update!"); return; }
    toast.success(newStatus === "resolved" ? "Resolved! Photo removed to save storage." : "Status updated!");
    fetchComplaints();
  };

  const assignDepartment = async (id, departmentId) => {
    const { error } = await supabase
      .from("complaints")
      .update({ department_id: departmentId || null, updated_at: new Date().toISOString() })
      .eq("complaint_id", id);
    if (error) { toast.error("Failed to assign department!"); return; }
    toast.success(departmentId ? "Department assigned!" : "Assignment removed");
    fetchComplaints();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Logged out!");
    router.push("/auth/login");
  };

  const categoryCounts = useMemo(() => {
    const counts = {};
    complaints.forEach(c => { counts[c.category_id] = (counts[c.category_id] || 0) + 1; });
    return counts;
  }, [complaints]);

  const filtered = useMemo(() => {
    let list = complaints.filter(c =>
      (category === "all" || c.category_id === category) &&
      (statusFilter === "all" || c.status_id === statusFilter)
    );
    if (sortBy === "priority") {
      list = [...list].sort((a, b) =>
        (PRIORITY_ORDER[b.priority] || 0) - (PRIORITY_ORDER[a.priority] || 0) ||
        (b.vote_count || 1) - (a.vote_count || 1)
      );
    }
    return list;
  }, [complaints, category, statusFilter, sortBy]);

  if (checking) return (
    <div className="muted" style={{ textAlign: "center", marginTop: "4rem" }}>Checking access...</div>
  );

  const total = complaints.length;
  const resolved = complaints.filter(c => c.status_id === "resolved").length;
  const inProgress = complaints.filter(c => c.status_id === "in_progress").length;
  const pending = complaints.filter(c => c.status_id === "submitted").length;
  const urgent = complaints.filter(c => c.status_id !== "resolved" && (c.priority === "high" || c.priority === "critical")).length;

  const stats = [
    { label: "Total", value: total, bg: "var(--purple-soft)", text: "var(--purple)" },
    { label: "New", value: pending, bg: "var(--gray-soft)", text: "var(--gray)" },
    { label: "In Progress", value: inProgress, bg: "var(--blue-soft)", text: "var(--blue)" },
    { label: "Resolved", value: resolved, bg: "var(--primary-soft)", text: "var(--primary)" },
    { label: "Urgent", value: urgent, bg: "var(--red-soft)", text: "var(--red)" },
  ];

  const selectCategory = (id) => {
    setCategory(id);
    if (id !== "all") setMapOpen(true);
  };

  const mapLink = category === "all" ? "/admin/map" : `/admin/map?category=${category}`;

  return (
    <div className="page">
      <Toaster position="top-right" toastOptions={{ style: { background: "var(--card)", color: "var(--text)", border: "1px solid var(--border)" } }} />

      <div className="container">
        {/* Navbar */}
        <div className="nav">
          <div>
            <h1 className="brand">🏙️ CiviAI</h1>
            <p className="brand-sub">Admin Panel</p>
          </div>
          <div className="nav-actions">
            <button className="btn btn-blue" onClick={() => router.push(mapLink)}>🗺️ Full Map</button>
            <button className="btn btn-red" onClick={handleLogout}>Logout</button>
          </div>
        </div>

        {/* Stats */}
        <div className="stats-grid">
          {stats.map(s => (
            <div key={s.label} className="stat" style={{ background: s.bg }}>
              <div className="stat-value" style={{ color: s.text }}>{s.value}</div>
              <div className="stat-label" style={{ color: s.text }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Category menu */}
        <p className="muted" style={{ fontSize: "12px", fontWeight: 600, margin: "0 0 6px" }}>CATEGORY</p>
        <div className="chips">
          <button className={`chip ${category === "all" ? "active" : ""}`} onClick={() => selectCategory("all")}>
            All ({total})
          </button>
          {CATEGORIES.map(cat => (
            <button key={cat.id} className={`chip ${category === cat.id ? "active" : ""}`} onClick={() => selectCategory(cat.id)}>
              {cat.short} ({categoryCounts[cat.id] || 0})
            </button>
          ))}
        </div>

        {/* Status filter + sort + map toggle */}
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", marginBottom: "0.75rem" }}>
          <div className="chips" style={{ margin: 0, flex: 1, minWidth: "200px" }}>
            {["all", ...STATUSES].map(s => (
              <button key={s} className={`chip ${statusFilter === s ? "active" : ""}`} onClick={() => setStatusFilter(s)}>
                {s === "all" ? "All status" : STATUS_LABEL[s]}
              </button>
            ))}
          </div>
          <select className="field-sm" style={{ width: "auto" }} value={sortBy} onChange={e => setSortBy(e.target.value)}>
            <option value="newest">Sort: Newest</option>
            <option value="priority">Sort: Priority (most votes)</option>
          </select>
          <button className="btn btn-green" onClick={() => setMapOpen(o => !o)}>
            {mapOpen ? "🗺️ Hide Map" : "🗺️ Show Map"}
          </button>
        </div>

        {/* Map for the selected category */}
        {mapOpen && (
          <div style={{ marginBottom: "1rem" }}>
            <ComplaintMap
              complaints={filtered}
              height="45vh"
              onOpen={(id) => router.push(`/admin/complaint/${id}`)}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", marginTop: "8px", fontSize: "12px" }} className="muted">
              {Object.entries(PRIORITY).map(([key, p]) => (
                <span key={key}><span style={{ color: p.color }}>●</span> {p.label}</span>
              ))}
              <span>Bigger dot = more votes</span>
            </div>
          </div>
        )}

        {/* Complaint cards */}
        {loading ? (
          <p className="muted" style={{ textAlign: "center" }}>Loading...</p>
        ) : filtered.length === 0 ? (
          <p className="muted" style={{ textAlign: "center" }}>No complaints found!</p>
        ) : (
          <div className="cards-grid">
            {filtered.map(c => {
              const st = STATUS_STYLE[c.status_id] || STATUS_STYLE.submitted;
              const pr = PRIORITY[c.priority] || PRIORITY.low;
              const dept = departments.find(d => d.id === c.department_id);
              return (
                <div key={c.complaint_id} className="card">
                  <div className="row-between" style={{ marginBottom: "8px" }}>
                    <h3 style={{ margin: 0, fontSize: "15px", color: "var(--text)", fontWeight: 600, flex: 1 }}>{c.title}</h3>
                    <span className="badge" style={{ background: st.bg, color: st.text }}>
                      {STATUS_LABEL[c.status_id] || c.status_id}
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "8px" }}>
                    <span className="badge" style={{ background: `${pr.color}22`, color: "var(--text)", border: `1px solid ${pr.color}66` }}>
                      <span style={{ color: pr.color }}>●</span> {pr.label} priority
                    </span>
                    <span className="badge" style={{ background: "var(--gray-soft)", color: "var(--gray)" }}>
                      👥 {c.vote_count || 1} citizen{(c.vote_count || 1) === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="muted" style={{ fontSize: "13px", marginBottom: "10px" }}>
                    <p style={{ margin: "2px 0" }}>👤 {c.user_name || "Unknown"}</p>
                    <p style={{ margin: "2px 0" }}>🏷️ {CATEGORIES.find(x => x.id === c.category_id)?.short || "N/A"}</p>
                    <p style={{ margin: "2px 0" }}>📍 {c.location || "No location"}</p>
                    <p style={{ margin: "2px 0" }}>🏢 {dept ? dept.name : "Not assigned to any department"}</p>
                  </div>

                  <div className="btn-row" style={{ marginBottom: "10px" }}>
                    <button className="btn btn-blue" onClick={() => router.push(`/admin/complaint/${c.complaint_id}`)}>
                      👁️ View Details
                    </button>
                    {c.latitude != null && (
                      <button className="btn btn-green" onClick={() => router.push(`/admin/map?category=${c.category_id}`)}>
                        🗺️ On Map
                      </button>
                    )}
                  </div>

                  <div className="two-col">
                    <div>
                      <label className="muted" style={{ fontSize: "12px", display: "block", marginBottom: "4px" }}>Assign to:</label>
                      <select className="field-sm" value={c.department_id || ""} onChange={e => assignDepartment(c.complaint_id, e.target.value)}>
                        <option value="">— Not assigned —</option>
                        {departments.map(d => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="muted" style={{ fontSize: "12px", display: "block", marginBottom: "4px" }}>Update status:</label>
                      <select className="field-sm" value={c.status_id} onChange={e => updateStatus(c.complaint_id, e.target.value)}>
                        {STATUSES.map(s => (
                          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
