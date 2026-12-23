import type { CSSProperties, ReactNode } from "react";
import { Mark } from "../ui/index.ts";
import type { FractionalBox } from "../ui/index.ts";
import { labelPlaces } from "./labelPlaces.ts";
import type { NoteSide } from "./labelPlaces.ts";
import "./stuck-labels.css";

export interface StuckLabel {
  id: string;
  label: string;
  /** Where the term stands on the page. */
  box: FractionalBox;
  /** Share of people who remembered it, 0 to 1. */
  strength: number;
  tone?: "remembered" | "untested";
  /** Short text pinned to the label, such as "1 of 3". */
  note?: string;
}

export interface StuckLabelsProps {
  terms: readonly StuckLabel[];
  /** The size of the page, as given to Sheet. */
  pageWidth: number;
  pageHeight: number;
  /** Size of the letters as a share of the sheet's width. */
  size: number;
  /** Puts the written term into something else, such as a button. */
  renderLabel?: (term: StuckLabel, written: ReactNode) => ReactNode;
}

function notePlace(side: NoteSide, y: number): CSSProperties {
  if (side === "right") return { left: "100%", top: "0.1em" };
  if (side === "left") return { right: "100%", top: "0.1em" };
  return y < 0.05 ? { left: 0, top: "100%" } : { left: 0, bottom: "100%" };
}

/** A child of Sheet: the terms written near their places, large enough to read. */
export function StuckLabels({ terms, pageWidth, pageHeight, size, renderLabel }: StuckLabelsProps) {
  return (
    <>
      {labelPlaces(terms, pageWidth / pageHeight, size).map(({ x, y, noteSide, ...term }) => {
        const written = (
          <Mark tone={term.tone ?? "remembered"} strength={term.strength}>
            {term.label}
          </Mark>
        );
        return (
          <div
            key={term.id}
            className="stuck-label"
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, fontSize: `${size * 100}cqw` }}
          >
            {renderLabel === undefined ? written : renderLabel(term, written)}
            {term.note !== undefined && (
              <span className="highlight__label" style={notePlace(noteSide, y)}>
                {term.note}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}
