import type { CSSProperties } from "react";
import type { MarkProps } from "./index.ts";

export function Mark({ tone, strength = 1, children }: MarkProps) {
  if (tone === "decoy") return <span className="mark mark--decoy">{children}</span>;
  if (tone === "sample") return <mark className="mark mark--sample">{children}</mark>;
  if (tone === "untested") return <mark className="mark mark--untested">{children}</mark>;

  const share = Math.min(1, Math.max(0, strength));
  return (
    <mark className="mark mark--remembered" style={{ "--strength": share } as CSSProperties}>
      {children}
    </mark>
  );
}
