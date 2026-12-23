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

/** What one person remembered of the tested terms, then the absent terms they tapped or named. */
export function rememberedWords({ hits, targets, falseAlarms }: OwnNumbers): string {
  return `You caught ${amountOf(hits, targets)} terms we tested. ${wrongPickWords(hits, falseAlarms)}`;
}

function wrongPickWords(hits: number, falseAlarms: number): string {
  if (falseAlarms === 0) return "You named or tapped none that were never there.";
  const claimed = hits === 0 ? "You named or tapped" : "You also named or tapped";
  return `${claimed} ${falseAlarms} that ${falseAlarms === 1 ? "was" : "were"} never there.`;
}

/** The same in two parts: a headline short enough for one line, and the rest. */
export function verdictWords({ hits, targets, falseAlarms }: OwnNumbers): { headline: string; rest: string } {
  const caught = hits === 0 ? `none of ${targets}` : hits === targets ? `all ${targets}` : `${hits} of ${targets}`;
  return {
    headline: `You caught ${caught}.`,
    rest: `We tested ${targets} terms from the page. ${wrongPickWords(hits, falseAlarms)}`,
  };
}

export interface PageCounts {
  hits: number;
  targets: number;
  /** Terms named without help that were not among the tested ones. */
  extras: number;
  /** Tested terms that were only named in part. */
  inPart: number;
  /** Tested terms that were not named even in part and never on screen. */
  notReached: number;
}

/** The line under the page when it comes back, blank except for what stuck, or whole. */
export function pageWords(counts: PageCounts, isWhole: boolean): string {
  const { hits, targets, extras, inPart, notReached } = counts;
  if (!isWhole) {
    if (hits > 0) {
      const named = extras === 0 ? "" : `, and ${extras} more you named without help, underlined`;
      return `What stuck: ${amountOf(hits, targets)} terms we tested${named}. The rest is left blank.`;
    }
    const none = `None of the ${targets} terms we tested stuck`;
    if (extras === 0) return `${none}, so the page is blank.`;
    return `${none}. The page shows only what you named without help.`;
  }
  const yellow =
    (hits > 0 ? "Yellow is what you remembered. " : "") +
    (extras > 0 ? "Underlined is what you named and we did not test. " : "");
  const outlines = [
    ...(targets - hits - inPart - notReached > 0 ? ["what you missed"] : []),
    ...(inPart > 0 ? ["what you wrote part of"] : []),
    ...(notReached > 0 ? ["what was never on your screen"] : []),
  ];
  if (outlines.length === 0) return `${yellow}You missed none of the terms.`;
  return `${yellow}A thin outline is ${outlines.join(" or ")}.`;
}

/** What a reviewer named that is on the page and was not tested. */
export function extrasWords(labels: readonly string[]): string {
  return `Also on the page, and named without help: ${labels.join(", ")}. Not part of the score.`;
}

/** How many tested terms a reviewer never had on screen, and what that does. Null for none. */
export function notReachedWords(count: number): string | null {
  if (count === 0) return null;
  const terms = count === 1 ? "1 tested term was" : `${count} tested terms were`;
  const them = count === 1 ? "it" : "them";
  return `${terms} never on your screen. The score still counts ${them} as not remembered.`;
}

// Below this many real answers the reveal of an example does not show those of others.
const FEWEST_ANSWERS_FOR_REVEAL = 3;

/** On the reveal of an example, instead of results that rest on one or two answers. Null from three on. */
export function tooFewAnswersWords(realCount: number, includesOwn: boolean): string | null {
  if (realCount >= FEWEST_ANSWERS_FOR_REVEAL) return null;
  const own = !includesOwn ? "" : realCount === 1 ? ", and it is yours" : ", yours included";
  const soFar =
    realCount === 0
      ? "Nobody has answered this page yet."
      : `This page has ${realCount === 1 ? "1 answer" : `${realCount} answers`} so far${own}.`;
  return `${soFar} The results show here from ${FEWEST_ANSWERS_FOR_REVEAL} answers on.`;
}

// Shares of the page. The next word and line of an example stay covered, and its holes do not touch.
const HOLE_MARGIN = { x: 0.0017, y: 0.0015 };

/** An SVG path, one unit wide and high, over the whole page but for a hole around each box. */
export function blankPath(boxes: readonly FractionalBox[]): string {
  // Where holes overlap, as on narrow lines, the even-odd rule would close them again. With each
  // overlap added as a hole of its own, a point in k holes is crossed 2^k - 1 times, always odd.
  const holes: { left: number; top: number; right: number; bottom: number }[] = [];
  for (const { x, y, width, height } of boxes) {
    const hole = {
      left: x - HOLE_MARGIN.x,
      top: y - HOLE_MARGIN.y,
      right: x + width + HOLE_MARGIN.x,
      bottom: y + height + HOLE_MARGIN.y,
    };
    const overlaps = holes
      .map((other) => ({
        left: Math.max(hole.left, other.left),
        top: Math.max(hole.top, other.top),
        right: Math.min(hole.right, other.right),
        bottom: Math.min(hole.bottom, other.bottom),
      }))
      .filter(({ left, top, right, bottom }) => left < right && top < bottom);
    holes.push(hole, ...overlaps);
  }
  const paths = holes.map(
    ({ left, top, right, bottom }) =>
      `M${left} ${top}h${right - left}v${bottom - top}h${left - right}z`,
  );
  return `M0 0h1v1h-1z${paths.join("")}`;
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
