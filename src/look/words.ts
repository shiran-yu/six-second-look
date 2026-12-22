// Sentences and positions for the reviewer. No React, no Convex.

import type { FractionalBox } from "../ui/index.ts";

export interface Point {
  x: number;
  y: number;
}

export interface OwnNumbers {
  hits: number;
  targets: number;
  falseAlarms: number;
}

function amountOf(hits: number, targets: number): string {
  if (hits === 0) return `none of the ${targets}`;
  return hits === targets ? `all ${targets}` : `${hits} of the ${targets}`;
}

/** What one person remembered of the tested terms, then the terms they tapped by mistake. */
export function rememberedWords({ hits, targets, falseAlarms }: OwnNumbers): string {
  const remembered = `You caught ${amountOf(hits, targets)} terms we tested.`;
  if (falseAlarms === 0) return `${remembered} You tapped none that were never there.`;
  const tapped = hits === 0 ? "You tapped" : "You also tapped";
  return `${remembered} ${tapped} ${falseAlarms} that ${falseAlarms === 1 ? "was" : "were"} never there.`;
}

/** The line under the page when it comes back, blank except for what stuck, or whole. */
export function pageWords(
  { hits, targets }: Pick<OwnNumbers, "hits" | "targets">,
  isWhole: boolean,
): string {
  if (!isWhole) {
    if (hits === 0) return `None of the ${targets} terms we tested stuck, so the page is blank.`;
    return `What stuck: ${amountOf(hits, targets)} terms we tested. The rest is left blank.`;
  }
  if (hits === 0) return "Each thin outline is a term you missed.";
  if (hits === targets) return "Yellow is what you remembered. You missed none of the terms.";
  return "Yellow is what you remembered. A thin outline is what you missed.";
}

// Shares of the page. The next word and line stay covered, and holes on two lines do not touch.
const HOLE_MARGIN = { x: 0.0017, y: 0.0015 };

/** An SVG path, one unit wide and high, over the whole page but for a hole around each box. */
export function blankPath(boxes: readonly FractionalBox[]): string {
  const holes = boxes.map(({ x, y, width, height }) => {
    const across = width + 2 * HOLE_MARGIN.x;
    const down = height + 2 * HOLE_MARGIN.y;
    return `M${x - HOLE_MARGIN.x} ${y - HOLE_MARGIN.y}h${across}v${down}h${-across}z`;
  });
  return `M0 0h1v1h-1z${holes.join("")}`;
}

const MARKER_STEP = 0.05;
const PAGE_CENTER: Point = { x: 0.5, y: 0.5 };

const arrowMoves: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -MARKER_STEP, y: 0 },
  ArrowRight: { x: MARKER_STEP, y: 0 },
  ArrowUp: { x: 0, y: -MARKER_STEP },
  ArrowDown: { x: 0, y: MARKER_STEP },
};

function clampToPage(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Where an arrow key takes the marker, or null for any other key. The first press centers it. */
export function moveMarker(marker: Point | null, key: string): Point | null {
  const move = arrowMoves[key];
  if (move === undefined) return null;
  if (marker === null) return PAGE_CENTER;
  return { x: clampToPage(marker.x + move.x), y: clampToPage(marker.y + move.y) };
}

function third(value: number, names: readonly [string, string, string]): string {
  return value < 1 / 3 ? names[0] : value < 2 / 3 ? names[1] : names[2];
}

/** The part of the page a point lies in, such as "top left". */
export function placeOnPage({ x, y }: Point): string {
  return `${third(y, ["top", "middle", "bottom"])} ${third(x, ["left", "center", "right"])}`;
}
