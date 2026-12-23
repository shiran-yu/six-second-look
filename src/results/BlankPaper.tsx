import { useEffect, useState } from "react";
import { StuckLabels } from "./StuckLabels.tsx";
import type { StuckLabelsProps } from "./StuckLabels.tsx";
import "./blank.css";

// 16 px on the narrowest phone, 27 px on a sheet that fills a laptop's screen.
const SIZE_ON_BLANK = 0.056;
const SWEEP_IS_OVER_AFTER_MS = 2_600; // see blank.css

export interface BlankPaperProps extends Omit<StuckLabelsProps, "size"> {
  /** The letters, as a share of the sheet's width. */
  size?: number;
  /** The whole page shows through. */
  isOff: boolean;
}

/** A child of Sheet, over the page and its marks: white paper with a trace of the print and the remembered terms. */
export function BlankPaper({ isOff, size = SIZE_ON_BLANK, ...labels }: BlankPaperProps) {
  const [isFirst, setIsFirst] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setIsFirst(false), SWEEP_IS_OVER_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className={`results-blank${isOff ? " results-blank--off" : ""}${isFirst ? " results-blank--first" : ""}`}
      role="group"
      aria-label="The page, blank except for the terms that were remembered"
    >
      <StuckLabels {...labels} size={size} />
    </div>
  );
}
