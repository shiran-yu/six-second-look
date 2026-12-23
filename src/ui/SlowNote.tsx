import { useEffect, useState } from "react";
import type { ReactNode } from "react";

// Offline, a Convex call waits for the connection and is then sent.
const STILL_WAITING =
  "This is taking longer than usual. Keep this tab open. If you are offline, it goes on when the connection is back.";

/** Text that appears only when a wait has gone on for a while. */
export function SlowNote({ children = STILL_WAITING }: { children?: ReactNode }) {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <p role="status" className="muted">
      {isSlow && children}
    </p>
  );
}
