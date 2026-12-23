import { StuckLabels } from "./StuckLabels.tsx";
import type { StuckLabelsProps } from "./StuckLabels.tsx";
import "./blank.css";

// 12 px on the narrowest phone, 20 px on a sheet that fills a laptop's screen.
const SIZE_ON_BLANK = 0.042;

export interface BlankPaperProps extends Omit<StuckLabelsProps, "size"> {
  /** The whole page shows through. */
  isOff: boolean;
}

/** A child of Sheet, over the page and its marks: white paper with only the remembered terms. */
export function BlankPaper({ isOff, ...labels }: BlankPaperProps) {
  return (
    <div
      className={isOff ? "results-blank results-blank--off" : "results-blank"}
      role="group"
      aria-label="The page, blank except for the terms that were remembered"
    >
      <StuckLabels {...labels} size={SIZE_ON_BLANK} />
    </div>
  );
}
