// Where the terms are written on an empty sheet. No React, no Convex.

import type { FractionalBox } from "../ui/index.ts";

// Shares of the sheet's width. The narrowest sheet is 12rem wide, which makes 11 px of this.
export const LABEL_SIZE = 0.058;
const LINE = 1.45; // times the size, as the line-height in stuck-labels.css
const MARGIN = 0.02;

// Widths in the text font, in shares of its size. Rather too wide than too narrow.
const WIDE_LETTER = 0.7;
const LETTER = 0.55;
const PADDING = 0.6;

function widthOf(label: string, size: number): number {
  const wide = label.match(/[\p{Lu}\p{N}&@%]/gu)?.length ?? 0;
  return (wide * WIDE_LETTER + (label.length - wide) * LETTER + PADDING) * size;
}

function clamp(value: number, most: number): number {
  return Math.max(0, Math.min(value, most));
}

/**
 * Each label starts at its box and runs on. It moves left when it would leave the sheet, and down
 * when a label above is in the way. Labels that run past the foot of the sheet are pushed back up
 * together, so labels one above the other keep the order they have on the page.
 * `ratio` is the page's width over its height, `size` the letters' size as a share of the width.
 */
export function labelPlaces<Term extends { label: string; box: FractionalBox }>(
  terms: readonly Term[],
  ratio: number,
  size: number = LABEL_SIZE,
): (Term & { x: number; y: number; width: number })[] {
  const height = LINE * size * ratio; // a share of the sheet's height
  const step = height * 1.02;
  const placed: (Term & { x: number; y: number; width: number })[] = [];
  const share = (one: { x: number; width: number }, other: { x: number; width: number }) =>
    one.x < other.x + other.width && other.x < one.x + one.width;

  const downThePage = [...terms].sort(
    (first, second) => first.box.y - second.box.y || first.box.x - second.box.x,
  );
  for (const term of downThePage) {
    const width = Math.min(widthOf(term.label, size), 1 - 2 * MARGIN);
    const x = Math.max(MARGIN, Math.min(term.box.x, 1 - MARGIN - width));
    const wanted = clamp(term.box.y + (term.box.height - height) / 2, 1 - height);
    const above = placed.filter((other) => share(other, { x, width }));
    placed.push({ ...term, x, y: Math.max(wanted, ...above.map((other) => other.y + step)), width });
  }

  // From the foot up. With more lines than the sheet has room for, the first ones meet at the top.
  for (const [index, label] of [...placed.entries()].reverse()) {
    const below = placed.slice(index + 1).filter((other) => share(other, label));
    label.y = clamp(label.y, Math.min(1 - height, ...below.map((other) => other.y - step)));
  }
  return placed;
}
