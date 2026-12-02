import "@/styles/globals.css";
import ThemeToggle from "@/components/ThemeToggle";

export default function App({ Component, pageProps }) {
  return (
    <>
      <Component {...pageProps} />
      {/* One theme button for the whole system, shown on every page */}
      <div className="theme-fab">
        <ThemeToggle />
      </div>
    </>
  );
}
