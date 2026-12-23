import { blankPath } from "../look/words.ts";
import type { FractionalBox } from "../ui/index.ts";
import "./blank.css";

export interface BlankPaperProps {
  /** What stays in view. */
  boxes: readonly FractionalBox[];
  /** The whole page shows through. */
  isOff: boolean;
}

/** A child of Sheet, under the marks: white paper over the page but for a hole around each box. */
export function BlankPaper({ boxes, isOff }: BlankPaperProps) {
  return (
    <svg
      className={isOff ? "results-blank results-blank--off" : "results-blank"}
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={blankPath(boxes)} fillRule="evenodd" />
    </svg>
  );
}
