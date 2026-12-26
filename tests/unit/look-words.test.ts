import assert from "node:assert/strict";
import { test } from "node:test";
import { demoPages } from "../../shared/demo/pages.ts";
import { joinStretches, visibleStretch } from "../../src/look/onScreen.ts";
import { isNotReached, revealTone, wasPickedOnly } from "../../src/look/types.ts";
import type { RevealTerm } from "../../src/look/types.ts";
import { chooseDemo, missedFactOf, missedFacts } from "../../src/look/demos.ts";
import {
  caughtWords,
  choiceWords,
  extrasWords,
  lessonWords,
  moveMarker,
  notReachedWords,
  pageWords,
  placeOnPage,
  rememberedWords,
  verdictWords,
  writtenWords,
} from "../../src/look/words.ts";

test("what the job asks for and the reader missed is said in one sentence", () => {
  assert.equal(lessonWords([], []), null);
  assert.equal(lessonWords(["Triage"], ["ECG"]), "The job asks for Triage. It was on the page, and you missed it.");
  assert.equal(
    lessonWords(["IV therapy", "Triage"], []),
    "The job asks for IV therapy and Triage. Both were on the page, and you missed them.",
  );
  assert.equal(
    lessonWords(["Kotlin", "Kafka", "PCI DSS", "Kubernetes"], []),
    "The job asks for Kotlin, Kafka and 2 more. All were on the page, and you missed them.",
  );
  assert.equal(
    lessonWords([], ["Personal Licence", "First Aid", "food hygiene"]),
    "The job asks for Personal Licence, First Aid and 1 more. They stand further down the page than you got.",
  );
});

test("a new browser starts with the page that hides its best fact, then goes round", () => {
  const kept = new Map<string, string>();
  const localStorage = {
    getItem: (name: string) => kept.get(name) ?? null,
    setItem: (name: string, value: string) => void kept.set(name, value),
  };
  Object.assign(globalThis, { window: { localStorage } });
  try {
    const seen = [1, 2, 3, 4].map(() => chooseDemo(demoPages));
    assert.deepEqual(seen, ["demo-3", "demo-1", "demo-2", "demo-3"]);
  } finally {
    Reflect.deleteProperty(globalThis, "window");
  }
});

test("a fact is not called missed by somebody who wrote it", () => {
  assert.equal(missedFactOf("demo-3", ["Waitress", "sales"]), missedFacts["demo-3"]);
  assert.equal(missedFactOf("demo-3", ["team of 26"]), undefined);
  assert.equal(missedFactOf("demo-3", ["General Manager"]), undefined);
  assert.equal(missedFactOf("demo-1", []), undefined);
});

test("the result starts with what they wrote, and counts only terms that were on their screen", () => {
  assert.equal(writtenWords({ written: 8, all: 384 }), "You wrote 8 of the page's 384 words.");
  assert.equal(writtenWords({ written: 0, all: 384 }), null);
  assert.equal(writtenWords(null), null);
  const caught = (hits: number, onScreen: number, hitsOnScreen = hits) => caughtWords({ hits, targets: 7, onScreen, hitsOnScreen });
  assert.equal(caught(3, 7), "You caught 3 of the 7 terms we tested.");
  assert.equal(caught(3, 4), "You caught 3 of the 4 tested terms that were on your screen.");
  assert.equal(caught(0, 4), "You caught none of the 4 tested terms that were on your screen.");
  assert.equal(caught(0, 0), "None of the 7 terms we tested was on your screen.");
  assert.equal(caught(1, 0, 0), "You caught 1 of the 7 terms we tested.");
  assert.equal(caught(1, 1), "You caught the one tested term that was on your screen.");
  assert.equal(caught(0, 1), "You did not catch the one tested term that was on your screen.");
  assert.equal(
    choiceWords({ x: 0.1, y: 0.1 }, "no"),
    "Your eye went first to the top left, and you would not call this person.",
  );
});

test("a missed fact is on the page it is told about", () => {
  for (const [slug, fact] of Object.entries(missedFacts)) {
    const page = demoPages.find((candidate) => candidate.slug === slug);
    assert.ok(page !== undefined);
    assert.match(fact, /whole restaurant, with a team of 26/);
    const [, y] = /y="([\d.]+)"[^>]*>I run the whole restaurant, with 110 covers and a team of 26/.exec(page.svg) ?? [];
    assert.ok(y !== undefined && Math.abs(Number(y) / 842 - 2 / 3) < 0.05, "two thirds down");
  }
});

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

test("the headline of the reveal is short", () => {
  assert.equal(verdictWords({ hits: 3, targets: 7 }), "You caught 3 of 7.");
  assert.equal(verdictWords({ hits: 0, targets: 7 }), "You caught none of 7.");
  assert.equal(verdictWords({ hits: 7, targets: 7 }), "You caught all 7.");
});

test("the line under the page is true for none, some and all of the terms", () => {
  const counts = { hits: 0, targets: 7, extras: 0, inPart: 0, notReached: 0 };
  assert.equal(
    pageWords(counts, false),
    "None of the 7 terms we tested stuck, so the page is blank.",
  );
  assert.equal(
    pageWords({ ...counts, hits: 3 }, false),
    "What stuck, enlarged near its place.",
  );
  assert.equal(
    pageWords({ ...counts, hits: 7 }, false),
    "What stuck, enlarged near its place.",
  );
  assert.doesNotMatch(pageWords(counts, true), /[Yy]ellow/);
  assert.match(pageWords({ ...counts, hits: 3 }, true), /Yellow.*thin outline/);
  assert.doesNotMatch(pageWords({ ...counts, hits: 7 }, true), /outline/);
});

test("the line under the page is true when an untested term was named", () => {
  const counts = { hits: 0, targets: 7, extras: 1, inPart: 0, notReached: 0 };
  assert.equal(
    pageWords(counts, false),
    "None of the 7 terms we tested stuck. The page shows only what you named without help, enlarged near its place.",
  );
  assert.equal(
    pageWords({ ...counts, hits: 3 }, false),
    "What stuck, enlarged near its place. Pale yellow: other words you wrote.",
  );
  assert.match(pageWords(counts, true), /^Pale yellow/);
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

test("cold recall, list-only picks and extras get distinct reveal tones", () => {
  const term = (kind: RevealTerm["kind"], recalled: boolean, tapped: boolean) =>
    ({ kind, recalled, tapped, partly: false, reached: true }) as RevealTerm;
  assert.equal(wasPickedOnly(term("target", false, true)), true);
  assert.equal(wasPickedOnly(term("target", true, true)), false);
  assert.equal(wasPickedOnly(term("target", true, false)), false);
  assert.equal(revealTone(term("target", true, false)), "remembered");
  assert.equal(revealTone(term("target", true, true)), "remembered");
  assert.equal(revealTone(term("target", false, true)), "picked");
  assert.equal(revealTone(term("extra", true, false)), "untested");
});

test("the line under the page separates cold recall from list-only picks", () => {
  const counts = { hits: 3, targets: 7, picked: 2, extras: 0, inPart: 0, notReached: 0 };
  assert.equal(
    pageWords(counts, false),
    "What stuck, enlarged near its place. Solid yellow: named from memory. Dashed box: picked from the list.",
  );
  assert.equal(
    pageWords({ ...counts, picked: 3 }, false),
    "What stuck, enlarged near its place. Dashed box: picked from the list only.",
  );
  assert.equal(
    pageWords(counts, true),
    "Solid yellow is what you named from memory. Dashed tint is what you picked from the list. A thin outline is what you missed.",
  );
  assert.equal(
    pageWords({ ...counts, picked: 3 }, true),
    "Dashed tint is what you picked from the list. A thin outline is what you missed.",
  );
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
