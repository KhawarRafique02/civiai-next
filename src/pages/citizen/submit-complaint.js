import { useState, useRef } from "react";
import { useRouter } from "next/router";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";

const categories = [
  { id: "road_damage", label: "🛣️ Road Damage / Pothole" },
  { id: "garbage", label: "🗑️ Garbage Overflow" },
  { id: "streetlight", label: "💡 Broken Streetlight" },
  { id: "water_leakage", label: "💧 Water Leakage" },
  { id: "sewer_blockage", label: "🚧 Sewer Blockage" },
  { id: "illegal_dumping", label: "⚠️ Illegal Dumping" },
  { id: "other", label: "📋 Other Issue" },
];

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
  const galleryRef = useRef(null);
  const cameraRef = useRef(null);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setCategory("");
    setAiStep("");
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
      const response = await fetch(`${aiUrl}/detect`, { method: "POST", body: formData });
      const data = await response.json();

      setAiStep("✅ Detection complete!");
      await new Promise(r => setTimeout(r, 600));

      if (!data.confidence) {
        toast("No issue detected. Please select the category manually.");
      } else {
        setCategory(data.category);
        toast.success(`AI suggests: ${data.label} (${Math.round(data.confidence * 100)}%)`);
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
        setLocation(`${pos.coords.latitude}, ${pos.coords.longitude}`);
        toast.success("Location captured!");
      },
      () => toast.error("Could not get location")
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!category) { toast.error("Please select a category!"); return; }
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push("/auth/login"); return; }

      const { data: userData } = await supabase
        .from("users")
        .select("name, email")
        .eq("uid", session.user.id)
        .single();

      await supabase.from("complaints").insert({
        title,
        description,
        category_id: category,
        location,
        user_id: session.user.id,
        user_name: userData?.name,
        user_email: userData?.email,
        status_id: "submitted",
      });

      toast.success("Complaint submitted!");
      router.push("/citizen/dashboard");
    } catch (error) {
      toast.error("Failed: " + error.message);
    }
    setLoading(false);
  };

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f0fdf4", padding: "1rem", boxSizing: "border-box" }}>
      <Toaster position="top-right" />
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        .ai-spinner { width:40px; height:40px; border:4px solid #bbf7d0; border-top:4px solid #16a34a; border-radius:50%; animation:spin 0.8s linear infinite; margin:0 auto 10px; }
        .ai-pulse { animation:pulse 1.2s ease-in-out infinite; }
      `}</style>

      {/* Navbar */}
      <div style={{ background: "white", padding: "0.75rem 1rem", borderRadius: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", boxShadow: "0 2px 10px rgba(0,0,0,0.08)" }}>
        <h1 style={{ color: "#16a34a", margin: 0, fontSize: "20px" }}>🏙️ CiviAI</h1>
        <button onClick={() => router.push("/citizen/dashboard")}
          style={{ backgroundColor: "#f3f4f6", color: "#374151", border: "none", padding: "8px 14px", borderRadius: "8px", cursor: "pointer", fontWeight: "600", fontSize: "13px" }}>
          ← Back
        </button>
      </div>

      {/* Form */}
      <div style={{ background: "white", padding: "1.25rem", borderRadius: "16px", boxShadow: "0 2px 10px rgba(0,0,0,0.08)", maxWidth: "600px", margin: "0 auto", boxSizing: "border-box" }}>
        <h2 style={{ margin: "0 0 1.25rem", color: "#111827", fontSize: "18px" }}>Report an Issue</h2>

        <form onSubmit={handleSubmit}>
          {/* Image Upload */}
          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", marginBottom: "8px", fontWeight: "500", fontSize: "14px" }}>Upload Photo</label>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={handleImageChange} style={{ display: "none" }} />
            <input ref={galleryRef} type="file" accept="image/*" onChange={handleImageChange} style={{ display: "none" }} />
            <div style={{ display: "flex", gap: "8px", marginBottom: "10px" }}>
              <button type="button" onClick={() => cameraRef.current.click()}
                style={{ flex: 1, padding: "12px", backgroundColor: "#f0fdf4", color: "#16a34a", border: "2px solid #86efac", borderRadius: "10px", cursor: "pointer", fontWeight: "600", fontSize: "14px" }}>
                📷 Take Photo
              </button>
              <button type="button" onClick={() => galleryRef.current.click()}
                style={{ flex: 1, padding: "12px", backgroundColor: "#eff6ff", color: "#1d4ed8", border: "2px solid #93c5fd", borderRadius: "10px", cursor: "pointer", fontWeight: "600", fontSize: "14px" }}>
                🖼️ Gallery
              </button>
            </div>
            {imagePreview ? (
              <div style={{ position: "relative" }}>
                <img src={imagePreview} alt="preview" style={{ width: "100%", height: "200px", objectFit: "cover", borderRadius: "10px", border: "2px solid #bbf7d0" }} />
                <button type="button" onClick={() => { setImageFile(null); setImagePreview(null); setCategory(""); setAiStep(""); }}
                  style={{ position: "absolute", top: "8px", right: "8px", backgroundColor: "#ef4444", color: "white", border: "none", borderRadius: "50%", width: "28px", height: "28px", cursor: "pointer", fontSize: "14px", fontWeight: "700" }}>
                  ✕
                </button>
              </div>
            ) : (
              <div style={{ border: "2px dashed #d1d5db", borderRadius: "10px", padding: "2rem", textAlign: "center", color: "#9ca3af", fontSize: "14px" }}>
                📸 No photo selected yet
              </div>
            )}
          </div>

          {/* AI Button */}
          <div style={{ marginBottom: "14px" }}>
            <button type="button" onClick={detectWithAI} disabled={aiLoading || !imageFile}
              style={{ width: "100%", padding: "14px", backgroundColor: aiLoading ? "#f0fdf4" : (!imageFile ? "#f9fafb" : "#f0fdf4"), color: !imageFile ? "#9ca3af" : "#16a34a", border: `2px solid ${!imageFile ? "#e5e7eb" : "#16a34a"}`, borderRadius: "10px", fontSize: "15px", fontWeight: "600", cursor: !imageFile ? "not-allowed" : "pointer", boxSizing: "border-box" }}>
              {aiLoading ? "⏳ Detecting..." : "🤖 Auto-Detect with AI"}
            </button>
            {aiLoading && (
              <div style={{ marginTop: "12px", backgroundColor: "#f0fdf4", border: "2px solid #86efac", borderRadius: "12px", padding: "1rem", textAlign: "center" }}>
                <div className="ai-spinner" />
                <p className="ai-pulse" style={{ margin: 0, color: "#16a34a", fontWeight: "600", fontSize: "14px" }}>{aiStep}</p>
                <div style={{ marginTop: "10px", backgroundColor: "#dcfce7", borderRadius: "99px", height: "6px", overflow: "hidden" }}>
                  <div style={{ height: "100%", backgroundColor: "#16a34a", borderRadius: "99px", animation: "pulse 1s ease-in-out infinite", width: aiStep.includes("complete") ? "100%" : aiStep.includes("analyzing") ? "70%" : aiStep.includes("Scanning") ? "40%" : "15%", transition: "width 0.8s ease" }} />
                </div>
              </div>
            )}
            {!aiLoading && aiStep === "" && category && (
              <div style={{ marginTop: "8px", backgroundColor: "#f0fdf4", border: "1px solid #86efac", borderRadius: "8px", padding: "8px 12px", fontSize: "13px", color: "#16a34a", fontWeight: "600" }}>
                ✅ AI Detected: {categories.find(c => c.id === category)?.label}
              </div>
            )}
          </div>

          {/* Title */}
          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", marginBottom: "6px", fontWeight: "500", fontSize: "14px" }}>Issue Title</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Big pothole on main road"
              style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "1px solid #d1d5db", fontSize: "16px", boxSizing: "border-box" }} />
          </div>

          {/* Category */}
          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", marginBottom: "6px", fontWeight: "500", fontSize: "14px" }}>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}
              style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "1px solid #d1d5db", fontSize: "16px", boxSizing: "border-box", backgroundColor: "white" }}>
              <option value="">-- Select Category --</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.label}</option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", marginBottom: "6px", fontWeight: "500", fontSize: "14px" }}>Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Describe the issue..."
              style={{ width: "100%", padding: "12px", borderRadius: "8px", border: "1px solid #d1d5db", fontSize: "16px", boxSizing: "border-box", resize: "vertical" }} />
          </div>

          {/* Location */}
          <div style={{ marginBottom: "20px" }}>
            <label style={{ display: "block", marginBottom: "6px", fontWeight: "500", fontSize: "14px" }}>Location</label>
            <div style={{ display: "flex", gap: "8px" }}>
              <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Tap button to capture location"
                style={{ flex: 1, padding: "12px", borderRadius: "8px", border: "1px solid #d1d5db", fontSize: "14px", minWidth: 0 }} />
              <button type="button" onClick={getLocation}
                style={{ backgroundColor: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe", padding: "12px", borderRadius: "8px", cursor: "pointer", fontWeight: "600", fontSize: "13px", whiteSpace: "nowrap", flexShrink: 0 }}>
                📍 Get
              </button>
            </div>
          </div>

          {/* Submit */}
          <button type="submit" disabled={loading}
            style={{ width: "100%", padding: "14px", backgroundColor: "#16a34a", color: "white", border: "none", borderRadius: "8px", fontSize: "16px", fontWeight: "600", cursor: "pointer", boxSizing: "border-box" }}>
            {loading ? "Submitting..." : "Submit Complaint"}
          </button>
        </form>
      </div>
    </div>
  );
}