import { useEffect, useState } from "react";
import { StuckLabels } from "./StuckLabels.tsx";
import type { StuckLabelsProps } from "./StuckLabels.tsx";
import "./blank.css";

// 16 px on the narrowest phone, 27 px on a sheet that fills a laptop's screen.
const SIZE_ON_BLANK = 0.056;
const SWEEP_IS_OVER_AFTER_MS = 2_600; // see blank.css

export interface BlankPaperProps extends Omit<StuckLabelsProps, "size"> {
  /** The whole page shows through. */
  isOff: boolean;
  /** Skips the initial blanking sweep, for example when returning from replay. */
  skipSweep?: boolean;
  /** Accessible name for the blank page group. */
  ariaLabel?: string;
}

/** A child of Sheet, over the page and its marks: white paper with a trace of the print and the remembered terms. */
export function BlankPaper({
  isOff,
  skipSweep = false,
  ariaLabel = "The page, blank except for the terms that were remembered",
  ...labels
}: BlankPaperProps) {
  // Paper that starts empty has no words to hold back, so the first one shows at once.
  const [isFirst, setIsFirst] = useState(!skipSweep && labels.terms.length > 0);
  useEffect(() => {
    if (!isFirst) return;
    const timer = setTimeout(() => setIsFirst(false), SWEEP_IS_OVER_AFTER_MS);
    return () => clearTimeout(timer);
  }, [isFirst]);

  return (
    <div
      className={`results-blank${isOff ? " results-blank--off" : ""}${isFirst ? " results-blank--first" : ""}${skipSweep ? " results-blank--instant" : ""}`}
      role="group"
      aria-label={ariaLabel}
    >
      <StuckLabels {...labels} size={SIZE_ON_BLANK} />
    </div>
  );
}
