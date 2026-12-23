import assert from "node:assert/strict";
import { test } from "node:test";
import { answeredFirst, isEveryoneDone, people, roomCounts, roomHeadline } from "../../src/room/words.ts";

test("the words wait for everybody who began", () => {
  assert.equal(isEveryoneDone([]), false);
  assert.equal(isEveryoneDone(["waiting"]), false);
  assert.equal(isEveryoneDone(["done", "locked"]), false);
  assert.equal(isEveryoneDone(["done", "waiting", "done"]), true);
  assert.equal(isEveryoneDone(["done", "away"]), true);
  assert.equal(isEveryoneDone(["away", "away"]), false); // nothing to show
});

test("the headline follows the ones who are furthest behind", () => {
  assert.equal(roomHeadline(["waiting", "waiting"]), "Here it comes.");
  assert.equal(roomHeadline(["looking", "writing", "done"]), "Six seconds. Look at your own screen.");
  assert.equal(roomHeadline(["writing", "locked"]), "The page is gone. What do you remember?");
  assert.equal(roomHeadline(["done", "locked"]), "A few more questions.");
  assert.equal(roomHeadline(["done"]), "This is what stuck.");
  assert.equal(roomHeadline(["away", "waiting"]), "Nobody has answered yet.");
});

test("the counts name only what somebody is doing", () => {
  assert.equal(roomCounts(["writing", "done", "locked", "writing"]), "2 remembering, 1 at the other questions, 1 done");
  assert.equal(answeredFirst(["writing", "done", "locked"]), 2);
  assert.equal(people(1), "1 person");
});
