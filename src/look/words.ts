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

/** What one person remembered, then what they made up. */
export function rememberedWords({ hits, targets, falseAlarms }: OwnNumbers): string {
  const amount =
    hits === 0 ? `none of ${targets}` : hits === targets ? `all ${targets}` : `${hits} of ${targets}`;
  const remembered = `You remembered ${amount} things on the page.`;
  if (falseAlarms === 0) return `${remembered} You made none up.`;
  const tapped = hits === 0 ? "You tapped" : "You also tapped";
  return `${remembered} ${tapped} ${falseAlarms} that ${falseAlarms === 1 ? "was" : "were"} never there.`;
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
