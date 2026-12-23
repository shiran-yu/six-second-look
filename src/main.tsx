import { Component, StrictMode } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import App from "./App.tsx";
import { Button } from "./ui/index.ts";
import "./styles/index.css";

function Failure() {
  return (
    <div className="page">
      <main className="page__main stack">
        <h1>Something went wrong.</h1>
        <p>Reload the page to try again.</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </main>
    </div>
  );
}

// After a new deployment, a tab that was open asks for page files that are gone. Vite tells us here.
let isPageFileMissing = false;
window.addEventListener("vite:preloadError", () => {
  isPageFileMissing = true;
});

const LAST_RELOAD = "six-second-look:last-reload";
const RELOAD_PAUSE_MS = 10_000;

/** False soon after the last automatic reload, or when that cannot be known, so it cannot loop. */
function mayReload(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(LAST_RELOAD));
    if (Date.now() - last <= RELOAD_PAUSE_MS) return false;
    window.sessionStorage.setItem(LAST_RELOAD, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack);
    if (isPageFileMissing && mayReload()) window.location.reload();
  }

  render(): ReactNode {
    return this.state.failed ? <Failure /> : this.props.children;
  }
}

const rootElement = document.getElementById("root");
if (rootElement === null) throw new Error("index.html has no #root element");
const root = createRoot(rootElement);

const convexUrl = import.meta.env.VITE_CONVEX_URL;
if (convexUrl === undefined) {
  console.error("VITE_CONVEX_URL is not set, so the app cannot reach its backend.");
  root.render(<Failure />);
} else {
  const convex = new ConvexReactClient(convexUrl);
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <ConvexProvider client={convex}>
          <App />
        </ConvexProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
}
