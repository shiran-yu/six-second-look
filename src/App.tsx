import { lazy, Suspense } from "react";
import { Router } from "./router.tsx";
import type { Route } from "./router.tsx";
import { NotFound } from "./ui/NotFound.tsx";
import { productName } from "./ui/Page.tsx";
import { Skeleton } from "./ui/index.ts";

const Results = lazy(() => import("./pages/Results.tsx"));

const routes: Route[] = [
  { path: "/", page: lazy(() => import("./pages/Landing.tsx")) },
  { path: "/look/:slug", page: lazy(() => import("./pages/Look.tsx")) },
  { path: "/both", page: lazy(() => import("./pages/BothSides.tsx")) },
  // The host's key rides in the hash too. The short address is for everyone else.
  { path: "/room", page: lazy(() => import("./pages/Room.tsx")) },
  { path: "/r/:code", page: lazy(() => import("./pages/Seat.tsx")) },
  { path: "/new", page: lazy(() => import("./pages/New.tsx")) },
  // The owner key rides in the hash, which a browser never puts in a request address.
  { path: "/results", page: Results },
  { path: "/results/demo/:slug", page: Results },
  { path: "/before-and-after", page: lazy(() => import("./pages/BeforeAndAfter.tsx")) },
  { path: "/judges", page: lazy(() => import("./pages/Judges.tsx")) },
  { path: "/how", page: lazy(() => import("./pages/How.tsx")) },
];

// Not a Page: a Page takes focus when it appears, and this frame is gone a moment later.
function PageLoading() {
  return (
    <div className="page">
      <header className="page__header">
        <span className="wordmark">{productName}</span>
      </header>
      <main className="page__main">
        <Skeleton />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Router routes={routes} notFound={NotFound} />
    </Suspense>
  );
}
