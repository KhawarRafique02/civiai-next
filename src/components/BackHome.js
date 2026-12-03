import { useRouter } from "next/router";
import { ArrowLeft } from "lucide-react";

export default function BackHome() {
  const router = useRouter();
  return (
    <>
      <button type="button" className="bh-btn" onClick={() => router.push("/")} aria-label="Back to home">
        <span className="bh-ic"><ArrowLeft size={16} strokeWidth={2.5} /></span>
        <span className="bh-tx">Back to home</span>
      </button>
      <style>{`
        .bh-btn{position:fixed;top:20px;left:20px;z-index:50;display:inline-flex;align-items:center;gap:10px;
          padding:5px 18px 5px 5px;border-radius:999px;cursor:pointer;font-family:inherit;
          background:var(--card);color:var(--text);border:1px solid var(--border);
          backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
          box-shadow:0 4px 18px rgba(0,0,0,.18);transition:all .25s ease}
        .bh-ic{width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#16a34a,#4ade80);
          color:#fff;display:flex;align-items:center;justify-content:center;transition:transform .25s ease}
        .bh-tx{font-size:13.5px;font-weight:700;letter-spacing:.01em}
        .bh-btn:hover{border-color:#16a34a;transform:translateY(-2px);box-shadow:0 8px 26px rgba(22,163,74,.35)}
        .bh-btn:hover .bh-ic{transform:translateX(-3px)}
        .bh-btn:active{transform:scale(.97)}
        @media(max-width:480px){.bh-tx{display:none}.bh-btn{padding:5px}}
      `}</style>
    </>
  );
}
