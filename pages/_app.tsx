import type { AppProps } from "next/app";
import Nav from "@/components/Nav";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <style>{`
        *:focus-visible {
          outline: 3px solid #2563eb;
          outline-offset: 2px;
          border-radius: 4px;
        }
        body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial; }
        a:hover { opacity: 0.85; }
        .skip-nav {
          position: absolute;
          top: -100%;
          left: 0;
          background: #1d4ed8;
          color: #fff;
          padding: 10px 16px;
          font-size: 14px;
          font-weight: 600;
          z-index: 9999;
          border-radius: 0 0 8px 0;
          text-decoration: none;
        }
        .skip-nav:focus { top: 0; }
      `}</style>
      <a href="#main-content" className="skip-nav">
        Skip to main content
      </a>
      <Nav />
      <Component {...pageProps} />
    </>
  );
}
