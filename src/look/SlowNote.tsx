import { useEffect, useState } from "react";
import type { ReactNode } from "react";

/** Text that appears only when a wait has gone on for a while. */
export function SlowNote({ children }: { children: ReactNode }) {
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
