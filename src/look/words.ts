// Sentences and positions for the reviewer. No React, no Convex.

import type { Call } from "../../shared/score.ts";

export const NOT_SCORED = "Only the terms we tested are scored.";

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

/** How many tested terms this person caught, as a short headline. */
export function verdictWords({ hits, targets }: Omit<OwnNumbers, "falseAlarms">): string {
  const caught = hits === 0 ? `none of ${targets}` : hits === targets ? `all ${targets}` : `${hits} of ${targets}`;
  return `You caught ${caught}.`;
}

/** How much of a made-up page they wrote down, as a headline. Null for nothing, or a page we do not know. */
export function writtenWords(words: { written: number; all: number } | null): string | null {
  if (words === null || words.written === 0) return null;
  return `You wrote ${words.written} of the page's ${words.all} words.`;
}

export interface CaughtNumbers {
  hits: number;
  targets: number;
  /** Tested terms that were on their screen, and those of them that they caught. */
  onScreen: number;
  hitsOnScreen: number;
}

/** The tested terms they caught, among those that were on their screen. */
export function caughtWords({ hits, targets, onScreen, hitsOnScreen }: CaughtNumbers): string {
  if (onScreen === 0 && hits === 0) return `None of the ${targets} terms we tested was on your screen.`;
  // Somebody who names a term further down guessed it, so the screen says nothing about the count.
  if (onScreen === targets || hits > hitsOnScreen) return `You caught ${amountOf(hits, targets)} terms we tested.`;
  if (onScreen === 1) {
    return hits === 1
      ? "You caught the one tested term that was on your screen."
      : "You did not catch the one tested term that was on your screen.";
  }
  return `You caught ${amountOf(hits, onScreen)} tested terms that were on your screen.`;
}

/** Their last two answers. */
export function choiceWords(glance: Point, call: Call): string {
  const would = { yes: "would call this person", maybe: "might call this person", no: "would not call this person" };
  return `Your eye went first to the ${placeOnPage(glance)}, and you ${would[call]}.`;
}

/** What the job asks for and this person did not catch, or else what stands further down than they got. */
export function lessonWords(missed: readonly string[], notReached: readonly string[]): string | null {
  const labels = missed.length > 0 ? missed : notReached;
  const [first, second, ...others] = labels;
  if (first === undefined) return null;
  let named = first;
  if (second !== undefined) named = others.length === 0 ? `${first} and ${second}` : `${first}, ${second} and ${others.length} more`;
  const isOne = second === undefined;
  if (missed.length === 0) {
    return `The job asks for ${named}. ${isOne ? "It stands" : "They stand"} further down the page than you got.`;
  }
  const were = isOne ? "It was" : others.length === 0 ? "Both were" : "All were";
  return `The job asks for ${named}. ${were} on the page, and you missed ${isOne ? "it" : "them"}.`;
}

export interface PageCounts {
  hits: number;
  targets: number;
  /** Tested terms picked from the list without being named from memory first. */
  picked?: number;
  /** Terms named without help that were not among the tested ones. */
  extras: number;
  /** Tested terms that were only named in part. */
  inPart: number;
  /** Tested terms that were not named even in part and never on screen. */
  notReached: number;
}

/** The line under the page when it comes back, blank except for what stuck, or whole. */
export function pageWords(counts: PageCounts, isWhole: boolean): string {
  const { hits, targets, picked = 0, extras, inPart, notReached } = counts;
  const recalled = Math.max(0, hits - picked);
  if (!isWhole) {
    if (hits > 0) {
      const tiers =
        picked === 0
          ? ""
          : recalled > 0
            ? " Solid yellow: named from memory. Dashed box: picked from the list."
            : " Dashed box: picked from the list only.";
      const named = extras === 0 ? "" : " Pale yellow: other words you wrote.";
      return `What stuck, enlarged near its place.${tiers}${named}`;
    }
    const none = `None of the ${targets} terms we tested stuck`;
    if (extras === 0) return `${none}, so the page is blank.`;
    return `${none}. The page shows only what you named without help, enlarged near its place.`;
  }
  const yellow =
    picked > 0
      ? (recalled > 0 ? "Solid yellow is what you named from memory. " : "") +
        "Dashed tint is what you picked from the list. " +
        (extras > 0 ? "Pale yellow is what else you wrote. " : "")
      : (hits > 0 ? "Yellow is what you remembered. " : "") +
        (extras > 0 ? "Pale yellow is what else you wrote. " : "");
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

// Below this many real answers the reveal of an example does not show those of others, and its
// results are a preview with samples.
export const FEWEST_ANSWERS_FOR_REVEAL = 3;

/** On the reveal of an example, instead of results that rest on one or two answers. Null from three on. */
export function tooFewAnswersWords(realCount: number, includesOwn: boolean): string | null {
  if (realCount >= FEWEST_ANSWERS_FOR_REVEAL) return null;
  const own = !includesOwn ? "" : realCount === 1 ? ", and it is yours" : ", yours included";
  const soFar =
    realCount === 0
      ? ""
      : `This page has ${realCount === 1 ? "1 answer" : `${realCount} answers`} so far${own}. `;
  return `${soFar}The results show here from ${FEWEST_ANSWERS_FOR_REVEAL} answers on.`;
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
