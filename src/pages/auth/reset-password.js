import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setReady(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleReset = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords do not match!"); return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters!"); return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Password updated successfully!");
      setTimeout(() => router.push("/auth/login"), 2000);
    } catch (error) {
      toast.error(error.message);
    }
    setLoading(false);
  };

  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", backgroundColor:"#f0fdf4", padding:"1rem" }}>
      <Toaster position="top-right" />
      <div style={{ background:"white", padding:"2rem", borderRadius:"16px", boxShadow:"0 4px 20px rgba(0,0,0,0.1)", width:"100%", maxWidth:"400px" }}>

        <div style={{ textAlign:"center", marginBottom:"24px" }}>
          <h1 style={{ color:"#16a34a", fontSize:"28px", marginBottom:"4px" }}>🏙️ CiviAI</h1>
          <h2 style={{ fontSize:"20px", color:"#111827", marginBottom:"8px" }}>Reset Password</h2>
          <p style={{ color:"#6b7280", fontSize:"14px" }}>Enter your new password below</p>
        </div>

        {!ready ? (
          <div style={{ textAlign:"center", padding:"2rem 0" }}>
            <div style={{ width:40, height:40, border:"4px solid #bbf7d0", borderTop:"4px solid #16a34a", borderRadius:"50%", animation:"spin 0.8s linear infinite", margin:"0 auto 16px" }} />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            <p style={{ color:"#6b7280", fontSize:"14px" }}>Verifying reset link...</p>
          </div>
        ) : (
          <form onSubmit={handleReset}>
            <div style={{ marginBottom:"16px" }}>
              <label style={{ display:"block", marginBottom:"6px", fontWeight:"500", fontSize:"14px" }}>New Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Min 6 characters"
                style={{ width:"100%", padding:"12px", borderRadius:"8px", border:"1px solid #d1d5db", fontSize:"16px", boxSizing:"border-box" }}
              />
            </div>

            <div style={{ marginBottom:"24px" }}>
              <label style={{ display:"block", marginBottom:"6px", fontWeight:"500", fontSize:"14px" }}>Confirm Password</label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                placeholder="Repeat new password"
                style={{ width:"100%", padding:"12px", borderRadius:"8px", border:"1px solid #d1d5db", fontSize:"16px", boxSizing:"border-box" }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{ width:"100%", padding:"14px", backgroundColor:"#16a34a", color:"white", border:"none", borderRadius:"8px", fontSize:"16px", fontWeight:"600", cursor:"pointer", marginBottom:"16px" }}>
              {loading ? "Updating..." : "Update Password"}
            </button>

            <p style={{ textAlign:"center", color:"#6b7280", fontSize:"14px" }}>
              <a href="/auth/login" style={{ color:"#16a34a", fontWeight:"600" }}>Back to Login</a>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleReset = async (e) => {
    e.preventDefault();
    if (password !== confirm) { toast.error("Passwords do not match!"); return; }
    if (password.length < 6) { toast.error("Password must be at least 6 characters!"); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Password updated successfully!");
      setTimeout(() => router.push("/auth/login"), 2000);
    } catch (error) { toast.error(error.message); }
    setLoading(false);
  };

  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", backgroundColor:"#f0fdf4", padding:"1rem" }}>
      <Toaster position="top-right" />
      <div style={{ background:"white", padding:"2rem", borderRadius:"16px", boxShadow:"0 4px 20px rgba(0,0,0,0.1)", width:"100%", maxWidth:"400px" }}>
        <div style={{ textAlign:"center", marginBottom:"24px" }}>
          <h1 style={{ color:"#16a34a", fontSize:"28px", marginBottom:"4px" }}>🏙️ CiviAI</h1>
          <h2 style={{ fontSize:"20px", color:"#111827", marginBottom:"8px" }}>Reset Password</h2>
          <p style={{ color:"#6b7280", fontSize:"14px" }}>Enter your new password below</p>
        </div>
        {!ready ? (
          <div style={{ textAlign:"center", padding:"2rem 0" }}>
            <div style={{ width:40, height:40, border:"4px solid #bbf7d0", borderTop:"4px solid #16a34a", borderRadius:"50%", animation:"spin 0.8s linear infinite", margin:"0 auto 16px" }} />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            <p style={{ color:"#6b7280", fontSize:"14px" }}>Verifying reset link...</p>
          </div>
        ) : (
          <form onSubmit={handleReset}>
            <div style={{ marginBottom:"16px" }}>
              <label style={{ display:"block", marginBottom:"6px", fontWeight:"500", fontSize:"14px" }}>New Password</label>
              <div style={{ position:"relative" }}>
                <input type={showPass ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Min 6 characters"
                  style={{ width:"100%", padding:"12px", paddingRight:"48px", borderRadius:"8px", border:"1px solid #d1d5db", fontSize:"16px", boxSizing:"border-box" }} />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  style={{ position:"absolute", right:"12px", top:"50%", transform:"translateY(-50%)", background:"none", border:"none", cursor:"pointer", fontSize:"18px", color:"#6b7280" }}>
                  {showPass ? "🙈" : "👁️"}
                </button>
              </div>
            </div>
            <div style={{ marginBottom:"24px" }}>
              <label style={{ display:"block", marginBottom:"6px", fontWeight:"500", fontSize:"14px" }}>Confirm Password</label>
              <div style={{ position:"relative" }}>
                <input type={showConfirm ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} required placeholder="Repeat new password"
                  style={{ width:"100%", padding:"12px", paddingRight:"48px", borderRadius:"8px", border:"1px solid #d1d5db", fontSize:"16px", boxSizing:"border-box" }} />
                <button type="button" onClick={() => setShowConfirm(!showConfirm)}
                  style={{ position:"absolute", right:"12px", top:"50%", transform:"translateY(-50%)", background:"none", border:"none", cursor:"pointer", fontSize:"18px", color:"#6b7280" }}>
                  {showConfirm ? "🙈" : "👁️"}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading}
              style={{ width:"100%", padding:"14px", backgroundColor:"#16a34a", color:"white", border:"none", borderRadius:"8px", fontSize:"16px", fontWeight:"600", cursor:"pointer", marginBottom:"16px" }}>
              {loading ? "Updating..." : "Update Password"}
            </button>
            <p style={{ textAlign:"center", color:"#6b7280", fontSize:"14px" }}>
              <a href="/auth/login" style={{ color:"#16a34a", fontWeight:"600" }}>Back to Login</a>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}