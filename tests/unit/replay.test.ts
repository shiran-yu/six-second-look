import assert from "node:assert/strict";
import { test } from "node:test";
import { stepsOf, timeOfRun, withNew } from "../../shared/replay.ts";

test("what was named before keeps its time, also when it moves to another place", () => {
  const first = withNew([], ["a"], [{ from: 7, to: 8 }], 1_000);
  assert.deepEqual(first, [{ termId: "a", after: 1_000 }, { word: 7, after: 1_000 }, { word: 8, after: 1_000 }]);
  assert.deepEqual(withNew(first, ["a", "b"], [{ from: 7, to: 9 }, { from: 20, to: 21, movedFrom: 7 }], 2_500).slice(3), [
    { termId: "b", after: 2_500 },
    { word: 9, after: 2_500 },
    { word: 20, after: 1_000 },
    { word: 21, after: 1_000 },
  ]);
});

test("a run of words takes the earliest time of its parts", () => {
  const moments = [{ word: 9, after: 3_000 }, { word: 8, after: 5_000 }, { word: 20, after: 100 }];
  assert.equal(timeOfRun(moments, 8, 11), 3_000);
  assert.equal(timeOfRun(moments, 12, 13), null);
});

test("steps come in order, and long pauses are shortened and told", () => {
  const steps = stepsOf([{ id: "c", after: 12_000 }, { id: "a", after: 900 }, { id: "b", after: 900 }, { id: "d", after: 12_100 }]);
  assert.deepEqual(steps, [
    { ids: ["a", "b"], after: 900, waitMs: 900, isShortened: false },
    { ids: ["c"], after: 12_000, waitMs: 1_500, isShortened: true },
    { ids: ["d"], after: 12_100, waitMs: 350, isShortened: false },
  ]);
});

test("nothing to play when all of it came at once", () => {
  assert.equal(stepsOf([]), null);
  assert.equal(stepsOf([{ id: "a", after: 900 }, { id: "b", after: 900 }]), null);
});
