import assert from "node:assert/strict";
import { test } from "node:test";
import type { TestTerm } from "../../shared/terms.ts";
import { linesFromRuns } from "../../src/new/pageText.ts";
import { canRemoveOne, neverSaid, placeTerms } from "../../src/new/testTerms.ts";

const page = { width: 1000, height: 1400 };
const lines = linesFromRuns([
  {
    text: "Wound care",
    box: { x: 100, y: 700, width: 100, height: 14 },
    upright: true,
    endsLine: true,
  },
]);
const target: TestTerm = { label: "Wound care", kind: "target", asked: true };

test("placeTerms gives a target the place of its words as fractions", () => {
  const [placed] = placeTerms([target], lines, page);
  assert.ok(placed?.box !== undefined);
  assert.ok(Math.abs(placed.box.x - 0.1) < 1e-9 && Math.abs(placed.box.width - 0.1) < 1e-9);
  assert.equal(placed.box.y, 0.5);
  assert.equal(placed.box.height, 0.01);
  assert.equal(placed.asked, true);
});

test("placeTerms leaves the box out for decoys, unknown places and pasted text", () => {
  const decoy: TestTerm = { label: "Phlebotomy", kind: "decoy", asked: false };
  const elsewhere: TestTerm = { label: "Triage", kind: "target", asked: false };
  for (const placed of placeTerms([decoy, elsewhere], lines, page)) {
    assert.equal("box" in placed, false, placed.label);
  }
  assert.deepEqual(placeTerms([target], null, page), [target]);
});

test("an untested term from the page gets a box too", () => {
  const [placed] = placeTerms([{ ...target, kind: "extra", asked: false }], lines, page);
  assert.equal(placed?.kind, "extra");
  assert.ok(placed?.box !== undefined);
});

test("neverSaid finds a term that wraps over two lines", () => {
  assert.deepEqual(neverSaid(["Rota planning", "Triage"], "I do the rota\nplanning"), ["Triage"]);
});

test("canRemoveOne keeps at least four targets and three decoys", () => {
  const terms = (targets: number, decoys: number): TestTerm[] => [
    ...Array.from({ length: targets }, (_, index) => ({ ...target, label: `t${index}` })),
    ...Array.from({ length: decoys }, (_, index) => ({
      label: `d${index}`,
      kind: "decoy" as const,
      asked: false,
    })),
  ];
  assert.equal(canRemoveOne(terms(5, 3), "target"), true);
  assert.equal(canRemoveOne(terms(4, 8), "target"), false);
  assert.equal(canRemoveOne(terms(4, 4), "decoy"), true);
  assert.equal(canRemoveOne(terms(9, 3), "decoy"), false);
});
