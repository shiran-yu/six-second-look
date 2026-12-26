import { useRef } from "react";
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

function thirdIndex(value: number): number {
  return value < 1 / 3 ? 0 : value < 2 / 3 ? 1 : 2;
}

function regionIndexOf({ x, y }: Point): number {
  return thirdIndex(y) * 3 + thirdIndex(x);
}

function regionCenter(index: number): Point {
  const row = Math.floor(index / 3);
  const column = index % 3;
  return { x: (column + 0.5) / 3, y: (row + 0.5) / 3 };
}

/** The blurred page. A tap, a region button or the arrow keys place one marker. */
export function GlancePicker({
  blurDataUrl,
  pageWidth,
  pageHeight,
  marker,
  onChange,
}: GlancePickerProps) {
  const picker = useRef<HTMLDivElement>(null);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const regions = Array.from(picker.current?.querySelectorAll<HTMLButtonElement>(".sheet__region") ?? []);
    const focusedIndex =
      event.target instanceof HTMLButtonElement ? regions.indexOf(event.target) : -1;

    // Keep the arrow-placed position if the user presses Enter or Space on the same region.
    if (
      (event.key === "Enter" || event.key === " ") &&
      marker !== null &&
      focusedIndex !== -1 &&
      regionIndexOf(marker) === focusedIndex
    ) {
      event.preventDefault();
      return;
    }

    const origin =
      focusedIndex !== -1 && (marker === null || regionIndexOf(marker) !== focusedIndex)
        ? regionCenter(focusedIndex)
        : marker;
    const moved = moveMarker(origin, event.key);
    if (moved === null) return;
    event.preventDefault(); // the page would scroll
    onChange(moved);

    if (focusedIndex !== -1) {
      const nextRegion = regions[regionIndexOf(moved)];
      if (nextRegion !== undefined && nextRegion !== event.target) {
        nextRegion.focus({ preventScroll: true });
      }
    }
  };

  return (
    <div ref={picker} className="look-blur" onKeyDown={handleKeyDown}>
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
