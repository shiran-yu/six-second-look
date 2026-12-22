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

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack);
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
