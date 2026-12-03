import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
import { supabase } from "../../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";
import { deleteComplaintImage } from "@/lib/images";
import {
  CATEGORIES, STATUSES, STATUS_LABEL, STATUS_STYLE, PRIORITY, parseLatLng, toastOptions,
} from "@/lib/constants";

const ComplaintMap = dynamic(() => import("@/components/ComplaintMap"), {
  ssr: false,
  loading: () => <p className="muted" style={{ textAlign: "center", padding: "2rem" }}>Loading map...</p>,
});

export default function AdminComplaintDetail() {
  const router = useRouter();
  const { id } = router.query;
  const [complaint, setComplaint] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (id) {
      fetchComplaint();
      fetchDepartments();
    }
  }, [id]);

  const fetchComplaint = async () => {
    try {
      const { data, error } = await supabase
        .from("complaints")
        .select("*")
        .eq("complaint_id", id)
        .single();
      if (error) throw error;
      setComplaint(data);
    } catch (error) {
      toast.error("Error loading complaint");
      router.push("/admin/dashboard");
    }
    setLoading(false);
  };

  const fetchDepartments = async () => {
    const { data } = await supabase.from("departments").select("*").order("name");
    setDepartments(data || []);
  };

  const updateStatus = async (newStatus) => {
    setUpdating(true);
    const patch = { status_id: newStatus, updated_at: new Date().toISOString() };
    if (newStatus === "resolved") {
      // free storage: remove the photo once the issue is resolved
      try { await deleteComplaintImage(complaint?.image_url); patch.image_url = null; } catch (e) {}
    }
    const { error } = await supabase
      .from("complaints")
      .update(patch)
      .eq("complaint_id", id);
    if (error) toast.error("Failed to update!");
    else {
      setComplaint(prev => ({ ...prev, ...patch }));
      toast.success(newStatus === "resolved" ? "Resolved! Photo removed to save storage." : "Status updated!");
    }
    setUpdating(false);
  };

  const assignDepartment = async (departmentId) => {
    const { error } = await supabase
      .from("complaints")
      .update({ department_id: departmentId || null, updated_at: new Date().toISOString() })
      .eq("complaint_id", id);
    if (error) { toast.error("Failed to assign department!"); return; }
    setComplaint(prev => ({ ...prev, department_id: departmentId || null }));
    toast.success(departmentId ? "Department assigned!" : "Assignment removed");
  };

  if (loading || !complaint) return (
    <div className="muted" style={{ textAlign: "center", marginTop: "4rem" }}>Loading...</div>
  );

  const st = STATUS_STYLE[complaint.status_id] || STATUS_STYLE.submitted;
  const pr = PRIORITY[complaint.priority] || PRIORITY.low;
  const cat = CATEGORIES.find(c => c.id === complaint.category_id);
  const dept = departments.find(d => d.id === complaint.department_id);
  const hasLocation = !!parseLatLng(complaint);

  const details = [
    { label: "Citizen", value: complaint.user_name || "Unknown", icon: "👤" },
    { label: "Email", value: complaint.user_email || "N/A", icon: "📧" },
    { label: "Category", value: cat?.label || "N/A", icon: "🏷️" },
    { label: "Location", value: complaint.location || "No location", icon: "📍" },
    { label: "Citizens affected", value: `${complaint.vote_count || 1}`, icon: "👥" },
    { label: "Department", value: dept ? dept.name : "Not assigned", icon: "🏢" },
  ];

  return (
    <div className="page">
      <Toaster position="top-right" toastOptions={toastOptions} />

      <div className="container" style={{ maxWidth: "900px" }}>
        {/* Navbar */}
        <div className="nav">
          <div>
            <h1 className="brand" style={{ fontSize: "18px" }}>🏙️ CiviAI</h1>
            <p className="brand-sub">Complaint Detail</p>
          </div>
          <div className="nav-actions">
            <button className="btn" onClick={() => router.push("/admin/dashboard")}>← Back</button>
          </div>
        </div>

        {/* Complaint Info */}
        <div className="card" style={{ padding: "1.25rem", marginBottom: "1rem" }}>
          {/* Title + Status */}
          <div className="row-between" style={{ marginBottom: "0.75rem" }}>
            <h2 style={{ margin: 0, fontSize: "18px", color: "var(--text)", flex: 1 }}>{complaint.title}</h2>
            <span className="badge" style={{ background: st.bg, color: st.text, fontSize: "12px", padding: "4px 10px" }}>
              {STATUS_LABEL[complaint.status_id] || complaint.status_id}
            </span>
          </div>

          <div style={{ marginBottom: "1rem" }}>
            <span className="badge" style={{ background: `${pr.color}22`, color: "var(--text)", border: `1px solid ${pr.color}66`, fontSize: "12px", padding: "4px 10px" }}>
              <span style={{ color: pr.color }}>●</span> {pr.label} priority
            </span>
          </div>

          {/* Photo */}
          {complaint.image_url && (
            <img src={complaint.image_url} alt="Reported issue" style={{ width: "100%", maxHeight: "320px", objectFit: "cover", borderRadius: "12px", marginBottom: "1rem", border: "1px solid var(--border)" }} />
          )}

          {/* Details Grid */}
          <div className="two-col" style={{ gap: "10px", marginBottom: "1rem" }}>
            {details.map(item => (
              <div key={item.label} style={{ backgroundColor: "var(--gray-soft)", borderRadius: "10px", padding: "10px" }}>
                <p className="muted" style={{ margin: "0 0 2px", fontSize: "11px", fontWeight: 600, textTransform: "uppercase" }}>{item.icon} {item.label}</p>
                <p style={{ margin: 0, fontSize: "13px", color: "var(--text)", fontWeight: 500, wordBreak: "break-word" }}>{item.value}</p>
              </div>
            ))}
          </div>

          {/* Description */}
          {complaint.description && (
            <div style={{ backgroundColor: "var(--gray-soft)", borderRadius: "10px", padding: "10px", marginBottom: "1rem" }}>
              <p className="muted" style={{ margin: "0 0 4px", fontSize: "11px", fontWeight: 600, textTransform: "uppercase" }}>📝 Description</p>
              <p style={{ margin: 0, fontSize: "13px", color: "var(--text)", lineHeight: 1.6 }}>{complaint.description}</p>
            </div>
          )}

          {/* Assign department */}
          <div style={{ marginBottom: "1rem" }}>
            <p className="muted" style={{ margin: "0 0 6px", fontSize: "12px", fontWeight: 600 }}>Assign to department:</p>
            <select className="field-sm" value={complaint.department_id || ""} onChange={e => assignDepartment(e.target.value)}>
              <option value="">— Not assigned —</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          {/* Status Update */}
          <div>
            <p className="muted" style={{ margin: "0 0 6px", fontSize: "12px", fontWeight: 600 }}>Update status:</p>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {STATUSES.map(status => (
                <button key={status} onClick={() => updateStatus(status)}
                  disabled={updating || complaint.status_id === status}
                  className={`chip ${complaint.status_id === status ? "active" : ""}`}
                  style={{ padding: "8px 14px", opacity: updating ? 0.6 : 1 }}>
                  {STATUS_LABEL[status]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Map */}
        {hasLocation ? (
          <div className="card">
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "15px", color: "var(--text)" }}>🗺️ Complaint Location</h3>
            <ComplaintMap complaints={[complaint]} height="320px" />
          </div>
        ) : (
          <div className="card muted" style={{ textAlign: "center", padding: "1.5rem" }}>
            📍 No location data available for this complaint
          </div>
        )}
      </div>
    </div>
  );
}
