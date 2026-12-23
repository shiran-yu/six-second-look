import assert from "node:assert/strict";
import { test } from "node:test";
import { demoPages } from "../../shared/demo/pages.ts";
import { doneSteps, endOfLook, nextStep, secondsLeft } from "../../src/pages/serverSteps.ts";
import type { LookState } from "../../src/pages/serverSteps.ts";

const opened = { kind: "demo" as const, closesAt: 7_500, remembered: null, hasSpoken: false };
const inOrder: (LookState | null)[] = [
  null,
  { kind: "demo", state: "ready", closesAt: null, remembered: null, hasSpoken: false },
  { ...opened, state: "open" },
  { ...opened, state: "closed" },
  { ...opened, state: "closed", remembered: "Excel" },
  { ...opened, state: "answered" },
];

test("each step of the server adds its line and keeps the ones before", () => {
  assert.deepEqual(inOrder.map((look) => doneSteps(look).length), [0, 0, 1, 2, 3, 4]);
  const all = doneSteps(inOrder.at(-1) ?? null);
  for (const look of inOrder) {
    const steps = doneSteps(look);
    assert.deepEqual(steps, all.slice(0, steps.length));
  }
});

test("a first answer left empty is locked too", () => {
  assert.equal(doneSteps({ ...opened, state: "closed", remembered: "" }).length, 3);
});

test("something is still to come until the answer is in", () => {
  assert.deepEqual(inOrder.map((look) => nextStep(look) === null), [
    false,
    false,
    false,
    false,
    false,
    true,
  ]);
});

test("the lines name no term of an example, and not what the reader wrote", () => {
  const lines = inOrder.flatMap((look) => [...doneSteps(look), nextStep(look) ?? ""]).join(" ");
  for (const { label } of demoPages.flatMap((page) => page.terms)) {
    assert.ok(!lines.includes(label), label);
  }
  assert.ok(!lines.includes("Excel"));
});

test("the time left is shown only when this device's clock makes sense", () => {
  assert.equal(secondsLeft(7_500, 0), 8);
  assert.equal(secondsLeft(7_500, 6_600), 1);
  assert.equal(secondsLeft(7_500, 7_500), null);
  assert.equal(secondsLeft(7_500, -60_000), null);
  assert.equal(secondsLeft(7_500, 60_000), null);
});

test("a look that was replaced or never answered says so", () => {
  const closed: LookState = { ...opened, state: "closed" };
  assert.match(endOfLook(null, true, 0) ?? "", /replaced by a newer one/);
  assert.equal(endOfLook(null, false, 0), null, "no look has begun");
  assert.equal(endOfLook(undefined, true, 0), null, "still loading");
  assert.equal(endOfLook(closed, true, 7_500 + 15 * 60_000), null);
  assert.match(endOfLook(closed, true, 7_501 + 15 * 60_000) ?? "", /Nobody answered in 15 minutes/);
  assert.equal(endOfLook({ ...opened, state: "answered" }, true, 60 * 60_000), null);
});
