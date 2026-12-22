import assert from "node:assert/strict";
import { test } from "node:test";
import { demoPages } from "../../shared/demo/pages.ts";
import {
  blankPath,
  moveMarker,
  pageWords,
  placeOnPage,
  rememberedWords,
} from "../../src/look/words.ts";
import { boxesOverlap } from "../../src/new/boxes.ts";

test("the words count the tested terms only, and the terms tapped by mistake", () => {
  assert.equal(
    rememberedWords({ hits: 4, targets: 7, falseAlarms: 1 }),
    "You caught 4 of the 7 terms we tested. You also tapped 1 that was never there.",
  );
  assert.equal(
    rememberedWords({ hits: 3, targets: 7, falseAlarms: 2 }),
    "You caught 3 of the 7 terms we tested. You also tapped 2 that were never there.",
  );
  assert.equal(
    rememberedWords({ hits: 0, targets: 7, falseAlarms: 2 }),
    "You caught none of the 7 terms we tested. You tapped 2 that were never there.",
  );
  assert.equal(
    rememberedWords({ hits: 7, targets: 7, falseAlarms: 0 }),
    "You caught all 7 terms we tested. You tapped none that were never there.",
  );
});

test("the line under the page is true for none, some and all of the terms", () => {
  assert.equal(
    pageWords({ hits: 0, targets: 7 }, false),
    "None of the 7 terms we tested stuck, so the page is blank.",
  );
  assert.equal(
    pageWords({ hits: 3, targets: 7 }, false),
    "What stuck: 3 of the 7 terms we tested. The rest is left blank.",
  );
  assert.equal(
    pageWords({ hits: 7, targets: 7 }, false),
    "What stuck: all 7 terms we tested. The rest is left blank.",
  );
  assert.doesNotMatch(pageWords({ hits: 0, targets: 7 }, true), /[Yy]ellow/);
  assert.match(pageWords({ hits: 3, targets: 7 }, true), /Yellow.*thin outline/);
  assert.doesNotMatch(pageWords({ hits: 7, targets: 7 }, true), /outline/);
});

test("the blank page has one hole for each remembered term", () => {
  assert.equal(blankPath([]), "M0 0h1v1h-1z");
  const path = blankPath([
    { x: 0.1, y: 0.2, width: 0.3, height: 0.01 },
    { x: 0.5, y: 0.6, width: 0.2, height: 0.01 },
  ]);
  assert.equal(path.match(/M/g)?.length, 3);
});

// Where two holes overlap, the even-odd rule would paint the page over the words.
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
