import { Html, Head, Main, NextScript } from "next/document";

// Runs before React so the page never flashes the wrong theme.
// Uses the saved choice, otherwise follows the device setting.
const themeScript = `
(function () {
  try {
    var t = localStorage.getItem("civiai-theme");
    if (!t) {
      t = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", t);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();
`;

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
