import type { KeyboardEvent } from "react";
import { GlanceDots, Sheet } from "../ui/index.ts";
import { moveMarker, placeOnPage } from "./words.ts";
import type { Point } from "./words.ts";

export interface GlancePickerProps {
  blurDataUrl: string;
  pageWidth: number;
  pageHeight: number;
  marker: Point | null;
  onChange: (marker: Point) => void;
}

/** The blurred page. A tap, a region button or the arrow keys place one marker. */
export function GlancePicker({
  blurDataUrl,
  pageWidth,
  pageHeight,
  marker,
  onChange,
}: GlancePickerProps) {
  const moveWithArrows = (event: KeyboardEvent<HTMLDivElement>) => {
    const moved = moveMarker(marker, event.key);
    if (moved === null) return;
    event.preventDefault(); // the page would scroll
    onChange(moved);
  };

  return (
    <div className="look-blur" onKeyDown={moveWithArrows}>
      <Sheet
        pageWidth={pageWidth}
        pageHeight={pageHeight}
        imageUrl={blurDataUrl}
        imageAlt="The page, blurred"
        fit="viewport"
        onPick={onChange}
      >
        {marker !== null && (
          <GlanceDots points={[{ id: "own", ...marker, tone: "own" }]} description="Your marker" />
        )}
      </Sheet>
      <p className="visually-hidden" role="status">
        {marker !== null && `Marker at the ${placeOnPage(marker)} of the page`}
      </p>
    </div>
  );
}
