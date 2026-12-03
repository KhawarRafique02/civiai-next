import { useState } from "react";
import { useRouter } from "next/router";
import { supabase } from "../../lib/supabase";
import toast, { Toaster } from "react-hot-toast";
import { toastOptions } from "@/lib/constants";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const handleSignup = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      await supabase.from("users").insert({ uid: data.user.id, name, email, role: "citizen" });
      toast.success("Account created!");
      router.push("/citizen/dashboard");
    } catch (error) { toast.error(error.message); }
    setLoading(false);
  };

  return (
    <div className="auth-wrap">
      <Toaster position="top-right" toastOptions={toastOptions} />
      <button type="button" onClick={() => router.push("/")} className="back-home">← Back to home</button>
      <div className="auth-card">
        <h1 className="brand" onClick={() => router.push("/")} title="Back to home" style={{ fontSize: "28px", marginBottom: "4px", cursor: "pointer" }}>🏙️ CiviAI</h1>
        <p className="muted" style={{ marginBottom: "24px", fontSize: "14px" }}>Create your account</p>
        <form onSubmit={handleSignup}>
          <div style={{ marginBottom: "16px" }}>
            <label className="field-label">Full Name</label>
            <input className="field" type="text" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Ali Hassan" />
          </div>
          <div style={{ marginBottom: "16px" }}>
            <label className="field-label">Email</label>
            <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
          </div>
          <div style={{ marginBottom: "24px" }}>
            <label className="field-label">Password</label>
            <div className="pw-wrap">
              <input className="field" style={{ paddingRight: "48px" }} type={showPass ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" />
              <button type="button" className="pw-toggle" aria-label="Show or hide password" onClick={() => setShowPass(!showPass)}>
                {showPass ? "🙈" : "👁️"}
              </button>
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary btn-block">
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>
        <p className="muted" style={{ textAlign: "center", marginTop: "16px", fontSize: "14px" }}>
          Already have an account?{" "}
          <a href="/auth/login" className="link">Login</a>
        </p>
      </div>
    </div>
  );
}
