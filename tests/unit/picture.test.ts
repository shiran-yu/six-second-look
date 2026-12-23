import assert from "node:assert/strict";
import { test } from "node:test";
import { wrapped } from "../../src/results/picture.ts";

test("a heading breaks between words, and a long word keeps its own line", () => {
  const letters = (line: string) => line.length;
  assert.deepEqual(wrapped("one two three", 7, letters), ["one two", "three"]);
  assert.deepEqual(wrapped("extraordinarily so", 7, letters), ["extraordinarily", "so"]);
  assert.deepEqual(wrapped("one", 7, letters), ["one"]);
});
