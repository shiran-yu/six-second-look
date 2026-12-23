import { useEffect, useState } from "react";
import { ANSWER_WINDOW_MS } from "../pages/serverSteps.ts";
import type { LookState } from "../pages/serverSteps.ts";

/** The time now, looked at again when nobody can answer this look any more. */
export function useTimeAfter(look: LookState | null): number {
  const [now, setNow] = useState(() => Date.now());
  const endsAt = look?.state === "closed" && look.closesAt !== null ? look.closesAt + ANSWER_WINDOW_MS : null;

  useEffect(() => {
    if (endsAt === null) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, endsAt - Date.now()) + 1000);
    return () => clearTimeout(timer);
  }, [endsAt]);

  return now;
}
