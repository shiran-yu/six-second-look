// Where the terms are written on an empty sheet. No React, no Convex.

import type { FractionalBox } from "../ui/index.ts";

// Shares of the sheet's width. The narrowest sheet is 12rem wide, which makes 11 px of this.
export const LABEL_SIZE = 0.058;
const LINE = 1.45 * LABEL_SIZE; // the line-height in results.css is the same 1.45
const MARGIN = 0.02;

// Widths in the text font, in shares of its size. Rather too wide than too narrow.
const WIDE_LETTER = 0.7;
const LETTER = 0.55;
const PADDING = 0.6;

function widthOf(label: string): number {
  const wide = label.match(/[\p{Lu}\p{N}&@%]/gu)?.length ?? 0;
  return (wide * WIDE_LETTER + (label.length - wide) * LETTER + PADDING) * LABEL_SIZE;
}

function clamp(value: number, most: number): number {
  return Math.max(0, Math.min(value, most));
}

/**
 * Each label starts at its box and runs on. It moves left when it would leave the sheet, and to the
 * nearest free line when another label is in the way. `ratio` is the page's width over its height.
 */
export function labelPlaces<Term extends { label: string; box: FractionalBox }>(
  terms: readonly Term[],
  ratio: number,
): (Term & { x: number; y: number; width: number })[] {
  const height = LINE * ratio; // a share of the sheet's height
  const step = height * 1.02;
  const placed: (Term & { x: number; y: number; width: number })[] = [];
  const downThePage = [...terms].sort(
    (first, second) => first.box.y - second.box.y || first.box.x - second.box.x,
  );
  for (const term of downThePage) {
    const width = Math.min(widthOf(term.label), 1 - 2 * MARGIN);
    const x = Math.max(MARGIN, Math.min(term.box.x, 1 - MARGIN - width));
    const wanted = clamp(term.box.y + (term.box.height - height) / 2, 1 - height);
    const inTheWay = placed.filter((other) => other.x < x + width && x < other.x + other.width);
    const isFree = (y: number) =>
      y >= 0 && y + height <= 1 && inTheWay.every((other) => Math.abs(other.y - y) >= height);
    const y = [wanted, ...inTheWay.flatMap((other) => [other.y + step, other.y - step])]
      .filter(isFree)
      .sort((first, second) => Math.abs(first - wanted) - Math.abs(second - wanted))[0];
    placed.push({ ...term, x, y: y ?? wanted, width });
  }
  return placed;
}
