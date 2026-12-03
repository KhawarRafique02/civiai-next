import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";
import { toastOptions } from "@/lib/constants";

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
    <div className="auth-wrap">
      <Toaster position="top-right" toastOptions={toastOptions} />
      <button type="button" onClick={() => router.push("/")} className="back-home">← Back to home</button>
      <div className="auth-card">
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <h1 className="brand" onClick={() => router.push("/")} title="Back to home" style={{ fontSize: "28px", marginBottom: "4px", cursor: "pointer" }}>🏙️ CiviAI</h1>
          <h2 style={{ fontSize: "20px", color: "var(--text)", marginBottom: "8px" }}>Reset Password</h2>
          <p className="muted" style={{ fontSize: "14px" }}>Enter your new password below</p>
        </div>
        {!ready ? (
          <div style={{ textAlign: "center", padding: "2rem 0" }}>
            <div style={{ width: 40, height: 40, border: "4px solid var(--primary-border)", borderTop: "4px solid var(--primary)", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 16px" }} />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            <p className="muted" style={{ fontSize: "14px" }}>Verifying reset link...</p>
          </div>
        ) : (
          <form onSubmit={handleReset}>
            <div style={{ marginBottom: "16px" }}>
              <label className="field-label">New Password</label>
              <div className="pw-wrap">
                <input className="field" style={{ paddingRight: "48px" }} type={showPass ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Min 6 characters" />
                <button type="button" className="pw-toggle" aria-label="Show or hide password" onClick={() => setShowPass(!showPass)}>
                  {showPass ? "🙈" : "👁️"}
                </button>
              </div>
            </div>
            <div style={{ marginBottom: "24px" }}>
              <label className="field-label">Confirm Password</label>
              <div className="pw-wrap">
                <input className="field" style={{ paddingRight: "48px" }} type={showConfirm ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} required placeholder="Repeat new password" />
                <button type="button" className="pw-toggle" aria-label="Show or hide password" onClick={() => setShowConfirm(!showConfirm)}>
                  {showConfirm ? "🙈" : "👁️"}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn btn-primary btn-block" style={{ marginBottom: "16px" }}>
              {loading ? "Updating..." : "Update Password"}
            </button>
            <p style={{ textAlign: "center", fontSize: "14px" }}>
              <a href="/auth/login" className="link">Back to Login</a>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
