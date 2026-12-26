import type { CSSProperties, ReactNode } from "react";
import { Mark } from "../ui/index.ts";
import type { FractionalBox } from "../ui/index.ts";
import { fittingSize, labelPlaces } from "./labelPlaces.ts";
import type { NoteSide } from "./labelPlaces.ts";
import "./stuck-labels.css";

export interface StuckLabel {
  id: string;
  label: string;
  /** Where the term stands on the page. */
  box: FractionalBox;
  /** Share of people who remembered it, 0 to 1. */
  strength: number;
  tone?: "remembered" | "picked" | "untested" | "sample";
  /** Short text pinned to the label, such as "1 of 3". */
  note?: string;
}

export interface StuckLabelsProps {
  terms: readonly StuckLabel[];
  /** The size of the page, as given to Sheet. */
  pageWidth: number;
  pageHeight: number;
  /** Size of the letters as a share of the sheet's width. Many terms make it smaller. */
  size: number;
  /** Puts the written term into something else, such as a button. */
  renderLabel?: (term: StuckLabel, written: ReactNode) => ReactNode;
}

/** Words of a made-up page that somebody named and that were not tested. */
export function printedLabels(
  printed: readonly { key: string; label: string; boxes: readonly FractionalBox[] }[],
): StuckLabel[] {
  return printed.flatMap(({ key, label, boxes: [box] }) =>
    box === undefined ? [] : [{ id: key, label, box, strength: 1, tone: "untested" as const }],
  );
}

const NOTE_PLACES: Record<NoteSide, CSSProperties> = {
  right: { left: "100%", top: "0.1em" },
  left: { right: "100%", top: "0.1em" },
  above: { left: 0, bottom: "100%" },
};

/** A child of Sheet: the terms written near their places, large enough to read. */
export function StuckLabels({ terms, pageWidth, pageHeight, size: most, renderLabel }: StuckLabelsProps) {
  const ratio = pageWidth / pageHeight;
  const fitting = fittingSize(terms, ratio, most);
  return (
    <>
      {labelPlaces(terms, ratio, fitting).map(({ x, y, size, noteSide, ...term }) => {
        const written = (
          <Mark tone={term.tone ?? "remembered"} strength={term.strength}>
            {term.label}
          </Mark>
        );
        return (
          <div
            key={term.id}
            className="stuck-label"
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, fontSize: `${size * 100}cqw`, "--y": y } as CSSProperties}
          >
            {renderLabel === undefined ? written : renderLabel(term, written)}
            {term.note !== undefined && (
              <span className="highlight__label" style={NOTE_PLACES[noteSide]}>
                {term.note}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}
