// Sentences and positions for the reviewer. No React, no Convex.

export interface Point {
  x: number;
  y: number;
}

export interface OwnNumbers {
  hits: number;
  targets: number;
  falseAlarms: number;
}

/** What one person remembered, as one sentence. */
export function rememberedSentence({ hits, targets, falseAlarms }: OwnNumbers): string {
  const amount = hits === 0 ? "none" : hits === targets ? "all" : String(hits);
  const remembered =
    amount === "all" ? `You remembered all ${targets}` : `You remembered ${amount} of ${targets}`;
  if (falseAlarms === 0) return `${remembered}, and nothing that was not there.`;
  if (falseAlarms === 1) return `${remembered}, and 1 thing that was not there.`;
  return `${remembered}, and ${falseAlarms} things that were not there.`;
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
