import assert from "node:assert/strict";
import { test } from "node:test";
import {
  answeredFirst, isEveryoneDone, nothingMarked, people, pictureWords, practiceNote, roomCounts, roomHeadline, whoIsIn,
} from "../../src/room/words.ts";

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

test("practice readers are never called people", () => {
  assert.equal(whoIsIn(0, 0), "Nobody is in yet.");
  assert.equal(whoIsIn(2, 0), "2 people in the room.");
  assert.equal(whoIsIn(0, 5), "5 practice readers, made up.");
  assert.equal(whoIsIn(1, 5), "1 person in the room. 5 practice readers, made up.");
  assert.equal(practiceNote(3, 0), "");
  assert.equal(practiceNote(0, 5), "5 practice readers, made up.");
  assert.equal(practiceNote(2, 5), "Among them 5 practice readers, made up.");
});

test("with practice readers alone the headline tells nobody to look", () => {
  assert.equal(roomHeadline(["looking"], true), "Six seconds. The practice readers have the page.");
  assert.equal(roomHeadline(["writing"], true), "The page is gone. What will they remember?");
  assert.equal(roomHeadline(["done"], true), "This is what stuck.");
});

test("the saved picture says who was made up", () => {
  assert.deepEqual(pictureWords(2, 0, "demo"), {
    heading: "2 people saw a resume for six seconds. This is what stuck.",
    foot: "From memory. The resume is made up.",
  });
  assert.equal(pictureWords(1, 0, "user").foot, "Named from memory.");
  assert.deepEqual(pictureWords(0, 5, "demo"), {
    heading: "5 practice readers, made up. This is how a room fills in.",
    foot: "The resume is made up too.",
  });
  assert.equal(pictureWords(1, 5, "demo").heading, "What stuck with 1 person and 5 practice readers, made up.");
});

test("an answer without a mark is explained", () => {
  assert.equal(
    nothingMarked(1, false),
    "1 answer is in. It names none of the terms we test in full, so nothing is marked yet.",
  );
  assert.equal(
    nothingMarked(3, false),
    "3 answers are in. They name none of the terms we test in full, so nothing is marked yet.",
  );
  // A term without a place was named. Saying so would confirm a guess.
  assert.equal(nothingMarked(1, true), "1 answer is in. Nothing is marked yet.");
});
