import { useEffect, useRef } from "react";
import { Link, isFramed } from "../router.tsx";
import type { PageProps } from "./index.ts";

export const productName = "Six Second Look";

// The first page leaves focus alone. Later pages take it, so a route change is heard.
let aPageHasShown = false;

export function Page({ title, width = "text", minimal = false, tagline, children }: PageProps) {
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = title === undefined ? productName : `${title} · ${productName}`;
  }, [title]);

  useEffect(() => {
    // A frame that loads must not take focus from the page around it.
    const mayTakeFocus = !isFramed || document.hasFocus();
    if (aPageHasShown && mayTakeFocus) main.current?.focus({ preventScroll: true });
    aPageHasShown = true;
  }, []);

  return (
    <div className={`page page--${width}${minimal ? " page--minimal" : ""}`}>
      {!isFramed && (
        <header className="page__header">
          <Link to="/" className="wordmark">
            {productName}
          </Link>
          {tagline !== undefined && (
            <>
              <p className="page__tagline">{tagline}</p>
              <Link to="/judges" className="page__judges">
                For judges
              </Link>
            </>
          )}
        </header>
      )}
      <main ref={main} className="page__main" tabIndex={-1}>
        {children}
      </main>
      {!minimal && !isFramed && (
        <footer className="page__footer cluster">
          <Link to="/how">How it works</Link>
          <Link to="/judges">For judges</Link>
        </footer>
      )}
    </div>
  );
}
