import type { ReactNode } from "react";
import { Button, Notice, StopwatchRing } from "../ui/index.ts";

export interface CoverProps {
  eyebrow?: string;
  /** What the visitor gets out of it, above the headline. */
  purpose?: string;
  /** One line under the button. */
  note: string;
  problem: string | null;
  onStart: () => void;
  /** What lies on the desk below the paper. */
  children?: ReactNode;
}

/** The blank paper before the look. The resume appears on the same spot. */
export function Cover({ eyebrow, purpose, note, problem, onStart, children }: CoverProps) {
  return (
    <div className="stack">
      {problem !== null && <Notice tone="problem">{problem}</Notice>}
      <div className="look-paper on-paper">
        <div className="look-cover">
          <StopwatchRing deadline={null} size="small" />
          <div className="stack stack--tight">
            {eyebrow !== undefined && <p className="eyebrow">{eyebrow}</p>}
            {purpose !== undefined && <p>{purpose}</p>}
            <h1 className="look-cover__line">
              You are the recruiter. <span>You have six seconds.</span>
            </h1>
          </div>
          <div className="stack stack--tight">
            <p className="look-cover__note look-cover__turn">
              Turn your phone sideways first. The page is larger that way. Unlock rotation if it
              does not turn.
            </p>
            <p className="visually-hidden">
              The resume is a picture, so a screen reader cannot read it, and the questions cannot be
              answered without seeing it.
            </p>
            <Button size="large" onClick={onStart}>
              Show me the resume
            </Button>
            <p className="muted look-cover__note">{note}</p>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
