import assert from "node:assert/strict";
import { test } from "node:test";
import { networkOf, waitInWords } from "../../shared/callers.ts";

test("a home counts once, whichever of its addresses it uses", () => {
  assert.equal(networkOf("203.0.113.7"), "203.0.113.7");
  assert.equal(networkOf("2001:db8:1:2:3:4:5:6"), "2001:db8:1:2");
  assert.equal(networkOf("2001:db8:1:2::9"), "2001:db8:1:2");
  assert.equal(networkOf("2001:db8::9"), "2001:db8:0:0");
});

test("a wait is said in round words", () => {
  assert.equal(waitInWords(20_000), "a minute");
  assert.equal(waitInWords(61_000), "2 minutes");
  assert.equal(waitInWords(60 * 60_000), "an hour");
  assert.equal(waitInWords(90 * 60_000), "2 hours");
});
