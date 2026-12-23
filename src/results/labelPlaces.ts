// Where the terms are written on an empty sheet. No React, no Convex.

import type { FractionalBox } from "../ui/index.ts";

// Shares of the sheet's width. The narrowest sheet is 12rem wide, which makes 11 px of this.
export const LABEL_SIZE = 0.058;
const LINE = 1.45; // times the size, as the line-height in stuck-labels.css
const MARGIN = 0.02;
const NOTE_WIDTH = 0.22; // the most that a note such as "1 of 3" takes

/** Where a label's note goes: beside it, or above one that fills the sheet. */
export type NoteSide = "right" | "left" | "above";

interface Placed {
  x: number;
  y: number;
  width: number;
  noteSide: NoteSide;
}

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

function noteSideOf(x: number, width: number): NoteSide {
  if (x + width + NOTE_WIDTH < 1) return "right";
  return x > NOTE_WIDTH ? "left" : "above";
}

/**
 * Each label starts at its box and runs on. It moves left when it would leave the sheet, and down
 * when a label above is in the way. Labels that run past the foot of the sheet are pushed back up
 * together, so labels one above the other keep the order they have on the page. A note beside a label
 * takes up room like the label itself.
 * `ratio` is the page's width over its height, `size` the letters' size as a share of the width.
 */
export function labelPlaces<Term extends { label: string; box: FractionalBox; note?: string }>(
  terms: readonly Term[],
  ratio: number,
  size: number = LABEL_SIZE,
): (Term & Placed)[] {
  const height = LINE * size * ratio; // a share of the sheet's height
  const step = height * 1.02;
  const placed: (Term & Placed)[] = [];
  const reach = ({ x, width, noteSide, note }: Omit<Placed, "y"> & { note?: string }) => ({
    from: note !== undefined && noteSide === "left" ? x - NOTE_WIDTH : x,
    to: note !== undefined && noteSide === "right" ? x + width + NOTE_WIDTH : x + width,
  });
  const share = (one: Parameters<typeof reach>[0], other: Parameters<typeof reach>[0]) =>
    reach(one).from < reach(other).to && reach(other).from < reach(one).to;

  const downThePage = [...terms].sort(
    (first, second) => first.box.y - second.box.y || first.box.x - second.box.x,
  );
  for (const term of downThePage) {
    const width = Math.min(widthOf(term.label, size), 1 - 2 * MARGIN);
    const x = Math.max(MARGIN, Math.min(term.box.x, 1 - MARGIN - width));
    const wanted = clamp(term.box.y + (term.box.height - height) / 2, 1 - height);
    const label = { ...term, x, width, noteSide: noteSideOf(x, width) };
    const above = placed.filter((other) => share(other, label));
    placed.push({ ...label, y: Math.max(wanted, ...above.map((other) => other.y + step)) });
  }

  // From the foot up. With more lines than the sheet has room for, the first ones meet at the top.
  for (const [index, label] of [...placed.entries()].reverse()) {
    const below = placed.slice(index + 1).filter((other) => share(other, label));
    label.y = clamp(label.y, Math.min(1 - height, ...below.map((other) => other.y - step)));
  }
  return placed;
}
