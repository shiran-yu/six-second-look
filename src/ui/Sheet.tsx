import { useRef } from "react";
import type { CSSProperties, MouseEvent } from "react";
import type { FractionalPoint, SheetBoxProps, SheetProps } from "./index.ts";

const regionRows = ["Top", "Middle", "Bottom"];
const regionColumns = ["left", "center", "right"];

const regions = regionRows.flatMap((rowName, row) =>
  regionColumns.map((columnName, column) => ({
    name: `${rowName} ${columnName}`,
    center: { x: (column + 0.5) / 3, y: (row + 0.5) / 3 },
  })),
);

function clampToPage(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function Sheet({
  pageWidth,
  pageHeight,
  imageUrl,
  imageAlt = "",
  onImageLoad,
  onImageError,
  fit = "width",
  onPick,
  children,
}: SheetProps) {
  const sheet = useRef<HTMLDivElement>(null);

  const pick = (event: MouseEvent<HTMLButtonElement>, center: FractionalPoint) => {
    if (onPick === undefined || sheet.current === null) return;
    // A click made with the keyboard has no position, so it means the middle of the region.
    if (event.detail === 0) {
      onPick(center);
      return;
    }
    const frame = sheet.current.getBoundingClientRect();
    onPick({
      x: clampToPage((event.clientX - frame.left) / frame.width),
      y: clampToPage((event.clientY - frame.top) / frame.height),
    });
  };

  return (
    <div
      ref={sheet}
      className={`sheet sheet--${fit} on-paper`}
      style={{ "--page-ratio": pageWidth / pageHeight } as CSSProperties}
    >
      {imageUrl !== undefined && (
        <img
          className="sheet__image"
          src={imageUrl}
          alt={imageAlt}
          draggable={false}
          onLoad={onImageLoad}
          onError={onImageError}
        />
      )}
      {onPick !== undefined && (
        <div className="sheet__regions" role="group" aria-label="Parts of the page">
          {regions.map((region) => (
            <button
              key={region.name}
              type="button"
              className="sheet__region"
              aria-label={region.name}
              onClick={(event) => pick(event, region.center)}
            />
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

export function SheetBox({ box, className, children }: SheetBoxProps) {
  return (
    <div
      className={className === undefined ? "sheet__box" : `sheet__box ${className}`}
      style={{
        left: `${box.x * 100}%`,
        top: `${box.y * 100}%`,
        width: `${box.width * 100}%`,
        height: `${box.height * 100}%`,
      }}
    >
      {children}
    </div>
  );
}
