import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/router";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";
import { uploadComplaintImage } from "@/lib/images";
import { CATEGORIES, STATUS_LABEL, STATUS_STYLE, parseLatLng } from "@/lib/constants";
import DetectionOverlay, { uniqueByCategory, colorFor } from "@/components/DetectionOverlay";

export default function SubmitComplaintPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStep, setAiStep] = useState("");
  const [aiResult, setAiResult] = useState(null);   // { category, label, confidence }
  const [aiConfirmed, setAiConfirmed] = useState(false);
  const [aiNone, setAiNone] = useState(false);
  const [aiDetections, setAiDetections] = useState([]); // every box found: { category, label, confidence, box }
  const [needManual, setNeedManual] = useState(false);
  const categoryRef = useRef(null);
  const [nearby, setNearby] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [forceNew, setForceNew] = useState(false);
  const galleryRef = useRef(null);
  const cameraRef = useRef(null);

  const resetAi = () => { setAiResult(null); setAiConfirmed(false); setAiNone(false); setNeedManual(false); setAiDetections([]); };

  // User taps one of the issues the AI found in the photo.
  const pickDetection = (d) => {
    setCategory(d.category);
    setAiResult({ category: d.category, label: d.label, confidence: d.confidence });
    setAiConfirmed(false);
    setNeedManual(false);
  };

  const chooseManually = () => {
    setCategory("");
    setAiConfirmed(true);
    setNeedManual(true);
    setTimeout(() => categoryRef.current?.focus(), 50);
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setCategory("");
    setAiStep("");
    resetAi();
  };

  const detectWithAI = async () => {
    if (!imageFile) { toast.error("Please upload an image first!"); return; }
    setAiLoading(true);
    setAiStep("📤 Uploading image...");
    await new Promise(r => setTimeout(r, 800));
    setAiStep("🔍 Scanning image...");
    await new Promise(r => setTimeout(r, 900));
    setAiStep("🤖 AI analyzing...");
    try {
      const aiUrl = process.env.NEXT_PUBLIC_AI_URL || "http://localhost:5000";
      const formData = new FormData();
      formData.append("image", imageFile);
      const response = await fetch(`${aiUrl}/detect`, { method: "POST", body: formData, headers: { "ngrok-skip-browser-warning": "true" } });
      const data = await response.json();

      setAiStep("✅ Detection complete!");
      await new Promise(r => setTimeout(r, 600));

      resetAi();
      if (!data.confidence) {
        setCategory("");
        setAiNone(true);
        setNeedManual(true);
        toast("AI could not detect an issue. Please select the category yourself.", { icon: "⚠️" });
      } else {
        setCategory(data.category);
        setAiResult({ category: data.category, label: data.label, confidence: data.confidence });
        setAiConfirmed(false);
        setAiDetections(Array.isArray(data.detections) ? data.detections : []);
      }
    } catch (error) {
      setAiStep("❌ Connection failed!");
      toast.error("Could not connect to AI server!");
    }
    setAiLoading(false);
    setTimeout(() => setAiStep(""), 2000);
  };

  const getLocation = () => {
    if (!navigator.geolocation) { toast.error("Geolocation not supported"); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`);
        toast.success("Location captured!");
      },
      () => toast.error("Could not get location")
    );
  };

  // Duplicate check: look for the same category within 100 m of this location.
  useEffect(() => {
    const pos = parseLatLng({ location });
    setForceNew(false);
    if (!category || !pos) { setNearby([]); return; }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setNearbyLoading(true);
      const { data, error } = await supabase.rpc("find_nearby_complaints", {
        p_lat: pos[0],
        p_lng: pos[1],
        p_category: category,
        p_radius_m: 100,
      });
      if (cancelled) return;
      setNearby(error || !data ? [] : data);
      setNearbyLoading(false);
    }, 500);

    return () => { cancelled = true; clearTimeout(timer); };
  }, [category, location]);

  const handleVote = async (complaintId) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.push("/auth/login"); return; }

    const { error } = await supabase
      .from("complaint_votes")
      .insert({ complaint_id: complaintId, user_id: session.user.id });

    if (error) {
      toast.error(error.code === "23505" ? "You have already voted on this issue" : "Vote failed: " + error.message);
      return;
    }
    toast.success("Vote added! Thanks for confirming this issue.");
    setNearby(list => list.map(n =>
      n.complaint_id === complaintId ? { ...n, has_voted: true, vote_count: (n.vote_count || 1) + 1 } : n
    ));
    setTimeout(() => router.push("/citizen/dashboard"), 1500);
  };

  const hasDuplicates = nearby.length > 0;
  const aiPending = !!aiResult && !aiConfirmed && category === aiResult.category;
  const canSubmit = (!hasDuplicates || forceNew) && !aiPending;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!category) { toast.error("Please select a category!"); return; }
    if (aiPending) { toast.error("Please confirm the AI category, or choose the correct one yourself."); return; }
    if (!canSubmit) { toast.error("Please vote on the existing report or choose 'different issue'."); return; }
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push("/auth/login"); return; }

      const { data: userData } = await supabase
        .from("users")
        .select("name, email")
        .eq("uid", session.user.id)
        .single();

      const pos = parseLatLng({ location });

      let imageUrl = null;
      if (imageFile) {
        try {
          imageUrl = await uploadComplaintImage(imageFile, session.user.id);
        } catch (imgErr) {
          toast.error("Photo could not be uploaded, submitting without it.");
        }
      }

      const { error } = await supabase.from("complaints").insert({
        image_url: imageUrl,
        title,
        description,
        category_id: category,
        location,
        latitude: pos ? pos[0] : null,
        longitude: pos ? pos[1] : null,
        user_id: session.user.id,
        user_name: userData?.name,
        user_email: userData?.email,
        status_id: "submitted",
      });
      if (error) throw error;

      toast.success("Complaint submitted!");
      router.push("/citizen/dashboard");
    } catch (error) {
      toast.error("Failed: " + error.message);
    }
    setLoading(false);
  };

  return (
    <div className="page">
      <Toaster position="top-right" toastOptions={{ style: { background: "var(--card)", color: "var(--text)", border: "1px solid var(--border)" } }} />
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        .ai-spinner { width:40px; height:40px; border:4px solid var(--primary-border); border-top:4px solid var(--primary); border-radius:50%; animation:spin 0.8s linear infinite; margin:0 auto 10px; }
        .ai-pulse { animation:pulse 1.2s ease-in-out infinite; }
      `}</style>

      <div className="container-sm">
        {/* Navbar */}
        <div className="nav">
          <h1 className="brand">🏙️ CiviAI</h1>
          <div className="nav-actions">
            <button className="btn" onClick={() => router.push("/citizen/dashboard")}>← Back</button>
          </div>
        </div>

        {/* Form */}
        <div className="card" style={{ padding: "1.25rem" }}>
          <h2 className="section-title" style={{ marginBottom: "1.25rem" }}>Report an Issue</h2>

          <form onSubmit={handleSubmit}>
            {/* Image Upload */}
            <div style={{ marginBottom: "14px" }}>
              <label className="field-label" style={{ marginBottom: "8px" }}>Upload Photo</label>
              <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={handleImageChange} style={{ display: "none" }} />
              <input ref={galleryRef} type="file" accept="image/*" onChange={handleImageChange} style={{ display: "none" }} />
              <div className="btn-row" style={{ marginBottom: "10px" }}>
                <button type="button" className="btn btn-green" style={{ padding: "12px", fontSize: "14px" }} onClick={() => cameraRef.current.click()}>
                  📷 Take Photo
                </button>
                <button type="button" className="btn btn-blue" style={{ padding: "12px", fontSize: "14px" }} onClick={() => galleryRef.current.click()}>
                  🖼️ Gallery
                </button>
              </div>
              {imagePreview ? (
                <div style={{ position: "relative", textAlign: "center", background: "var(--gray-soft)", borderRadius: "10px", border: "2px solid var(--primary-border)", padding: "6px", paddingTop: aiDetections.length ? "22px" : "6px" }}>
                  <DetectionOverlay src={imagePreview} detections={aiDetections} activeCategory={aiDetections.length > 1 ? category : null} maxHeight={320} alt="preview" />
                  <button type="button" onClick={() => { setImageFile(null); setImagePreview(null); setCategory(""); setAiStep(""); resetAi(); }}
                    style={{ position: "absolute", top: "8px", right: "8px", backgroundColor: "#ef4444", color: "white", border: "none", borderRadius: "50%", width: "28px", height: "28px", cursor: "pointer", fontSize: "14px", fontWeight: "700" }}>
                    ✕
                  </button>
                </div>
              ) : (
                <div style={{ border: "2px dashed var(--border)", borderRadius: "10px", padding: "2rem", textAlign: "center", color: "var(--muted)", fontSize: "14px" }}>
                  📸 No photo selected yet
                </div>
              )}
            </div>

            {/* AI Button */}
            <div style={{ marginBottom: "14px" }}>
              <button type="button" onClick={detectWithAI} disabled={aiLoading || !imageFile}
                className={`btn ${imageFile ? "btn-green" : ""}`}
                style={{ width: "100%", padding: "14px", fontSize: "15px", borderWidth: "2px" }}>
                {aiLoading ? "⏳ Detecting..." : "🤖 Auto-Detect with AI"}
              </button>
              {aiLoading && (
                <div style={{ marginTop: "12px", backgroundColor: "var(--primary-soft)", border: "2px solid var(--primary-border)", borderRadius: "12px", padding: "1rem", textAlign: "center" }}>
                  <div className="ai-spinner" />
                  <p className="ai-pulse" style={{ margin: 0, color: "var(--primary)", fontWeight: "600", fontSize: "14px" }}>{aiStep}</p>
                  <div style={{ marginTop: "10px", backgroundColor: "var(--border)", borderRadius: "99px", height: "6px", overflow: "hidden" }}>
                    <div style={{ height: "100%", backgroundColor: "var(--primary)", borderRadius: "99px", animation: "pulse 1s ease-in-out infinite", width: aiStep.includes("complete") ? "100%" : aiStep.includes("analyzing") ? "70%" : aiStep.includes("Scanning") ? "40%" : "15%", transition: "width 0.8s ease" }} />
                  </div>
                </div>
              )}
              {/* Always-visible disclaimer */}
              <div style={{ marginTop: "10px", display: "flex", gap: "8px", alignItems: "flex-start", backgroundColor: "var(--yellow-soft)", border: "1px solid var(--yellow)", borderRadius: "10px", padding: "10px 12px", fontSize: "13px", color: "var(--yellow)", lineHeight: 1.5 }}>
                <span>⚠️</span>
                <span><b>AI can make mistakes.</b> Always check the suggested category yourself, and choose manually if it looks wrong.</span>
              </div>

              {!aiLoading && uniqueByCategory(aiDetections).length > 1 && (
                <div style={{ marginTop: "10px", backgroundColor: "var(--card, transparent)", border: "1px solid var(--border)", borderRadius: "12px", padding: "10px 12px" }}>
                  <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    {uniqueByCategory(aiDetections).length} issues found in this photo
                  </div>
                  <div style={{ fontSize: "13px", color: "var(--text)", margin: "4px 0 8px" }}>Tap the one you want to report now. You can report the other issue in a separate complaint.</div>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {uniqueByCategory(aiDetections).map((d) => {
                      const on = category === d.category;
                      return (
                        <button key={d.category} type="button" onClick={() => pickDetection(d)}
                          style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 12px", borderRadius: "99px", cursor: "pointer", fontWeight: 700, fontSize: "13px", border: `2px solid ${colorFor(d.category)}`, background: on ? colorFor(d.category) : "transparent", color: on ? "#0b1f1a" : "var(--text)" }}>
                          <span style={{ width: 10, height: 10, borderRadius: 99, background: colorFor(d.category), display: on ? "none" : "inline-block" }} />
                          {d.label} {Math.round(d.confidence * 100)}%
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!aiLoading && aiResult && (() => {
                const pct = Math.round(aiResult.confidence * 100);
                const low = pct < 60;
                const label = CATEGORIES.find(c => c.id === aiResult.category)?.label || aiResult.label;
                return (
                  <div style={{ marginTop: "10px", backgroundColor: low ? "var(--red-soft)" : "var(--primary-soft)", border: `2px solid ${low ? "var(--red)" : "var(--primary-border)"}`, borderRadius: "12px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>AI suggestion</div>
                    <div style={{ fontSize: "17px", fontWeight: 800, color: low ? "var(--red)" : "var(--primary)", marginTop: "2px" }}>{label} <span style={{ fontSize: "13px", fontWeight: 600 }}>({pct}% sure)</span></div>
                    {low && <div style={{ fontSize: "13px", color: "var(--red)", marginTop: "4px", fontWeight: 600 }}>Low confidence. This suggestion is probably wrong, please check carefully.</div>}
                    {!aiConfirmed ? (
                      <>
                        <div style={{ fontSize: "13px", color: "var(--text)", marginTop: "8px" }}>Is this the correct category for your photo?</div>
                        <div style={{ display: "flex", gap: "8px", marginTop: "10px", flexWrap: "wrap" }}>
                          <button type="button" className="btn btn-green" style={{ flex: 1, minWidth: "130px" }} onClick={() => setAiConfirmed(true)}>✅ Yes, correct</button>
                          <button type="button" className="btn" style={{ flex: 1, minWidth: "130px" }} onClick={chooseManually}>✏️ No, I'll choose</button>
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: "13px", color: "var(--primary)", marginTop: "8px", fontWeight: 600 }}>✔ Category confirmed by you</div>
                    )}
                  </div>
                );
              })()}

              {!aiLoading && aiNone && (
                <div style={{ marginTop: "10px", backgroundColor: "var(--red-soft)", border: "2px solid var(--red)", borderRadius: "12px", padding: "12px 14px", fontSize: "14px", color: "var(--red)", fontWeight: 600 }}>
                  AI could not recognise an issue in this photo. Please select the category manually below.
                </div>
              )}
            </div>

            {/* Title */}
            <div style={{ marginBottom: "14px" }}>
              <label className="field-label">Issue Title</label>
              <input className="field" type="text" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Big pothole on main road" />
            </div>

            {/* Category */}
            <div style={{ marginBottom: "14px" }}>
              <label className="field-label">Category</label>
              <select ref={categoryRef} className="field" value={category}
                style={needManual && !category ? { borderColor: "var(--red)", boxShadow: "0 0 0 3px var(--red-soft)" } : undefined}
                onChange={(e) => { setCategory(e.target.value); if (aiResult && e.target.value !== aiResult.category) setAiConfirmed(true); if (e.target.value) setNeedManual(false); }}>
                <option value="">-- Select Category --</option>
                {CATEGORIES.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.label}</option>
                ))}
              </select>
            </div>

            {/* Description */}
            <div style={{ marginBottom: "14px" }}>
              <label className="field-label">Description</label>
              <textarea className="field" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Describe the issue..." style={{ resize: "vertical" }} />
            </div>

            {/* Location */}
            <div style={{ marginBottom: "14px" }}>
              <label className="field-label">Location</label>
              <div style={{ display: "flex", gap: "8px" }}>
                <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Tap button to capture location"
                  style={{ flex: 1, padding: "12px", fontSize: "14px", minWidth: 0 }} />
                <button type="button" className="btn btn-blue" style={{ padding: "12px", whiteSpace: "nowrap", flexShrink: 0 }} onClick={getLocation}>
                  📍 Get
                </button>
              </div>
            </div>

            {/* Duplicate check result */}
            {nearbyLoading && (
              <p className="muted" style={{ fontSize: "13px", marginBottom: "14px" }}>🔎 Checking for similar reports nearby...</p>
            )}

            {hasDuplicates && (
              <div style={{ marginBottom: "14px", border: "2px solid #f97316", background: "var(--yellow-soft)", borderRadius: "12px", padding: "12px" }}>
                <p style={{ margin: "0 0 4px", fontWeight: 700, fontSize: "14px", color: "var(--text)" }}>
                  ⚠️ This issue may already be reported nearby
                </p>
                <p className="muted" style={{ margin: "0 0 10px", fontSize: "13px" }}>
                  Instead of reporting again, vote on the existing report. More votes = higher priority for the authorities.
                </p>

                {nearby.map(n => {
                  const st = STATUS_STYLE[n.status_id] || STATUS_STYLE.submitted;
                  return (
                    <div key={n.complaint_id} className="card" style={{ marginBottom: "8px", padding: "10px", display: "flex", gap: "10px", alignItems: "center" }}>
                      {n.image_url && (
                        <img src={n.image_url} alt="" style={{ width: "56px", height: "56px", objectFit: "cover", borderRadius: "8px", flexShrink: 0 }} />
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: "14px", color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.title}</div>
                        <div style={{ fontSize: "12px", color: "var(--muted)", margin: "2px 0 4px" }}>
                          📍 {Math.round(n.distance_m)} m away · 👥 {n.vote_count || 1} citizens
                        </div>
                        <span className="badge" style={{ background: st.bg, color: st.text }}>{STATUS_LABEL[n.status_id] || n.status_id}</span>
                      </div>
                      {n.is_own ? (
                        <span className="muted" style={{ fontSize: "12px", textAlign: "center", flexShrink: 0 }}>Your<br />report</span>
                      ) : (
                        <button type="button" className="btn btn-primary" disabled={n.has_voted} onClick={() => handleVote(n.complaint_id)} style={{ flexShrink: 0 }}>
                          {n.has_voted ? "✔ Voted" : "👍 Vote"}
                        </button>
                      )}
                    </div>
                  );
                })}

                <label style={{ display: "flex", gap: "8px", alignItems: "center", fontSize: "13px", marginTop: "10px", color: "var(--text)", cursor: "pointer" }}>
                  <input type="checkbox" checked={forceNew} onChange={(e) => setForceNew(e.target.checked)} style={{ width: "18px", height: "18px" }} />
                  This is a different issue, report it as new
                </label>
              </div>
            )}

            {/* Submit */}
            <button type="submit" disabled={loading || !canSubmit} className="btn btn-primary btn-block">
              {loading ? "Submitting..." : aiPending ? "Confirm the AI category above" : canSubmit ? "Submit Complaint" : "Vote above or tick 'different issue'"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
