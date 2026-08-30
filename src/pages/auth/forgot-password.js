import { useState } from "react";
import { useRouter } from "next/router";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";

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
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", backgroundColor:"#f0fdf4", padding:"1rem" }}>
      <Toaster position="top-right" />
      <div style={{ background:"white", padding:"2rem", borderRadius:"16px", boxShadow:"0 4px 20px rgba(0,0,0,0.1)", width:"100%", maxWidth:"400px" }}>
        
        <div style={{ textAlign:"center", marginBottom:"24px" }}>
          <h1 style={{ color:"#16a34a", fontSize:"28px", marginBottom:"4px" }}>🏙️ CiviAI</h1>
          <h2 style={{ fontSize:"20px", color:"#111827", marginBottom:"8px" }}>Forgot Password?</h2>
          <p style={{ color:"#6b7280", fontSize:"14px" }}>Enter your email and we'll send you a reset link</p>
        </div>

        {sent ? (
          <div style={{ textAlign:"center" }}>
            <div style={{ fontSize:"48px", marginBottom:"16px" }}>📧</div>
            <h3 style={{ color:"#16a34a", marginBottom:"8px" }}>Email Sent!</h3>
            <p style={{ color:"#6b7280", fontSize:"14px", marginBottom:"24px" }}>
              Check your inbox for the password reset link. It may take a few minutes.
            </p>
            <button
              onClick={() => router.push("/auth/login")}
              style={{ width:"100%", padding:"12px", backgroundColor:"#16a34a", color:"white", border:"none", borderRadius:"8px", fontSize:"15px", fontWeight:"600", cursor:"pointer" }}>
              Back to Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom:"16px" }}>
              <label style={{ display:"block", marginBottom:"6px", fontWeight:"500", fontSize:"14px" }}>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                style={{ width:"100%", padding:"12px", borderRadius:"8px", border:"1px solid #d1d5db", fontSize:"16px", boxSizing:"border-box" }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{ width:"100%", padding:"14px", backgroundColor:"#16a34a", color:"white", border:"none", borderRadius:"8px", fontSize:"16px", fontWeight:"600", cursor:"pointer", marginBottom:"16px" }}>
              {loading ? "Sending..." : "Send Reset Link"}
            </button>

            <p style={{ textAlign:"center", color:"#6b7280", fontSize:"14px" }}>
              Remember your password?{" "}
              <a href="/auth/login" style={{ color:"#16a34a", fontWeight:"600" }}>Login</a>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}