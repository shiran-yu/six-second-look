import type { CSSProperties } from "react";
import type { MarkProps } from "./index.ts";

export function Mark({ tone, strength = 1, children }: MarkProps) {
  if (tone === "decoy") return <span className="mark mark--decoy">{children}</span>;

  const share = Math.min(1, Math.max(0, strength));
  return (
    <mark className="mark mark--remembered" style={{ "--strength": share } as CSSProperties}>
      {children}
    </mark>
  );
}
