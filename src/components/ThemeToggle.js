import { useEffect, useState } from "react";

// Small button that switches between light and dark theme.
export default function ThemeToggle() {
  const [theme, setTheme] = useState(null);

  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") || "light");
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("civiai-theme", next);
    } catch (e) {}
    setTheme(next);
  };

  return (
    <button
      type="button"
      className="btn"
      onClick={toggle}
      aria-label="Toggle dark mode"
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {theme === null ? "🌓" : theme === "dark" ? "☀️" : "🌙"}
    </button>
  );
}
