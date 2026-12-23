import assert from "node:assert/strict";
import { test } from "node:test";
import { demoPages } from "../../shared/demo/pages.ts";
import { joinStretches, visibleStretch } from "../../src/look/onScreen.ts";
import { isNotReached } from "../../src/look/types.ts";
import type { RevealTerm } from "../../src/look/types.ts";
import {
  blankPath,
  extrasWords,
  moveMarker,
  notReachedWords,
  pageWords,
  placeOnPage,
  rememberedWords,
  verdictWords,
} from "../../src/look/words.ts";
import { boxesOverlap } from "../../src/new/boxes.ts";

test("the words count the tested terms only, and the absent terms tapped or named", () => {
  assert.equal(
    rememberedWords({ hits: 4, targets: 7, falseAlarms: 1 }),
    "You caught 4 of the 7 terms we tested. You also named or tapped 1 that was never there.",
  );
  assert.equal(
    rememberedWords({ hits: 3, targets: 7, falseAlarms: 2 }),
    "You caught 3 of the 7 terms we tested. You also named or tapped 2 that were never there.",
  );
  assert.equal(
    rememberedWords({ hits: 0, targets: 7, falseAlarms: 2 }),
    "You caught none of the 7 terms we tested. You named or tapped 2 that were never there.",
  );
  assert.equal(
    rememberedWords({ hits: 7, targets: 7, falseAlarms: 0 }),
    "You caught all 7 terms we tested. You named or tapped none that were never there.",
  );
});

test("the headline of the reveal is short, and the rest follows it", () => {
  assert.deepEqual(verdictWords({ hits: 3, targets: 7, falseAlarms: 2 }), {
    headline: "You caught 3 of 7.",
    rest: "We tested 7 terms from the page. You also named or tapped 2 that were never there.",
  });
  assert.equal(verdictWords({ hits: 0, targets: 7, falseAlarms: 0 }).headline, "You caught none of 7.");
  assert.equal(verdictWords({ hits: 7, targets: 7, falseAlarms: 0 }).headline, "You caught all 7.");
});

test("the line under the page is true for none, some and all of the terms", () => {
  const counts = { hits: 0, targets: 7, extras: 0, inPart: 0, notReached: 0 };
  assert.equal(
    pageWords(counts, false),
    "None of the 7 terms we tested stuck, so the page is blank.",
  );
  assert.equal(
    pageWords({ ...counts, hits: 3 }, false),
    "What stuck: 3 of the 7 terms we tested. The rest is left blank.",
  );
  assert.equal(
    pageWords({ ...counts, hits: 7 }, false),
    "What stuck: all 7 terms we tested. The rest is left blank.",
  );
  assert.doesNotMatch(pageWords(counts, true), /[Yy]ellow/);
  assert.match(pageWords({ ...counts, hits: 3 }, true), /Yellow.*thin outline/);
  assert.doesNotMatch(pageWords({ ...counts, hits: 7 }, true), /outline/);
});

test("the line under the page is true when an untested term was named", () => {
  const counts = { hits: 0, targets: 7, extras: 1, inPart: 0, notReached: 0 };
  assert.equal(
    pageWords(counts, false),
    "None of the 7 terms we tested stuck. The page shows only what you named without help.",
  );
  assert.equal(
    pageWords({ ...counts, hits: 3 }, false),
    "What stuck: 3 of the 7 terms we tested, and 1 more you named without help, underlined. The rest is left blank.",
  );
  assert.match(pageWords(counts, true), /^Underlined/);
});

test("a term that was never on screen is not called missed", () => {
  const counts = { hits: 3, targets: 7, extras: 0, inPart: 0, notReached: 1 };
  assert.equal(
    pageWords(counts, true),
    "Yellow is what you remembered. A thin outline is what you missed or what was never on your screen.",
  );
  assert.equal(
    pageWords({ ...counts, notReached: 4 }, true),
    "Yellow is what you remembered. A thin outline is what was never on your screen.",
  );
  assert.equal(notReachedWords(0), null);
  assert.equal(
    notReachedWords(1),
    "1 tested term was never on your screen. The score still counts it as not remembered.",
  );
  assert.equal(
    notReachedWords(2),
    "2 tested terms were never on your screen. The score still counts them as not remembered.",
  );
});

test("a term named in part is not called missed under the page", () => {
  const counts = { hits: 5, targets: 7, extras: 0, inPart: 2, notReached: 0 };
  assert.match(pageWords(counts, true), /A thin outline is what you wrote part of\.$/);
  assert.match(
    pageWords({ ...counts, hits: 3, notReached: 1 }, true),
    /outline is what you missed or what you wrote part of or what was never on your screen\.$/,
  );
});

test("a term named in part is not among those never on screen", () => {
  const term = { kind: "target", tapped: false, recalled: false, partly: false, reached: false } as RevealTerm;
  assert.equal(isNotReached(term), true);
  assert.equal(isNotReached({ ...term, partly: true }), false);
});

test("untested terms are listed as not part of the score", () => {
  assert.equal(
    extrasWords(["Xero", "Sage"]),
    "Also on the page, and named without help: Xero, Sage. Not part of the score.",
  );
});

test("the part of the page on screen, before and after scrolling", () => {
  const screen = { top: 0, height: 800 };
  const atStart = visibleStretch({ top: 100, height: 1400 }, screen);
  const scrolled = visibleStretch({ top: -200, height: 1400 }, screen);
  assert.deepEqual(atStart, { top: 0, bottom: 0.5 });
  assert.deepEqual(scrolled, { top: 200 / 1400, bottom: 1000 / 1400 });
  assert.deepEqual(joinStretches(atStart, scrolled), { top: 0, bottom: 1000 / 1400 });
  assert.deepEqual(visibleStretch({ top: 10, height: 700 }, screen), { top: 0, bottom: 1 });
});

test("a page outside the window adds nothing to what was on screen", () => {
  const screen = { top: 0, height: 800 };
  const seen = { top: 0.1, bottom: 0.4 };
  assert.equal(visibleStretch({ top: 900, height: 1400 }, screen), null);
  assert.equal(visibleStretch({ top: 0, height: 0 }, screen), null);
  assert.deepEqual(joinStretches(null, seen), seen);
  assert.deepEqual(joinStretches(seen, null), seen);
  assert.equal(joinStretches(null, null), null);
});

// Zoomed in, the window shows a part of the layout that starts further down.
test("a zoomed-in screen counts only what it shows", () => {
  assert.deepEqual(visibleStretch({ top: 0, height: 1000 }, { top: 250, height: 250 }), {
    top: 0.25,
    bottom: 0.5,
  });
});

test("the blank page has one hole for each remembered term", () => {
  assert.equal(blankPath([]), "M0 0h1v1h-1z");
  const path = blankPath([
    { x: 0.1, y: 0.2, width: 0.3, height: 0.01 },
    { x: 0.5, y: 0.6, width: 0.2, height: 0.01 },
  ]);
  assert.equal(path.match(/M/g)?.length, 3);
});

test("holes that overlap stay open", () => {
  const path = blankPath([
    { x: 0.1, y: 0.2, width: 0.3, height: 0.014 },
    { x: 0.2, y: 0.213, width: 0.3, height: 0.014 }, // the next line, set close
    { x: 0.15, y: 0.2, width: 0.2, height: 0.03 },
  ]);
  const rects = Array.from(path.matchAll(/M(\S+) (\S+)h(\S+)v([^h]+)h/g), (match) =>
    match.slice(1).map(Number),
  );
  const isPaper = (atX: number, atY: number) =>
    rects.filter(([x = 0, y = 0, across = 0, down = 0]) =>
      atX > x && atX < x + across && atY > y && atY < y + down).length % 2 === 1;
  assert.equal(isPaper(0.12, 0.205), false, "in one hole");
  assert.equal(isPaper(0.38, 0.2135), false, "in two");
  assert.equal(isPaper(0.25, 0.2135), false, "in all three");
  assert.equal(isPaper(0.6, 0.2135), true);
  assert.equal(isPaper(0.12, 0.225), true);
});

// An overlap would show more of the page than the words that were remembered.
test("the holes on the demo pages never touch", () => {
  for (const { slug, terms } of demoPages) {
    const holes = Array.from(
      blankPath(terms.flatMap((term) => term.box ?? [])).matchAll(/M(\S+) (\S+)h(\S+)v([^h]+)h/g),
      ([, x, y, across, down]) => ({
        x: Number(x),
        y: Number(y),
        width: Number(across),
        height: Number(down),
      }),
    ).slice(1);
    assert.ok(holes.length >= 4, slug);
    for (const [index, hole] of holes.entries()) {
      for (const other of holes.slice(index + 1)) assert.equal(boxesOverlap(hole, other), false, slug);
    }
  }
});

test("arrow keys move the marker and other keys do nothing", () => {
  assert.deepEqual(moveMarker(null, "ArrowUp"), { x: 0.5, y: 0.5 });
  assert.deepEqual(moveMarker({ x: 0.5, y: 0.5 }, "ArrowRight"), { x: 0.55, y: 0.5 });
  assert.equal(moveMarker({ x: 0.5, y: 0.5 }, "Enter"), null);
});

test("the marker stops at the edge of the page", () => {
  assert.deepEqual(moveMarker({ x: 0.02, y: 0.99 }, "ArrowLeft"), { x: 0, y: 0.99 });
  assert.deepEqual(moveMarker({ x: 0.02, y: 0.99 }, "ArrowDown"), { x: 0.02, y: 1 });
});

test("a point is named by the part of the page it lies in", () => {
  assert.equal(placeOnPage({ x: 0, y: 0 }), "top left");
  assert.equal(placeOnPage({ x: 0.5, y: 0.5 }), "middle center");
  assert.equal(placeOnPage({ x: 1, y: 1 }), "bottom right");
});
