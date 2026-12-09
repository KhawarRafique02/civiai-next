import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import {
  Menu, X, Construction, Trash2, Lightbulb, Droplets, TriangleAlert, ClipboardList,
  Camera, FileText, CircleCheck, ScanSearch, MapPin, Activity, Map as MapIcon,
  LayoutDashboard, ShieldCheck, CloudUpload, Sparkles, ArrowRight, Users, ThumbsUp,
  Zap, RotateCcw, Waves,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import DetectionOverlay, { uniqueByCategory, colorFor } from "../components/DetectionOverlay";

const AI_URL = process.env.NEXT_PUBLIC_AI_URL || "http://localhost:5000";

const NAV = [["hero", "Home"], ["try", "Try the AI"], ["how", "How It Works"], ["features", "Features"], ["about", "About"]];

const FEATURES = [
  { icon: ScanSearch, title: "AI Auto-Detection", desc: "Upload a photo and our custom YOLO11 model classifies road damage, garbage and broken streetlights instantly." },
  { icon: MapPin, title: "GPS Location", desc: "Precise coordinates are captured automatically so authorities know exactly where to go." },
  { icon: ThumbsUp, title: "Vote, Don't Duplicate", desc: "Issue already reported nearby? Citizens vote on it instead, and the priority rises automatically." },
  { icon: MapIcon, title: "Live Priority Map", desc: "Every complaint appears on a city map, coloured by priority so urgent problems stand out." },
  { icon: LayoutDashboard, title: "Admin Dashboard", desc: "Filter by category, assign complaints to departments and update status in one place." },
  { icon: ShieldCheck, title: "Secure Access", desc: "Role-based authentication with separate portals for citizens and administrators." },
];

const STEPS = [
  { n: "01", icon: Camera, title: "Capture the Issue", desc: "Take a photo or upload one. The AI scans it and suggests the category." },
  { n: "02", icon: FileText, title: "Submit Your Report", desc: "Add details and GPS location. Done in under a minute." },
  { n: "03", icon: CircleCheck, title: "Track Resolution", desc: "Follow the status live as the right department reviews and resolves it." },
];

const CATS = [
  { icon: Construction, name: "Road Damage" }, { icon: Trash2, name: "Garbage" },
  { icon: Lightbulb, name: "Streetlight" }, { icon: Droplets, name: "Water Leakage" },
  { icon: Waves, name: "Sewer Block" }, { icon: TriangleAlert, name: "Illegal Dump" },
  { icon: ClipboardList, name: "Other" },
];

const DEPTS = ["WASA", "LESCO", "MCL", "Roads & Highways", "General Admin"];

/* ---------- helpers ---------- */
function useCountUp(target, active, ms = 1400) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!active || target == null) return;
    let raf, start;
    const tick = (t) => {
      if (!start) start = t;
      const p = Math.min((t - start) / ms, 1);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, ms]);
  return v;
}

function useReveal(deps = []) {
  useEffect(() => {
    const els = document.querySelectorAll(".rv");
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line
  }, deps);
}

function StatCard({ icon: Icon, value, label, active }) {
  const n = useCountUp(value, active);
  return (
    <div className="hcard stat-c rv">
      <div className="stat-ic"><Icon size={20} /></div>
      <div className="stat-v">{value == null ? "—" : n.toLocaleString()}</div>
      <div className="stat-l">{label}</div>
    </div>
  );
}

/* ---------- hero mockup: animated AI scan ---------- */
function ScanMockup() {
  return (
    <div className="mock">
      <div className="mock-bar">
        <span /><span /><span />
        <div className="mock-url">civiai · new report</div>
      </div>
      <div className="mock-body">
        <svg viewBox="0 0 400 260" className="mock-img" aria-label="Road with a pothole being scanned by AI">
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7dd3fc" /><stop offset="1" stopColor="#e0f2fe" />
            </linearGradient>
            <linearGradient id="road" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#64748b" /><stop offset="1" stopColor="#334155" />
            </linearGradient>
          </defs>
          <rect width="400" height="260" fill="url(#sky)" />
          <polygon points="0,110 400,110 400,260 0,260" fill="#86efac" opacity=".55" />
          <polygon points="150,110 250,110 400,260 0,260" fill="url(#road)" />
          <g stroke="#fde68a" strokeWidth="4" strokeDasharray="14 12" opacity=".9">
            <line x1="200" y1="112" x2="200" y2="260" />
          </g>
          <ellipse cx="236" cy="192" rx="44" ry="16" fill="#0f172a" />
          <ellipse cx="236" cy="190" rx="34" ry="10" fill="#1e293b" />
          <circle cx="80" cy="95" r="22" fill="#fff" opacity=".7" />
          <circle cx="105" cy="100" r="16" fill="#fff" opacity=".7" />
        </svg>
        <div className="scan-line" />
        <div className="det-box">
          <span className="det-tag">Road Damage · 92%</span>
        </div>
      </div>
      <div className="mock-foot">
        <Sparkles size={14} /> Category auto-filled by YOLO11
      </div>
    </div>
  );
}

/* ---------- Try the AI demo ---------- */
function TryAI() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [state, setState] = useState("idle"); // idle | loading | done | none | error
  const [result, setResult] = useState(null);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef(null);

  const pick = (f) => {
    if (!f || !f.type.startsWith("image/")) return;
    if (preview) URL.revokeObjectURL(preview);
    setFile(f); setPreview(URL.createObjectURL(f)); setState("idle"); setResult(null);
  };

  const reset = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null); setPreview(null); setState("idle"); setResult(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const run = async () => {
    if (!file) return;
    setState("loading");
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch(`${AI_URL}/detect`, { method: "POST", body: fd, headers: { "ngrok-skip-browser-warning": "true" } });
      if (!res.ok) throw new Error("bad status");
      const data = await res.json();
      if (!data.confidence) { setState("none"); return; }
      setResult(data); setState("done");
    } catch (e) {
      setState("error");
    }
  };

  const pct = result ? Math.round(result.confidence * 100) : 0;

  return (
    <div className="try-card rv">
      {!preview ? (
        <div
          className={"drop" + (drag ? " drag" : "")}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
        >
          <CloudUpload size={38} />
          <div className="drop-t">Drop a photo here, or click to choose</div>
          <div className="drop-s">Try a pothole, garbage pile or streetlight. No login needed.</div>
        </div>
      ) : (
        <div className="try-grid">
          <div className="try-img">
            <div className="try-stage">
              <DetectionOverlay src={preview} detections={state === "done" && result ? (result.detections || []) : []} maxHeight={340} alt="Your upload" />
            </div>
            {state === "loading" && <div className="scan-line" />}
          </div>
          <div className="try-side">
            {state === "idle" && (
              <>
                <p className="try-hint">Ready. Run the model on this image.</p>
                <button className="gbtn" onClick={run}><Zap size={16} /> Detect Issue</button>
              </>
            )}
            {state === "loading" && <p className="try-hint">Analyzing with YOLO11...</p>}
            {state === "done" && result && (
              <>
                <div className="res-label">{uniqueByCategory(result.detections || []).length > 1 ? "Issues detected" : "Detected"}</div>
                {(uniqueByCategory(result.detections || []).length ? uniqueByCategory(result.detections) : [{ category: result.category, label: result.label, confidence: result.confidence }]).map((d) => (
                  <div key={d.category} className="res-row">
                    <div className="res-name" style={{ color: colorFor(d.category) }}>{d.label}</div>
                    <div className="bar"><div className="bar-f" style={{ width: Math.round(d.confidence * 100) + "%", background: colorFor(d.category) }} /></div>
                    <div className="res-pct">{Math.round(d.confidence * 100)}% confidence</div>
                  </div>
                ))}
                {pct < 60 && <div className="res-warn">Low confidence. The AI is not sure, this may be wrong.</div>}
                <div className="res-note">AI can make mistakes. In the real app you always confirm the category yourself.</div>
              </>
            )}
            {state === "none" && <p className="try-hint">No civic issue detected in this photo. Try a clearer shot of the problem.</p>}
            {state === "error" && <p className="try-hint err">The AI server is offline right now. Please try again later.</p>}
            <button className="lbtn" onClick={reset}><RotateCcw size={14} /> Try another photo</button>
          </div>
        </div>
      )}
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

/* ---------- page ---------- */
export default function HomePage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [stats, setStats] = useState(null);
  const [statsActive, setStatsActive] = useState(false);
  const statsRef = useRef(null);

  useEffect(() => {
    const check = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data: u } = await supabase.from("users").select("role").eq("uid", session.user.id).single();
        router.push(u?.role === "admin" ? "/admin/dashboard" : "/citizen/dashboard");
        return;
      }
      setChecking(false);
    };
    check();
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (checking) return;
    supabase.rpc("get_public_stats").then(({ data, error }) => {
      if (!error && data) setStats(data);
    });
  }, [checking]);

  useEffect(() => {
    if (checking || !statsRef.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setStatsActive(true); }, { threshold: 0.3 });
    io.observe(statsRef.current);
    return () => io.disconnect();
  }, [checking]);

  useReveal([checking]);

  const go = (id) => { setMenuOpen(false); document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); };

  if (checking) return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "var(--bg-soft)" }}>
      <img src="/logo.png" alt="CiviAI" style={{ width: 160, marginBottom: 20 }} />
      <div style={{ width: 40, height: 40, border: "4px solid var(--primary-border)", borderTop: "4px solid var(--primary)", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <div className="lp">
      <Head>
        <title>CiviAI — Report City Problems, Get Real Solutions</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </Head>

      <style>{`
        .lp{font-family:'Inter','Segoe UI',system-ui,sans-serif;color:var(--text);overflow-x:hidden}
        .lp *{box-sizing:border-box}
        .lp h1,.lp h2,.lp h3,.lp p{margin:0}
        html{scroll-behavior:smooth}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:.4}}
        @keyframes floaty{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
        @keyframes drift{0%,100%{transform:translate(0,0)}50%{transform:translate(30px,-20px)}}
        @keyframes scan{0%{top:0}100%{top:100%}}
        @keyframes boxin{0%,30%{opacity:0;transform:scale(.9)}45%,92%{opacity:1;transform:scale(1)}100%{opacity:0}}
        .rv{opacity:0;transform:translateY(26px);transition:opacity .6s ease,transform .6s ease}
        .rv.in{opacity:1;transform:none}

        .gbtn{display:inline-flex;align-items:center;gap:8px;justify-content:center;background:#16a34a;color:#fff;border:none;padding:14px 30px;border-radius:12px;font-size:15px;font-weight:700;cursor:pointer;transition:all .2s;font-family:inherit}
        .gbtn:hover{background:#15803d;transform:translateY(-2px);box-shadow:0 8px 22px rgba(22,163,74,.38)}
        .obtn{display:inline-flex;align-items:center;gap:8px;justify-content:center;background:rgba(255,255,255,.06);color:#fff;border:1.5px solid rgba(255,255,255,.35);padding:14px 28px;border-radius:12px;font-size:15px;font-weight:600;cursor:pointer;transition:all .2s;font-family:inherit}
        .obtn:hover{border-color:#fff;background:rgba(255,255,255,.14)}
        .lbtn{display:inline-flex;align-items:center;gap:6px;background:none;border:none;color:var(--primary);font-weight:600;font-size:13px;cursor:pointer;padding:6px 0;font-family:inherit}
        .hcard{background:var(--card);border-radius:18px;padding:26px 22px;box-shadow:var(--shadow);border:1px solid var(--border);transition:transform .2s,box-shadow .2s,border-color .2s}
        .hcard:hover{transform:translateY(-4px);box-shadow:0 10px 30px rgba(0,0,0,.12);border-color:var(--primary-border)}
        .pill{display:inline-block;background:var(--primary-soft);color:var(--primary);border:1px solid var(--primary-border);padding:4px 16px;border-radius:99px;font-size:12px;font-weight:700;letter-spacing:.04em}
        .sec-h{text-align:center;margin-bottom:48px}
        .sec-h h2{font-size:2.2rem;font-weight:800;margin-top:14px;letter-spacing:-.6px}
        .sec-h p{color:var(--muted);margin:10px auto 0;font-size:15px;max-width:480px}
        .ic{width:46px;height:46px;border-radius:13px;background:var(--primary-soft);color:var(--primary);border:1px solid var(--primary-border);display:flex;align-items:center;justify-content:center;margin-bottom:14px}

        /* nav */
        .lnav{position:fixed;top:0;left:0;right:0;z-index:999;padding:0 6vw;transition:all .3s}
        .lnav.sc{background:var(--nav-bg);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 2px 18px rgba(0,0,0,.08)}
        .lnav-in{max-width:1200px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;height:66px}
        .brand-l{display:flex;align-items:center;gap:9px;cursor:pointer;font-size:21px;font-weight:800;letter-spacing:-.5px;color:#fff}
        .sc .brand-l{color:var(--primary)}
        .dnav{display:flex;align-items:center;gap:26px}
        .nl{background:none;border:none;cursor:pointer;font-size:14.5px;font-weight:500;color:rgba(255,255,255,.9);padding:4px 0;font-family:inherit;transition:color .2s}
        .sc .nl{color:var(--gray)}
        .nl:hover{color:#4ade80}
        .hmb{display:none;background:none;border:none;cursor:pointer;color:#fff;padding:4px}
        .sc .hmb{color:var(--primary)}
        .mmenu{background:var(--card);padding:10px 6vw 22px;box-shadow:0 10px 26px rgba(0,0,0,.12)}
        .mmenu button.ml{display:block;width:100%;text-align:left;background:none;border:none;padding:13px 0;font-size:16px;font-weight:500;color:var(--gray);cursor:pointer;border-bottom:1px solid var(--border);font-family:inherit}

        /* hero */
        .hero{position:relative;min-height:100vh;display:flex;align-items:center;background:linear-gradient(140deg,#052e16 0%,#14532d 50%,#166534 100%);padding:112px 6vw 80px;overflow:hidden}
        .blob{position:absolute;border-radius:50%;filter:blur(70px);pointer-events:none}
        .hero-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.04) 1px,transparent 1px);background-size:44px 44px;mask-image:radial-gradient(ellipse at 50% 40%,#000 30%,transparent 75%);-webkit-mask-image:radial-gradient(ellipse at 50% 40%,#000 30%,transparent 75%);pointer-events:none}
        .hero-in{position:relative;z-index:2;max-width:1200px;margin:0 auto;width:100%;display:grid;grid-template-columns:1.05fr .95fr;gap:48px;align-items:center}
        .badge-l{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);border-radius:99px;padding:6px 16px;margin-bottom:24px;backdrop-filter:blur(8px);color:rgba(255,255,255,.92);font-size:13px;font-weight:600}
        .dot{width:8px;height:8px;background:#4ade80;border-radius:50%;animation:blink 1.5s infinite}
        .h1{font-size:3.5rem;font-weight:900;color:#fff;line-height:1.08;letter-spacing:-1.5px;margin-bottom:20px!important}
        .grad{background:linear-gradient(90deg,#4ade80,#a3e635);-webkit-background-clip:text;background-clip:text;color:transparent}
        .hero-p{font-size:17px;color:rgba(255,255,255,.76);line-height:1.7;max-width:540px;margin-bottom:34px!important}
        .hbtns{display:flex;gap:14px;flex-wrap:wrap}
        .trust{display:flex;gap:22px;flex-wrap:wrap;margin-top:34px;color:rgba(255,255,255,.7);font-size:13px;font-weight:500}
        .trust span{display:inline-flex;align-items:center;gap:6px}

        /* mockup */
        .mock-wrap{position:relative;animation:floaty 6s ease-in-out infinite}
        .mock{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);border-radius:20px;padding:12px;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 30px 70px rgba(0,0,0,.35)}
        .mock-bar{display:flex;align-items:center;gap:6px;padding:4px 6px 10px}
        .mock-bar span{width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.35)}
        .mock-url{margin-left:10px;font-size:11px;color:rgba(255,255,255,.7);background:rgba(0,0,0,.2);padding:3px 12px;border-radius:99px}
        .mock-body{position:relative;border-radius:12px;overflow:hidden;line-height:0}
        .mock-img{width:100%;height:auto;display:block}
        .scan-line{position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,transparent,#4ade80,transparent);box-shadow:0 0 18px 4px rgba(74,222,128,.7);animation:scan 2.6s linear infinite}
        .det-box{position:absolute;left:44%;top:58%;width:30%;height:22%;border:2.5px solid #4ade80;border-radius:6px;box-shadow:0 0 14px rgba(74,222,128,.6);animation:boxin 5.2s ease-in-out infinite}
        .det-tag{position:absolute;left:-2px;top:-24px;background:#16a34a;color:#fff;font-size:11px;font-weight:700;padding:3px 9px;border-radius:6px;white-space:nowrap;line-height:1.4}
        .mock-foot{display:flex;align-items:center;gap:6px;color:rgba(255,255,255,.85);font-size:12px;font-weight:600;padding:10px 6px 2px}

        /* stats */
        .stats-sec{background:var(--bg-soft);padding:56px 6vw}
        .stats-g{max-width:1100px;margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
        .stat-c{text-align:center}
        .stat-ic{width:42px;height:42px;margin:0 auto 10px;border-radius:12px;background:var(--primary-soft);color:var(--primary);display:flex;align-items:center;justify-content:center}
        .stat-v{font-size:2.3rem;font-weight:900;color:var(--primary);letter-spacing:-1px}
        .stat-l{font-size:13.5px;font-weight:600;color:var(--muted);margin-top:4px}
        .live-tag{display:flex;align-items:center;justify-content:center;gap:8px;font-size:12px;font-weight:700;color:var(--muted);margin-bottom:22px;letter-spacing:.05em}

        /* try ai */
        .try-sec{background:var(--bg);padding:84px 6vw}
        .try-card{max-width:860px;margin:0 auto;background:var(--card);border:1px solid var(--border);border-radius:22px;padding:24px;box-shadow:var(--shadow)}
        .drop{border:2px dashed var(--primary-border);background:var(--primary-soft);border-radius:16px;padding:54px 20px;text-align:center;cursor:pointer;color:var(--primary);transition:all .2s}
        .drop:hover,.drop.drag{border-color:var(--primary);transform:scale(1.01)}
        .drop-t{font-size:17px;font-weight:700;color:var(--text);margin-top:12px}
        .drop-s{font-size:13.5px;color:var(--muted);margin-top:6px}
        .try-grid{display:grid;grid-template-columns:1.2fr 1fr;gap:24px;align-items:center}
        .try-img{position:relative;border-radius:14px;overflow:hidden;background:#000;line-height:0}
        .try-img .try-stage{display:flex;justify-content:center;padding:18px 8px 8px}
        .res-row{width:100%;display:flex;flex-direction:column;gap:6px}
        .try-side{display:flex;flex-direction:column;gap:12px;align-items:flex-start}
        .try-hint{color:var(--muted);font-size:14.5px;line-height:1.6}
        .try-hint.err{color:#dc2626}
        .res-label{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}
        .res-name{font-size:1.6rem;font-weight:800;color:var(--primary);letter-spacing:-.5px}
        .bar{width:100%;height:10px;background:var(--gray-soft);border-radius:99px;overflow:hidden}
        .bar-f{height:100%;background:linear-gradient(90deg,#16a34a,#4ade80);border-radius:99px;transition:width .8s ease}
        .res-pct{font-size:13px;font-weight:600;color:var(--muted)}
        .res-warn{font-size:13px;font-weight:700;color:var(--yellow);background:var(--yellow-soft);border:1px solid var(--yellow);padding:6px 10px;border-radius:8px}
        .res-note{font-size:12px;color:var(--muted);line-height:1.5}

        /* sections */
        .sec{padding:84px 6vw}
        .wrap{max-width:1100px;margin:0 auto}
        .steps-g{display:grid;grid-template-columns:repeat(3,1fr);gap:26px}
        .step{position:relative;text-align:center;background:var(--primary-soft)!important;border:1px solid var(--primary-border)!important}
        .step .num{position:absolute;top:-14px;left:50%;transform:translateX(-50%);background:#16a34a;color:#fff;font-size:12px;font-weight:800;padding:3px 14px;border-radius:99px}
        .step .ic{margin:8px auto 14px;background:var(--card)}
        .step h3,.feat h3{font-size:17px;font-weight:700;margin-bottom:8px}
        .step p,.feat p{color:var(--muted);font-size:14px;line-height:1.65}
        .cats-sec{background:#052e16;padding:68px 6vw}
        .cats-g{display:grid;grid-template-columns:repeat(7,1fr);gap:10px}
        .cat{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:18px 8px;text-align:center;color:#fff;transition:all .2s}
        .cat:hover{background:rgba(255,255,255,.15);transform:translateY(-3px)}
        .cat svg{color:#4ade80;margin-bottom:8px}
        .cat div{font-size:12px;font-weight:600;line-height:1.3}
        .feat-g{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
        .route{background:var(--bg-soft);padding:34px 6vw;text-align:center}
        .route-t{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.1em;margin-bottom:14px}
        .route-l{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
        .route-l span{background:var(--card);border:1px solid var(--border);color:var(--text);padding:8px 18px;border-radius:99px;font-size:13.5px;font-weight:700}
        .cta{background:linear-gradient(140deg,#14532d,#166534);padding:84px 6vw;text-align:center}
        .about-b{background:var(--primary-soft);border:1px solid var(--primary-border);border-radius:12px;padding:13px 20px;min-width:150px}
        .tech{background:var(--gray-soft);color:var(--gray);padding:6px 14px;border-radius:99px;font-size:13px;font-weight:600}
        .foot{background:#052e16;padding:48px 6vw 26px}
        .foot-g{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:32px;margin-bottom:36px}
        .fl{display:block;background:none;border:none;color:rgba(255,255,255,.55);font-size:14px;cursor:pointer;padding:4px 0;text-align:left;font-family:inherit;transition:color .2s}
        .fl:hover{color:#fff}
        .fh{color:rgba(255,255,255,.35);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;margin-bottom:13px}

        ::-webkit-scrollbar{width:6px}
        ::-webkit-scrollbar-thumb{background:#16a34a;border-radius:99px}

        @media(max-width:960px){
          .hero-in{grid-template-columns:1fr;gap:40px}
          .mock-wrap{max-width:520px;margin:0 auto;width:100%}
          .stats-g{grid-template-columns:1fr 1fr}
          .feat-g{grid-template-columns:1fr 1fr}
          .steps-g{grid-template-columns:1fr}
          .cats-g{grid-template-columns:repeat(4,1fr)}
          .foot-g{grid-template-columns:1fr 1fr}
          .try-grid{grid-template-columns:1fr}
        }
        @media(max-width:640px){
          .dnav{display:none}
          .hmb{display:block}
          .h1{font-size:2.2rem}
          .hero-p{font-size:15px}
          .hbtns{flex-direction:column}
          .feat-g{grid-template-columns:1fr}
          .cats-g{grid-template-columns:repeat(2,1fr)}
          .foot-g{grid-template-columns:1fr}
          .sec-h h2{font-size:1.8rem}
          .stats-g{gap:10px}
        }
        @media(prefers-reduced-motion:reduce){
          .mock-wrap,.scan-line,.det-box,.dot{animation:none}
          .rv{opacity:1;transform:none;transition:none}
        }
      `}</style>

      {/* NAVBAR */}
      <nav className={"lnav" + (scrolled ? " sc" : "")}>
        <div className="lnav-in">
          <div className="brand-l" onClick={() => go("hero")}><MapPin size={24} /> CiviAI</div>
          <div className="dnav">
            {NAV.map(([id, l]) => <button key={id} className="nl" onClick={() => go(id)}>{l}</button>)}
            <button className="gbtn" onClick={() => router.push("/auth/login")} style={{ padding: "9px 22px", fontSize: 14, borderRadius: 99 }}>Login</button>
          </div>
          <button className="hmb" aria-label="Menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={26} /> : <Menu size={26} />}</button>
        </div>
        {menuOpen && (
          <div className="mmenu">
            {NAV.map(([id, l]) => <button key={id} className="ml" onClick={() => go(id)}>{l}</button>)}
            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button className="gbtn" onClick={() => router.push("/auth/login")} style={{ flex: 1 }}>Login</button>
              <button onClick={() => router.push("/auth/signup")} style={{ flex: 1, background: "var(--primary-soft)", color: "var(--primary)", border: "2px solid var(--primary)", padding: 14, borderRadius: 12, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>Sign Up</button>
            </div>
          </div>
        )}
      </nav>

      {/* HERO */}
      <section id="hero" className="hero">
        <div className="blob" style={{ width: 420, height: 420, background: "rgba(74,222,128,.22)", left: "-6%", top: "8%", animation: "drift 14s ease-in-out infinite" }} />
        <div className="blob" style={{ width: 360, height: 360, background: "rgba(163,230,53,.14)", right: "-4%", bottom: "4%", animation: "drift 18s ease-in-out infinite reverse" }} />
        <div className="hero-grid" />
        <div className="hero-in">
          <div>
            <div className="badge-l"><span className="dot" /> AI-Powered Civic Complaint System · Pakistan</div>
            <h1 className="h1">Report City Problems.<br /><span className="grad">Get Real Solutions.</span></h1>
            <p className="hero-p">Snap a photo and our custom YOLO11 model detects the issue, tags the location and routes it to the right department. Neighbours vote, the worst problems rise to the top.</p>
            <div className="hbtns">
              <button className="gbtn" onClick={() => router.push("/auth/signup")} style={{ fontSize: 16, padding: "15px 34px", boxShadow: "0 6px 26px rgba(22,163,74,.45)" }}>Report an Issue Free <ArrowRight size={18} /></button>
              <button className="obtn" onClick={() => go("try")}><Sparkles size={16} /> Try the AI</button>
            </div>
            <div className="trust">
              <span><ScanSearch size={15} /> Custom YOLO11 AI</span>
              <span><MapPin size={15} /> GPS tagged</span>
              <span><Activity size={15} /> Live tracking</span>
            </div>
          </div>
          <div className="mock-wrap"><ScanMockup /></div>
        </div>
      </section>

      {/* LIVE STATS */}
      <section className="stats-sec" ref={statsRef}>
        <div className="live-tag"><span className="dot" /> LIVE FROM THE PLATFORM</div>
        <div className="stats-g">
          <StatCard icon={ClipboardList} value={stats ? Number(stats.total) : null} label="Complaints reported" active={statsActive} />
          <StatCard icon={CircleCheck} value={stats ? Number(stats.resolved) : null} label="Issues resolved" active={statsActive} />
          <StatCard icon={ThumbsUp} value={stats ? Number(stats.votes) : null} label="Community votes" active={statsActive} />
          <StatCard icon={Users} value={stats ? Number(stats.citizens) : null} label="Registered citizens" active={statsActive} />
        </div>
      </section>

      {/* TRY THE AI */}
      <section id="try" className="try-sec">
        <div className="wrap">
          <div className="sec-h rv">
            <span className="pill">LIVE DEMO</span>
            <h2>Try the AI yourself</h2>
            <p>Upload a photo of a civic problem and see what our model detects, right now.</p>
          </div>
          <TryAI />
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="sec" style={{ background: "var(--card)" }}>
        <div className="wrap">
          <div className="sec-h rv">
            <span className="pill">SIMPLE PROCESS</span>
            <h2>How CiviAI Works</h2>
            <p>Three easy steps to report and resolve your civic issue</p>
          </div>
          <div className="steps-g">
            {STEPS.map((s, i) => (
              <div key={i} className="hcard step rv" style={{ transitionDelay: i * 0.1 + "s" }}>
                <div className="num">{s.n}</div>
                <div className="ic"><s.icon size={22} /></div>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="cats-sec">
        <div className="wrap">
          <div className="sec-h rv" style={{ marginBottom: 34 }}>
            <span className="pill" style={{ background: "rgba(255,255,255,.1)", color: "#4ade80", borderColor: "transparent" }}>7 CATEGORIES</span>
            <h2 style={{ color: "#fff" }}>What Can You Report?</h2>
            <p style={{ color: "rgba(255,255,255,.55)" }}>Each issue is classified from your photo automatically</p>
          </div>
          <div className="cats-g">
            {CATS.map((c, i) => (
              <div key={i} className="cat rv" style={{ transitionDelay: i * 0.05 + "s" }}>
                <c.icon size={28} />
                <div>{c.name}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ROUTED TO */}
      <section className="route">
        <div className="route-t">Complaints are routed to the right department</div>
        <div className="route-l">{DEPTS.map((d) => <span key={d}>{d}</span>)}</div>
      </section>

      {/* FEATURES */}
      <section id="features" className="sec" style={{ background: "var(--bg)" }}>
        <div className="wrap">
          <div className="sec-h rv">
            <span className="pill">FEATURES</span>
            <h2>Everything You Need</h2>
            <p>Built for Pakistani citizens and municipal authorities</p>
          </div>
          <div className="feat-g">
            {FEATURES.map((f, i) => (
              <div key={i} className="hcard feat rv" style={{ transitionDelay: (i % 3) * 0.08 + "s" }}>
                <div className="ic"><f.icon size={22} /></div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="impact" className="cta">
        <div className="rv" style={{ maxWidth: 640, margin: "0 auto" }}>
          <span className="pill" style={{ background: "rgba(255,255,255,.1)", color: "#4ade80", borderColor: "transparent" }}>TAKE ACTION</span>
          <h2 style={{ fontSize: "2.3rem", fontWeight: 800, color: "#fff", marginTop: 16, lineHeight: 1.2, letterSpacing: "-.6px" }}>
            Your City. Your Voice.<br /><span className="grad">Your Responsibility.</span>
          </h2>
          <p style={{ color: "rgba(255,255,255,.72)", fontSize: 16, lineHeight: 1.7, margin: "16px 0 34px" }}>
            Join CiviAI today. Report civic issues, track their resolution, and help build a smarter, cleaner Pakistan, one complaint at a time.
          </p>
          <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
            <button onClick={() => router.push("/auth/signup")} style={{ background: "#fff", color: "#16a34a", border: "none", padding: "15px 34px", borderRadius: 12, fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>Register as Citizen</button>
            <button className="obtn" onClick={() => router.push("/auth/login")}>Login</button>
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="sec" style={{ background: "var(--card)" }}>
        <div className="rv" style={{ maxWidth: 840, margin: "0 auto", textAlign: "center" }}>
          <span className="pill">ABOUT THE PROJECT</span>
          <h2 style={{ fontSize: "2rem", fontWeight: 800, marginTop: 14, letterSpacing: "-.5px" }}>Built at The Superior University</h2>
          <p style={{ color: "var(--muted)", fontSize: 15, lineHeight: 1.8, maxWidth: 620, margin: "16px auto 0" }}>
            CiviAI is a Final Year Project developed by BSSE students at The Superior University Lahore (2026–2027). It addresses the gap in civic infrastructure management in Pakistani cities through AI-powered, transparent complaint handling.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 34, flexWrap: "wrap" }}>
            {[{ l: "Project ID", v: "BSSE-FYP-F26-024" }, { l: "Supervisor", v: "Mr. Umer Khalil" }, { l: "University", v: "Superior University" }, { l: "Program", v: "BSSE 2026–2027" }].map((b, i) => (
              <div key={i} className="about-b">
                <div style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".05em" }}>{b.l}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--primary)", marginTop: 4 }}>{b.v}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 38 }}>
            <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 12 }}>Built With</div>
            <div style={{ display: "flex", gap: 9, justifyContent: "center", flexWrap: "wrap" }}>
              {["Next.js 16", "Supabase", "PostgreSQL", "Python Flask", "YOLO11 (Ultralytics)", "Leaflet.js", "Vercel"].map((t) => <span key={t} className="tech">{t}</span>)}
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="foot">
        <div className="wrap">
          <div className="foot-g">
            <div>
              <img src="/logo.png" alt="CiviAI" style={{ height: 42, marginBottom: 14, objectFit: "contain" }} />
              <p style={{ color: "rgba(255,255,255,.5)", fontSize: 14, lineHeight: 1.7, maxWidth: 240 }}>Smart City. Smarter Citizens. AI-powered civic complaint management for Pakistan.</p>
            </div>
            <div>
              <div className="fh">Navigate</div>
              {NAV.map(([id, l]) => <button key={id} className="fl" onClick={() => go(id)}>{l}</button>)}
            </div>
            <div>
              <div className="fh">Access</div>
              {[["Citizen Login", "/auth/login"], ["Register", "/auth/signup"]].map(([l, p]) => <button key={l} className="fl" onClick={() => router.push(p)}>{l}</button>)}
            </div>
            <div>
              <div className="fh">Project</div>
              <p style={{ color: "rgba(255,255,255,.5)", fontSize: 13, lineHeight: 1.8 }}>FYP: BSSE-FYP-F26-024<br />The Superior University<br />Lahore, Pakistan<br />Session 2026–2027</p>
            </div>
          </div>
          <div style={{ borderTop: "1px solid rgba(255,255,255,.08)", paddingTop: 20, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <span style={{ color: "rgba(255,255,255,.32)", fontSize: 13 }}>© 2026 CiviAI · The Superior University Lahore</span>
            <span style={{ color: "rgba(255,255,255,.32)", fontSize: 13 }}>Supervised by Mr. Umer Khalil</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
