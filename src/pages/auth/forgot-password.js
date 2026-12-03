import { useState } from "react";
import { useRouter } from "next/router";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";
import { toastOptions } from "@/lib/constants";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (error) throw error;
      setSent(true);
      toast.success("Reset link sent! Check your email.");
    } catch (error) {
      toast.error(error.message);
    }
    setLoading(false);
  };

  return (
    <div className="auth-wrap">
      <Toaster position="top-right" toastOptions={toastOptions} />
      <button type="button" onClick={() => router.push("/")} className="back-home">← Back to home</button>
      <div className="auth-card">
        <div style={{ textAlign: "center", marginBottom: "24px" }}>
          <h1 className="brand" onClick={() => router.push("/")} title="Back to home" style={{ fontSize: "28px", marginBottom: "4px", cursor: "pointer" }}>🏙️ CiviAI</h1>
          <h2 style={{ fontSize: "20px", color: "var(--text)", marginBottom: "8px" }}>Forgot Password?</h2>
          <p className="muted" style={{ fontSize: "14px" }}>Enter your email and we'll send you a reset link</p>
        </div>

        {sent ? (
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "48px", marginBottom: "16px" }}>📧</div>
            <h3 style={{ color: "var(--primary)", marginBottom: "8px" }}>Email Sent!</h3>
            <p className="muted" style={{ fontSize: "14px", marginBottom: "24px" }}>
              Check your inbox for the password reset link. It may take a few minutes.
            </p>
            <button onClick={() => router.push("/auth/login")} className="btn btn-primary btn-block">
              Back to Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: "16px" }}>
              <label className="field-label">Email Address</label>
              <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
            </div>
            <button type="submit" disabled={loading} className="btn btn-primary btn-block" style={{ marginBottom: "16px" }}>
              {loading ? "Sending..." : "Send Reset Link"}
            </button>
            <p className="muted" style={{ textAlign: "center", fontSize: "14px" }}>
              Remember your password?{" "}
              <a href="/auth/login" className="link">Login</a>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
