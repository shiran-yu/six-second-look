import assert from "node:assert/strict";
import { test } from "node:test";
import { moveMarker, placeOnPage, rememberedWords } from "../../src/look/words.ts";

test("the words say what was remembered and what was made up", () => {
  assert.equal(
    rememberedWords({ hits: 4, targets: 7, falseAlarms: 1 }),
    "You remembered 4 of 7 things on the page. You also tapped 1 that was never there.",
  );
  assert.equal(
    rememberedWords({ hits: 3, targets: 7, falseAlarms: 2 }),
    "You remembered 3 of 7 things on the page. You also tapped 2 that were never there.",
  );
  assert.equal(
    rememberedWords({ hits: 0, targets: 7, falseAlarms: 2 }),
    "You remembered none of 7 things on the page. You tapped 2 that were never there.",
  );
  assert.equal(
    rememberedWords({ hits: 7, targets: 7, falseAlarms: 0 }),
    "You remembered all 7 things on the page. You made none up.",
  );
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
