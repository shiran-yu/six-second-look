import assert from "node:assert/strict";
import { test } from "node:test";
import { pictureLegend, wrapped } from "../../src/results/picture.ts";

test("a heading breaks between words, and a long word keeps its own line", () => {
  const letters = (line: string) => line.length;
  assert.deepEqual(wrapped("one two three", 7, letters), ["one two", "three"]);
  assert.deepEqual(wrapped("extraordinarily so", 7, letters), ["extraordinarily", "so"]);
  assert.deepEqual(wrapped("one", 7, letters), ["one"]);
});

test("the picture legend appears only when list-only picks are present", () => {
  assert.equal(pictureLegend([{ tone: "remembered" }, { tone: "untested" }]), null);
  assert.equal(
    pictureLegend([{ tone: "remembered" }, { tone: "picked" }]),
    "Solid yellow: named from memory. Dashed box: picked from the list.",
  );
  assert.equal(
    pictureLegend([{ tone: "picked" }]),
    "Dashed box: picked from the list only.",
  );
});
